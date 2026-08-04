import { useMemo, useState } from 'react'
import { formatarDataBR } from '../db/schedule'
import { useHistorico, useMedicamentos } from '../hooks/useAppData'

export function HistoricoPage() {
  const { eventos, loading } = useHistorico()
  const { medicamentos } = useMedicamentos()
  const [filtroMed, setFiltroMed] = useState('')
  const [filtroData, setFiltroData] = useState('')

  const filtrados = useMemo(() => {
    return eventos.filter((e) => {
      if (filtroMed && e.medicamentoId !== filtroMed) return false
      if (filtroData && e.dataPrevista !== filtroData) return false
      return true
    })
  }, [eventos, filtroMed, filtroData])

  const resumo = useMemo(() => {
    const tomados = filtrados.filter((e) => e.acao === 'tomado').length
    const pulados = filtrados.filter((e) => e.acao === 'pulado').length
    const base = tomados + pulados
    const pct = base === 0 ? null : Math.round((tomados / base) * 100)
    return { tomados, pulados, pct }
  }, [filtrados])

  function labelAcao(acao: string, minutos: number | null) {
    if (acao === 'tomado') return 'Tomou'
    if (acao === 'pulado') return 'Pulou'
    return `Adiou ${minutos ?? '?'} min`
  }

  return (
    <section className="page">
      <div className="page-intro">
        <h1>Histórico</h1>
        <p>Registro de tomadas, adiamentos e pulos</p>
      </div>

      <div className="filters">
        <label className="field">
          <span>Medicamento</span>
          <select
            value={filtroMed}
            onChange={(e) => setFiltroMed(e.target.value)}
          >
            <option value="">Todos</option>
            {medicamentos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Data prevista</span>
          <input
            type="date"
            value={filtroData}
            onChange={(e) => setFiltroData(e.target.value)}
          />
        </label>
      </div>

      <div className="stats-row">
        <div className="stat">
          <strong>{resumo.tomados}</strong>
          <span>Tomados</span>
        </div>
        <div className="stat">
          <strong>{resumo.pulados}</strong>
          <span>Pulados</span>
        </div>
        <div className="stat">
          <strong>{resumo.pct == null ? '—' : `${resumo.pct}%`}</strong>
          <span>Adesão</span>
        </div>
      </div>

      {loading ? (
        <p className="muted">Carregando…</p>
      ) : filtrados.length === 0 ? (
        <div className="empty-state">
          <p>Nenhum evento ainda.</p>
        </div>
      ) : (
        <ul className="hist-list">
          {filtrados.map((e) => (
            <li key={e.id} className={`hist-item acao-${e.acao}`}>
              <div>
                <strong>{e.medicamentoNome}</strong>
                <p>
                  {labelAcao(e.acao, e.minutosAdiamento)} · previsto{' '}
                  {formatarDataBR(e.dataPrevista)} {e.horarioPrevisto}
                </p>
              </div>
              <time dateTime={e.timestamp}>
                {new Date(e.timestamp).toLocaleString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
