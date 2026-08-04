import { useEffect, useId, useState } from 'react'

interface Props {
  value: string
  onChange: (horario: string) => void
}

const HORAS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTOS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

function partes(horario: string): [string, string] {
  const [h = '08', m = '00'] = horario.split(':')
  return [h.padStart(2, '0'), m.padStart(2, '0')]
}

export function TimePicker({ value, onChange }: Props) {
  const titleId = useId()
  const [aberto, setAberto] = useState(false)
  const [hora, setHora] = useState(() => partes(value)[0])
  const [minuto, setMinuto] = useState(() => partes(value)[1])

  useEffect(() => {
    if (!aberto) return
    const [h, m] = partes(value || '08:00')
    setHora(h)
    setMinuto(m)
  }, [aberto, value])

  function confirmar() {
    onChange(`${hora}:${minuto}`)
    setAberto(false)
  }

  return (
    <>
      <button
        type="button"
        className="time-trigger"
        onClick={() => setAberto(true)}
        aria-haspopup="dialog"
        aria-expanded={aberto}
      >
        {value || 'Escolher horário'}
      </button>

      {aberto && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setAberto(false)}
        >
          <div
            className="modal-sheet time-picker-sheet"
            role="dialog"
            aria-labelledby={titleId}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="modal-kicker">Horário</p>
            <h2 id={titleId}>
              {hora}:{minuto}
            </h2>

            <div className="time-picker-wheels">
              <label className="time-picker-field">
                <span>Hora</span>
                <select
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                  aria-label="Hora"
                >
                  {HORAS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
              <span className="time-picker-sep" aria-hidden>
                :
              </span>
              <label className="time-picker-field">
                <span>Minuto</span>
                <select
                  value={minuto}
                  onChange={(e) => setMinuto(e.target.value)}
                  aria-label="Minuto"
                >
                  {MINUTOS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setAberto(false)}
              >
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={confirmar}>
                Definir
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
