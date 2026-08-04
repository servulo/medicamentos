import type { Dose, Medicamento } from '../types'
import { doseDueAt } from '../db/schedule'

interface Props {
  dose: Dose
  medicamento: Medicamento
  progresso?: { tomadas: number; total: number } | null
  onAbrir: () => void
}

function labelStatus(dose: Dose): string {
  switch (dose.status) {
    case 'tomado':
      return 'Tomado'
    case 'pulado':
      return 'Pulado'
    case 'adiado':
      return 'Adiado'
    case 'notificado':
      return 'Aguardando'
    default: {
      const due = doseDueAt(dose)
      if (due.getTime() <= Date.now()) return 'Atrasado'
      return 'Pendente'
    }
  }
}

export function DoseCard({ dose, medicamento, progresso, onAbrir }: Props) {
  const status = labelStatus(dose)
  const acionavel =
    dose.status === 'pendente' ||
    dose.status === 'notificado' ||
    dose.status === 'adiado'

  const horaExibida = dose.avisarEm
    ? new Date(dose.avisarEm).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : dose.horario

  return (
    <article className={`dose-card status-${dose.status}`}>
      <div className="dose-card-time">
        <span className="time">{horaExibida}</span>
        {dose.avisarEm && <span className="time-hint">adiado</span>}
      </div>
      <div className="dose-card-body">
        <h3>{medicamento.nome}</h3>
        <p>
          {medicamento.quantidade}
          {progresso && (
            <span className="progress-inline">
              {' '}
              · {progresso.tomadas}/{progresso.total}
            </span>
          )}
        </p>
        <span className={`status-pill ${dose.status}`}>{status}</span>
      </div>
      {acionavel && (
        <button type="button" className="btn btn-small" onClick={onAbrir}>
          Abrir
        </button>
      )}
    </article>
  )
}
