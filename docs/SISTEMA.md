# Medicamentos — descrição do sistema e da infraestrutura

Documento de referência do aplicativo **Medicamentos** e da configuração que o torna disponível na internet. Consolida o que está no código e o que foi configurado no servidor Ubuntu e na Cloudflare.

**URL pública:** https://medicamentos.servulo.dev.br  

**Última atualização do documento:** 2026-08-04

---

## 1. Visão geral

| Item | Valor |
|------|--------|
| Tipo | PWA (Progressive Web App) estática |
| Propósito | Controle diário de medicamentos **neste dispositivo** |
| Código-fonte | Repositório GitHub `servulo/medicamentos` |
| Desenvolvimento | Windows 11 (Cursor / agentes de IA) |
| Hospedagem | Ubuntu Server na rede doméstica (hostname `charitas`) |
| Exposição à internet | Cloudflare Tunnel (sem port forward no roteador) |
| Autenticação de acesso | Cloudflare Access + Google Identity Provider |
| Dados do usuário | Somente no navegador (IndexedDB) — **não** há backend nem sync entre aparelhos |

Fluxo de uma requisição:

```text
Navegador
  → HTTPS medicamentos.servulo.dev.br
  → Cloudflare (DNS + proxy + Access)
  → Túnel cloudflared (saída da Ubuntu)
  → Caddy em 127.0.0.1:8080
  → Arquivos estáticos em /srv/medicamentos/dist
```

---

## 2. Aplicação (software)

### 2.1 Stack

| Camada | Tecnologia |
|--------|------------|
| UI | React 19 + React Router 7 |
| Build | Vite 8 + TypeScript |
| Lint | oxlint |
| Persistência | IndexedDB via `idb` (`medicamentos-db`) |
| PWA | `vite-plugin-pwa` + Workbox (`injectManifest`) |
| Service worker | `src/sw.ts` (precache, `skipWaiting`, clique em notificação) |
| Fontes | Fraunces + Outfit (Google Fonts) |
| Idioma | pt-BR |

Scripts (`package.json`):

```bash
npm run dev      # desenvolvimento local
npm run build    # tsc -b && vite build → pasta dist/
npm run preview  # preview do build
npm run lint     # oxlint
```

### 2.2 Páginas e rotas

| Rota | Página | Função |
|------|--------|--------|
| `/` | Hoje | Doses do dia, próxima dose, ações (tomei / adiar / pular) |
| `/medicamentos` | Medicamentos | Cadastro, edição, ativar/desativar, remover |
| `/historico` | Histórico | Eventos + resumo de adesão (tomados vs pulados) |
| `/configuracoes` | Ajustes | Notificações, instalar PWA, regenerar agenda, limpar dados |

Navegação inferior (`Layout`). Rotas desconhecidas redirecionam para `/`.

### 2.3 Modelo de dados (IndexedDB)

Banco: `medicamentos-db` (versão 1).

**Medicamento**

- Nome, quantidade por tomada (texto livre)
- Dias da semana (0 = domingo … 6 = sábado)
- Um ou mais horários (`HH:MM`)
- Limite opcional de tomadas totais (`totalTomas`)
- Status: `ativo` \| `concluido` \| `inativo`

**Dose**

- Ligada a um medicamento + data + horário
- Status: `pendente` \| `notificado` \| `tomado` \| `adiado` \| `pulado`
- `avisarEm` para adiamentos (“avisar mais tarde”)

**Histórico**

- Registro de ações: tomado, adiado (com minutos), pulado

A agenda gera doses numa janela de **14 dias** à frente para medicamentos ativos (`src/db/schedule.ts`).

### 2.4 Funcionalidades principais

- Vários medicamentos no mesmo horário
- Notificações no navegador / service worker (checagem a cada ~20 s)
- Ações: **Tomei**, **Avisar mais tarde** (5 / 10 / 15 / 30 min), **Pular**
- Progresso de curso quando há limite de tomadas
- Instalação como app (PWA / `beforeinstallprompt`)
- Manifesto PWA: nome “Medicamentos”, `display: standalone`, tema `#0a5c5c`

### 2.5 O que o app **não** faz

- Não há API, login interno nem banco no servidor
- Não sincroniza dados entre celular e PC (cada aparelho tem seu IndexedDB)
- Publicar uma nova versão só troca o **código** estático; os dados locais permanecem no dispositivo

