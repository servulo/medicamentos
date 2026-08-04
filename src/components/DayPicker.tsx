import { DIAS_LABELS } from '../types'

interface Props {
  value: number[]
  onChange: (dias: number[]) => void
}

export function DayPicker({ value, onChange }: Props) {
  const todos = value.length === 7

  function toggle(dia: number) {
    if (value.includes(dia)) {
      onChange(value.filter((d) => d !== dia))
    } else {
      onChange([...value, dia].sort((a, b) => a - b))
    }
  }

  function marcarTodos() {
    onChange(todos ? [] : [0, 1, 2, 3, 4, 5, 6])
  }

  return (
    <div className="day-picker">
      <div className="field-row">
        <span className="field-label">Dias da semana</span>
        <button type="button" className="link-btn" onClick={marcarTodos}>
          {todos ? 'Limpar' : 'Todos'}
        </button>
      </div>
      <div className="day-chips" role="group" aria-label="Dias da semana">
        {DIAS_LABELS.map((label, i) => {
          const active = value.includes(i)
          return (
            <button
              key={label}
              type="button"
              className={active ? 'day-chip active' : 'day-chip'}
              aria-pressed={active}
              onClick={() => toggle(i)}
            >
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
