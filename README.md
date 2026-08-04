# Medicamentos

PWA para controle diário de medicamentos (dados só neste dispositivo).

Documentação completa da aplicação e da infraestrutura (Ubuntu, Caddy, Cloudflare): [docs/SISTEMA.md](docs/SISTEMA.md).

## Como usar

```bash
npm install
npm run dev
```

Abra o endereço local, permita notificações em **Ajustes** e, se quiser, instale o app na tela inicial.

## Funcionalidades

- Cadastro com dias da semana, horários, quantidade por tomada e limite opcional de tomadas
- Vários medicamentos no mesmo horário
- Avisos com **Tomei**, **Avisar mais tarde** (5/10/15/30 min) e **Pular**
- Histórico e resumo de adesão
