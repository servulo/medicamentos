interface Props {
  value: string[]
  onChange: (horarios: string[]) => void
}

export function TimeList({ value, onChange }: Props) {
  function atualizar(index: number, horario: string) {
    const next = [...value]
    next[index] = horario
    onChange(next)
  }

  function remover(index: number) {
    onChange(value.filter((_, i) => i !== index))
  }

  function adicionar() {
    onChange([...value, '08:00'])
  }

  return (
    <div className="time-list">
      <div className="field-row">
        <span className="field-label">Horários</span>
        <button type="button" className="link-btn" onClick={adicionar}>
          + Horário
        </button>
      </div>
      <ul className="time-items">
        {value.map((h, i) => (
          <li key={`${h}-${i}`} className="time-item">
            <input
              type="time"
              value={h}
              onChange={(e) => atualizar(i, e.target.value)}
              required
            />
            {value.length > 1 && (
              <button
                type="button"
                className="icon-btn"
                aria-label="Remover horário"
                onClick={() => remover(i)}
              >
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
