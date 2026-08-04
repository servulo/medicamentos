import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { DoseActionModal } from '../components/DoseActionModal'
import { DoseCard } from '../components/DoseCard'
import { listarDosesMedicamento, obterDose, obterMedicamento } from '../db'
import { doseDueAt, dosesDeHojeComStatus, progressoCurso } from '../db/schedule'
import { registrarAcao } from '../notifications'
import type { Dose, Medicamento } from '../types'

type Item = { dose: Dose; medicamento: Medicamento }

export function HojePage() {
  const [items, setItems] = useState<Item[]>([])
  const [progressos, setProgressos] = useState<
    Record<string, { tomadas: number; total: number }>
  >({})
  const [ativa, setAtiva] = useState<Item | null>(null)
  const [loading, setLoading] = useState(true)
  const [params, setParams] = useSearchParams()

  const refresh = useCallback(async () => {
    setLoading(true)
    const list = await dosesDeHojeComStatus()
    setItems(list)
    const prog: Record<string, { tomadas: number; total: number }> = {}
    const ids = [...new Set(list.map((i) => i.medicamento.id))]
    await Promise.all(
      ids.map(async (id) => {
        const p = await progressoCurso(id)
        if (p) prog[id] = p
      }),
    )
    setProgressos(prog)
    setLoading(false)
  }, [])

  useEffect(() => {
    void refresh()
    const id = window.setInterval(() => void refresh(), 30_000)
    return () => window.clearInterval(id)
  }, [refresh])

  useEffect(() => {
    const doseId = params.get('dose')
    if (!doseId) return
    void (async () => {
      const dose = await obterDose(doseId)
      if (!dose) return
      const med = await obterMedicamento(dose.medicamentoId)
      if (!med) return
      setAtiva({ dose, medicamento: med })
      setParams({}, { replace: true })
    })()
  }, [params, setParams])

  const proxima = useMemo(() => {
    const abertas = items.filter(
      (i) =>
        i.dose.status === 'pendente' ||
        i.dose.status === 'notificado' ||
        i.dose.status === 'adiado',
    )
    if (!abertas.length) return null
    const agora = Date.now()
    const devidas = abertas.filter((i) => doseDueAt(i.dose).getTime() <= agora)
    if (devidas.length) return devidas[0]
    return abertas[0]
  }, [items])

  async function agir(acao: 'tomado' | 'adiado' | 'pulado', minutos?: number) {
    if (!ativa) return
    await registrarAcao(ativa.dose.id, acao, minutos ?? null)
    setAtiva(null)
    await refresh()
  }

  async function abrirDose(item: Item) {
    const doses = await listarDosesMedicamento(item.medicamento.id)
    const atual = doses.find((d) => d.id === item.dose.id) ?? item.dose
    setAtiva({ dose: atual, medicamento: item.medicamento })
  }

  return (
    <section className="page">
      <div className="page-intro">
        <h1>Hoje</h1>
        <p>
          {new Date().toLocaleDateString('pt-BR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </p>
      </div>

      {proxima &&
        (proxima.dose.status === 'pendente' ||
          proxima.dose.status === 'notificado' ||
          proxima.dose.status === 'adiado') && (
          <button
            type="button"
            className="hero-dose"
            onClick={() => void abrirDose(proxima)}
          >
            <span className="hero-label">
              {doseDueAt(proxima.dose).getTime() <= Date.now()
                ? 'Tomar agora'
                : 'Próximo'}
            </span>
            <span className="hero-name">{proxima.medicamento.nome}</span>
            <span className="hero-meta">
              {proxima.medicamento.quantidade} ·{' '}
              {proxima.dose.avisarEm
                ? new Date(proxima.dose.avisarEm).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : proxima.dose.horario}
            </span>
          </button>
        )}

      {loading ? (
        <p className="muted">Carregando…</p>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <p>Nenhuma dose para hoje.</p>
          <Link to="/medicamentos" className="btn btn-primary">
            Cadastrar medicamento
          </Link>
        </div>
      ) : (
        <div className="dose-list">
          {items.map((item) => (
            <DoseCard
              key={item.dose.id}
              dose={item.dose}
              medicamento={item.medicamento}
              progresso={progressos[item.medicamento.id]}
              onAbrir={() => void abrirDose(item)}
            />
          ))}
        </div>
      )}

      {ativa && (
        <DoseActionModal
          dose={ativa.dose}
          medicamento={ativa.medicamento}
          progresso={progressos[ativa.medicamento.id]}
          onTomou={() => void agir('tomado')}
          onPulou={() => void agir('pulado')}
          onAdiar={(m) => void agir('adiado', m)}
          onFechar={() => setAtiva(null)}
        />
      )}
    </section>
  )
}