### 2.6 Manifesto e assets PWA

Configurados em `vite.config.ts`:

- Ícones `pwa-192.png`, `pwa-512.png` (também maskable)
- `favicon.svg`, `apple-touch-icon.png`
- Service worker com `registerType: 'autoUpdate'`

---

## 3. Ambientes e fluxo de trabalho

### 3.1 Desenvolvimento (Windows 11)

1. Clone/trabalho local em `D:\PROJETOS\medicamentos` (ou equivalente)
2. `npm install` / `npm run dev`
3. Commit e push para GitHub (`servulo/medicamentos`, branch `main`)

Não há CI/CD automatizado no repositório neste momento. Deploy no servidor é **manual**.

### 3.2 Produção (Ubuntu Server)

| Item | Valor |
|------|--------|
| Hostname observado | `charitas` |
| Usuário de deploy | `servulo` |
| Caminho do projeto | `/srv/medicamentos` |
| Artefato servido | `/srv/medicamentos/dist` |
| Node | instalado via NodeSource (LTS 22.x no setup) |

Atualizar a versão em produção:

```bash
cd /srv/medicamentos
git pull
npm ci
npm run build
```

O Caddy já aponta para `dist/`; em geral **não** é necessário reiniciar o Caddy após o build.

---

## 4. Caddy (servidor HTTP local)

Serve apenas arquivos estáticos e **somente em localhost** — não fica exposto na LAN nem na internet diretamente.

**Arquivo:** `/etc/caddy/Caddyfile`

```caddy
:8080 {
    bind 127.0.0.1
    root * /srv/medicamentos/dist
    file_server
    try_files {path} /index.html
}
```

| Detalhe | Motivo |
|---------|--------|
| Porta `8080` | Escolhida de propósito; o Apache (que ocupava a 80) foi desabilitado depois, mas o Caddy permanece na 8080 |
| `bind 127.0.0.1` | Só o túnel (e testes locais) acessam o app |
| `try_files … /index.html` | SPA / React Router (rotas client-side) |

Serviço systemd: `caddy` (`enable` + `start`).

Teste local:

```bash
curl -I http://127.0.0.1:8080
# esperado: HTTP/1.1 200 OK, Server: Caddy
```

---

## 5. Cloudflare

### 5.1 Domínio e DNS

| Item | Valor |
|------|--------|
| Domínio raiz | `servulo.dev.br` (registro.br) |
| Nameservers | Cloudflare (domínio **Active** na zona) |
| Subdomínio do app | `medicamentos.servulo.dev.br` |
| Registro DNS | **CNAME** `medicamentos` → `<TUNNEL_ID>.cfargotunnel.com` |
| Proxy | Proxied (nuvem laranja) |

Tunnel ID em uso:

```text
164795c2-cb9c-4500-ad1b-3cb45f58cfc3
```

CNAME esperado:

```text
medicamentos → 164795c2-cb9c-4500-ad1b-3cb45f58cfc3.cfargotunnel.com
```

Não há port forward no roteador doméstico. O `cloudflared` abre conexão **de saída** até a Cloudflare.

### 5.2 Cloudflare Tunnel (`cloudflared`)

| Item | Valor |
|------|--------|
| Nome do túnel | `medicamentos` |
| Tipo | Configurado **localmente** (não gerenciado pelo dashboard Zero Trust) |
| Config de serviço | `/etc/cloudflared/config.yml` |
| Credenciais | JSON do túnel (em `/home/servulo/.cloudflared/…` e/ou `/etc/cloudflared/`) |

Conteúdo do `config.yml` (produção):

```yaml
tunnel: 164795c2-cb9c-4500-ad1b-3cb45f58cfc3
credentials-file: /home/servulo/.cloudflared/164795c2-cb9c-4500-ad1b-3cb45f58cfc3.json

ingress:
  - hostname: medicamentos.servulo.dev.br
    service: http://127.0.0.1:8080
  - service: http_status:404
```

Serviço systemd: `cloudflared` (`enable` + `start`).

Observação do painel Zero Trust: *"medicamentos cannot be managed… locally configured tunnel"* — **esperado**. Não é obrigatório migrar o túnel para o dashboard.

Comandos úteis:

```bash
sudo systemctl status cloudflared caddy --no-pager
sudo journalctl -u cloudflared -n 50 --no-pager
cloudflared tunnel list
```

