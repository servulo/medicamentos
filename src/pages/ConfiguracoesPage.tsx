import { useEffect, useState } from 'react'
import { limparTodosDados } from '../db'
import { regenerarTodasAgendas } from '../db/schedule'
import {
  pedirPermissaoNotificacao,
  statusPermissao,
} from '../notifications'

export function ConfiguracoesPage() {
  const [perm, setPerm] = useState(statusPermissao())
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(
    null,
  )
  const [msg, setMsg] = useState('')

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  async function pedirNotificacao() {
    const r = await pedirPermissaoNotificacao()
    setPerm(r)
    setMsg(
      r === 'granted'
        ? 'Notificações ativadas.'
        : r === 'denied'
          ? 'Permissão negada. Ative nas configurações do navegador.'
          : 'Permissão pendente.',
    )
  }

  async function instalar() {
    if (!installEvent) return
    await installEvent.prompt()
    await installEvent.userChoice
    setInstallEvent(null)
  }

  async function limpar() {
    if (
      !confirm(
        'Apagar todos os medicamentos, doses e histórico deste dispositivo?',
      )
    ) {
      return
    }
    await limparTodosDados()
    setMsg('Dados apagados.')
  }

  async function reconciliar() {
    await regenerarTodasAgendas()
    setMsg('Agenda atualizada.')
  }

  return (
    <section className="page">
      <div className="page-intro">
        <h1>Ajustes</h1>
        <p>Notificações, instalação e dados locais</p>
      </div>

      <div className="settings-card">
        <h2>Notificações</h2>
        <p className="muted">
          Status:{' '}
          {perm === 'unsupported'
            ? 'não suportado neste navegador'
            : perm === 'granted'
              ? 'permitidas'
              : perm === 'denied'
                ? 'bloqueadas'
                : 'ainda não pedidas'}
        </p>
        <button type="button" className="btn btn-primary" onClick={() => void pedirNotificacao()}>
          Ativar avisos
        </button>
        <p className="tip muted">
          No iPhone, instale o app na tela inicial e permita avisos nas
          configurações do Safari. Com o app fechado, alertas locais podem falhar
          em alguns aparelhos.
        </p>
      </div>

      <div className="settings-card">
        <h2>Instalar app</h2>
        <p className="muted">
          Use como PWA para abrir em tela cheia e receber avisos com mais
          confiabilidade.
        </p>
        {installEvent ? (
          <button type="button" className="btn btn-primary" onClick={() => void instalar()}>
            Instalar Medicamentos
          </button>
        ) : (
          <p className="tip">
            No Chrome/Edge: menu → <strong>Instalar app</strong> ou{' '}
            <strong>Adicionar à tela inicial</strong>. No iOS Safari: Compartilhar
            → Adicionar à Tela de Início.
          </p>
        )}
      </div>

      <div className="settings-card">
        <h2>Dados</h2>
        <p className="muted">Tudo fica só neste dispositivo (IndexedDB).</p>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={() => void reconciliar()}>
            Atualizar agenda
          </button>
          <button type="button" className="btn btn-danger" onClick={() => void limpar()}>
            Apagar tudo
          </button>
        </div>
      </div>

      {msg && <p className="toast">{msg}</p>}
    </section>
  )
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
