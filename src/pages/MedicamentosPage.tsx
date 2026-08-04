import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DayPicker } from '../components/DayPicker'
import { TimeList } from '../components/TimeList'
import { listarDosesMedicamento } from '../db'
import { useMedicamentos } from '../hooks/useAppData'
import { DIAS_LABELS } from '../types'
import type { Medicamento } from '../types'

type FormState = {
  id?: string
  nome: string
  quantidade: string
  diasDaSemana: number[]
  horarios: string[]
  totalTomas: string
  status: Medicamento['status']
}

const vazio: FormState = {
  nome: '',
  quantidade: '',
  diasDaSemana: [0, 1, 2, 3, 4, 5, 6],
  horarios: ['08:00'],
  totalTomas: '',
  status: 'ativo',
}

function resumoDias(dias: number[]) {
  if (dias.length === 7) return 'Todos os dias'
  if (dias.length === 0) return 'Nenhum dia'
  return dias.map((d) => DIAS_LABELS[d]).join(', ')
}

export function MedicamentosPage() {
  const { medicamentos, loading, salvar, remover, alternarAtivo, refresh } =
    useMedicamentos()
  const [form, setForm] = useState<FormState | null>(null)
  const [erro, setErro] = useState('')
  const [progressos, setProgressos] = useState<Record<string, string>>({})

  useEffect(() => {
    void (async () => {
      const map: Record<string, string> = {}
      for (const m of medicamentos) {
        if (m.totalTomas == null) continue
        const doses = await listarDosesMedicamento(m.id)
        const tomadas = doses.filter((d) => d.status === 'tomado').length
        map[m.id] = `${tomadas}/${m.totalTomas}`
      }
      setProgressos(map)
    })()
  }, [medicamentos])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form) return
    setErro('')
    if (!form.nome.trim()) {
      setErro('Informe o nome do medicamento.')
      return
    }
    if (!form.quantidade.trim()) {
      setErro('Informe a quantidade por tomada.')
      return
    }
    if (form.diasDaSemana.length === 0) {
      setErro('Selecione pelo menos um dia.')
      return
    }
    if (form.horarios.length === 0 || form.horarios.some((h) => !h)) {
      setErro('Informe pelo menos um horário.')
      return
    }
    let totalTomas: number | null = null
    if (form.totalTomas.trim()) {
      const n = Number(form.totalTomas)
      if (!Number.isInteger(n) || n < 1) {
        setErro('Total de tomadas deve ser um inteiro ≥ 1.')
        return
      }
      totalTomas = n
    }

    await salvar({
      id: form.id,
      nome: form.nome,
      quantidade: form.quantidade,
      diasDaSemana: form.diasDaSemana,
      horarios: form.horarios,
      totalTomas,
      status: form.status === 'concluido' ? 'ativo' : form.status,
    })
    setForm(null)
    await refresh()
  }

  function editar(m: Medicamento) {
    setForm({
      id: m.id,
      nome: m.nome,
      quantidade: m.quantidade,
      diasDaSemana: [...m.diasDaSemana],
      horarios: [...m.horarios],
      totalTomas: m.totalTomas?.toString() ?? '',
      status: m.status,
    })
    setErro('')
  }

  return (
    <section className="page">
      <div className="page-intro row">
        <div>
          <h1>Medicamentos</h1>
          <p>Frequência por dias da semana e horários</p>
        </div>
        {!form && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setForm({ ...vazio })
              setErro('')
            }}
          >
            Novo
          </button>
        )}
      </div>

      {form && (
        <form className="med-form" onSubmit={(e) => void submit(e)}>
          <h2>{form.id ? 'Editar' : 'Novo medicamento'}</h2>

          <label className="field">
            <span>Nome</span>
            <input
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              placeholder="Ex.: Losartana"
              autoFocus
            />
          </label>

          <label className="field">
            <span>Quantidade por tomada</span>
            <input
              value={form.quantidade}
              onChange={(e) => setForm({ ...form, quantidade: e.target.value })}
              placeholder="Ex.: 1 comprimido"
            />
          </label>

          <DayPicker
            value={form.diasDaSemana}
            onChange={(diasDaSemana) => setForm({ ...form, diasDaSemana })}
          />

          <TimeList
            value={form.horarios}
            onChange={(horarios) => setForm({ ...form, horarios })}
          />

          <label className="field">
            <span>Total de tomadas (opcional)</span>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              value={form.totalTomas}
              onChange={(e) => setForm({ ...form, totalTomas: e.target.value })}
              placeholder="Ex.: 20 — deixe vazio para contínuo"
            />
          </label>

          {erro && <p className="form-error">{erro}</p>}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary">
              Salvar
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setForm(null)}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="muted">Carregando…</p>
      ) : medicamentos.length === 0 && !form ? (
        <div className="empty-state">
          <p>Nenhum medicamento cadastrado.</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setForm({ ...vazio })}
          >
            Cadastrar
          </button>
        </div>
      ) : (
        <ul className="med-list">
          {medicamentos.map((m) => (
            <li key={m.id} className={`med-item status-${m.status}`}>
              <div>
                <h3>{m.nome}</h3>
                <p>
                  {m.quantidade} · {resumoDias(m.diasDaSemana)} ·{' '}
                  {m.horarios.join(', ')}
                </p>
                <p className="med-meta">
                  {m.status === 'concluido' && 'Curso concluído'}
                  {m.status === 'inativo' && 'Inativo'}
                  {m.status === 'ativo' && progressos[m.id]
                    ? `Curso ${progressos[m.id]}`
                    : m.status === 'ativo' && m.totalTomas
                      ? `Curso 0/${m.totalTomas}`
                      : null}
                </p>
              </div>
              <div className="med-actions">
                <button type="button" className="link-btn" onClick={() => editar(m)}>
                  Editar
                </button>
                {m.status !== 'concluido' && (
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => void alternarAtivo(m.id)}
                  >
                    {m.status === 'ativo' ? 'Desativar' : 'Ativar'}
                  </button>
                )}
                <button
                  type="button"
                  className="link-btn danger"
                  onClick={() => {
                    if (confirm(`Excluir ${m.nome}?`)) void remover(m.id)
                  }}
                >
                  Excluir
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!form && medicamentos.length > 0 && (
        <p className="muted tip">
          Vários medicamentos podem usar o mesmo horário — cada um terá seu próprio
          aviso. <Link to="/">Ver hoje</Link>
        </p>
      )}
    </section>
  )
}
