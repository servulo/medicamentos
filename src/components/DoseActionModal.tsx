import { ADIAR_OPCOES } from '../types'
import type { Dose, Medicamento } from '../types'

interface Props {
  dose: Dose
  medicamento: Medicamento
  progresso?: { tomadas: number; total: number } | null
  onTomou: () => void
  onPulou: () => void
  onAdiar: (minutos: number) => void
  onFechar: () => void
}

export function DoseActionModal({
  dose,
  medicamento,
  progresso,
  onTomou,
  onPulou,
  onAdiar,
  onFechar,
}: Props) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onFechar}>
      <div
        className="modal-sheet"
        role="dialog"
        aria-labelledby="dose-title"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="modal-kicker">Agora</p>
        <h2 id="dose-title">{medicamento.nome}</h2>
        <p className="modal-meta">
          {medicamento.quantidade} · {dose.horario}
          {dose.data !== new Date().toISOString().slice(0, 10) && (
            <> · previsto {dose.data.split('-').reverse().join('/')}</>
          )}
        </p>
        {progresso && (
          <p className="modal-progress">
            Curso: {progresso.tomadas}/{progresso.total} tomadas
          </p>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={onTomou}>
            Tomei
          </button>
          <button type="button" className="btn btn-ghost" onClick={onPulou}>
            Pular
          </button>
        </div>

        <div className="snooze-block">
          <p className="snooze-label">Avisar mais tarde</p>
          <div className="snooze-chips">
            {ADIAR_OPCOES.map((m) => (
              <button
                key={m}
                type="button"
                className="chip"
                onClick={() => onAdiar(m)}
              >
                {m} min
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