### 5.3 Cloudflare Access (Zero Trust)

Protege a URL antes de carregar o PWA. Plano usado: **Zero Trust Free**.

| Item | Valor |
|------|--------|
| Application | Self-hosted para `medicamentos.servulo.dev.br` |
| Identity Provider | **Google** (OAuth; Client ID/Secret no Google Cloud) |
| Policy | **Allow** apenas para e-mails explicitamente listados |
| Efeito | Quem não está na lista não entra; quem está autentica com Google e acessa o app |

O Access **não** substitui um login dentro do app: só controla quem pode baixar/abrir a interface. Os dados de medicamentos continuam só no IndexedDB do aparelho.

---

## 6. Segurança — resumo do arranjo

1. **Sem portas abertas** no roteador para o app  
2. **Origem só em loopback** (`127.0.0.1:8080`)  
3. **HTTPS** terminado na Cloudflare  
4. **Access + Google** na frente do site (lista de e-mails)  
5. **Sem dados sensíveis no servidor** — só arquivos estáticos do frontend  

Limitação consciente: a URL pública sem Access seria só a UI vazia por aparelho; mesmo assim o Access evita abuso/scanners e restringe quem usa o serviço.

---

## 7. Checklist operacional

### Serviços devem estar ativos

```bash
sudo systemctl status caddy cloudflared --no-pager
curl -I http://127.0.0.1:8080
curl -I https://medicamentos.servulo.dev.br
```

### Publicar nova versão

No Windows: desenvolver → commit → push.  

Na Ubuntu:

```bash
cd /srv/medicamentos
git pull
npm ci
npm run build
```

### Diagnosticar se a URL falhar

1. Caddy local (`curl` em `127.0.0.1:8080`)  
2. `cloudflared` ativo e logs sem erro fatal  
3. DNS: CNAME do túnel (não registro A placeholder)  
4. Status da zona Cloudflare: **Active**  
5. Policy do Access (e-mail / IdP Google)

---

## 8. Mapa de arquivos relevantes

### No repositório (código)

| Caminho | Papel |
|---------|--------|
| `package.json` | Dependências e scripts |
| `vite.config.ts` | Vite + manifesto PWA |
| `src/App.tsx` | Rotas e modal de alerta de dose |
| `src/db/` | IndexedDB e agenda |
| `src/notifications/` | Monitoramento e notificações |
| `src/sw.ts` | Service worker |
| `src/pages/` | Telas |
| `docs/SISTEMA.md` | Este documento |

### No servidor Ubuntu (fora do Git)

| Caminho | Papel |
|---------|--------|
| `/srv/medicamentos` | Clone do repositório + `node_modules` + `dist` |
| `/etc/caddy/Caddyfile` | Servidor estático local |
| `/etc/cloudflared/config.yml` | Ingress do túnel |
| `~/.cloudflared/*.json` | Credenciais do túnel |

---

## 9. Contatos de configuração (referência rápida)

| Recurso | Identificador |
|---------|----------------|
| Site | https://medicamentos.servulo.dev.br |
| Domínio | `servulo.dev.br` |
| Túnel | `medicamentos` / UUID `164795c2-cb9c-4500-ad1b-3cb45f58cfc3` |
| Host Ubuntu | `charitas` |
| Usuário | `servulo` |
| Repo | `https://github.com/servulo/medicamentos.git` |

---

## 10. Histórico de decisões

- Escolhido **Cloudflare Tunnel** em vez de port forward, por segurança e simplicidade na rede doméstica.  
- Escolhido **Caddy** para servir o `dist/` só em localhost (origem do túnel). A porta **8080** foi usada porque o Caddy padrão tentou a **80**, já ocupada pelo Apache — isso não motivou a escolha do Caddy, só o ajuste de porta.  
- **Apache desabilitado** depois (não era necessário para este app); Caddy **mantido na 8080** de propósito — a URL pública não muda (túnel continua apontando para `127.0.0.1:8080`).  
- Projeto em **`/srv/medicamentos`** (fora de `/home`), para o usuário `caddy` ler o `dist` sem atrito de permissão.  
- **Access + Google** com lista de e-mails, em vez de app público ou Basic Auth no Caddy.  
- Deploy ainda **manual** (`git pull` + build); automação via GitHub Actions ficou como melhoria futura.
