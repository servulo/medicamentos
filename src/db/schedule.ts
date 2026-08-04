import type { Dose, Medicamento } from '../types'
import {
  limparDosesPendentesFuturas,
  listarDosesAbertas,
  listarDosesMedicamento,
  listarDosesPorData,
  listarMedicamentos,
  novoId,
  obterDose,
  obterMedicamento,
  salvarDose,
  salvarDoses,
  salvarMedicamento,
} from './index'

const JANELA_DIAS = 14

export function hojeISO(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function adicionarDias(dataISO: string, dias: number): string {
  const [y, m, d] = dataISO.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + dias)
  return hojeISO(dt)
}

export function diaSemanaDe(dataISO: string): number {
  const [y, m, d] = dataISO.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

export function formatarDataBR(dataISO: string): string {
  const [y, m, d] = dataISO.split('-')
  return `${d}/${m}/${y}`
}

export function formatarHora(horario: string): string {
  return horario
}

export function doseDueAt(dose: Dose): Date {
  if (dose.avisarEm) return new Date(dose.avisarEm)
  const [y, m, d] = dose.data.split('-').map(Number)
  const [hh, mm] = dose.horario.split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm, 0, 0)
}

function chaveDose(medicamentoId: string, data: string, horario: string) {
  return `${medicamentoId}|${data}|${horario}`
}

export async function regenerarAgendaMedicamento(medicamentoId: string) {
  const med = await obterMedicamento(medicamentoId)
  if (!med || med.status !== 'ativo') return

  const hoje = hojeISO()
  await limparDosesPendentesFuturas(medicamentoId, hoje)

  const existentes = await listarDosesMedicamento(medicamentoId)
  const existentesKeys = new Set(
    existentes.map((d) => chaveDose(d.medicamentoId, d.data, d.horario)),
  )
  let totalExistente = existentes.length

  if (med.totalTomas != null && totalExistente >= med.totalTomas) {
    await talvezConcluirCurso(med)
    return
  }

  const novas: Dose[] = []

  for (let i = 0; i < JANELA_DIAS; i++) {
    const data = adicionarDias(hoje, i)
    const dow = diaSemanaDe(data)
    if (!med.diasDaSemana.includes(dow)) continue

    const horarios = [...med.horarios].sort()
    for (const horario of horarios) {
      if (med.totalTomas != null && totalExistente + novas.length >= med.totalTomas) {
        break
      }
      const key = chaveDose(med.id, data, horario)
      if (existentesKeys.has(key)) continue

      // Não criar dose no passado do dia de hoje (exceto se ainda não passou? — criar e deixar atrasada)
      novas.push({
        id: novoId(),
        medicamentoId: med.id,
        data,
        horario,
        status: 'pendente',
        avisarEm: null,
        notificadoEm: null,
      })
      existentesKeys.add(key)
    }

    if (med.totalTomas != null && totalExistente + novas.length >= med.totalTomas) {
      break
    }
  }

  if (novas.length) await salvarDoses(novas)
  await talvezConcluirCurso(med)
}

export async function regenerarTodasAgendas() {
  const meds = await listarMedicamentos()
  for (const m of meds) {
    if (m.status === 'ativo') {
      await regenerarAgendaMedicamento(m.id)
    }
  }
}

export async function talvezConcluirCurso(med: Medicamento) {
  if (med.totalTomas == null || med.status !== 'ativo') return

  const doses = await listarDosesMedicamento(med.id)
  if (doses.length < med.totalTomas) return

  const todasFinais = doses.every((d) => d.status === 'tomado' || d.status === 'pulado')
  if (!todasFinais) return

  const atualizado: Medicamento = {
    ...med,
    status: 'concluido',
    atualizadoEm: new Date().toISOString(),
  }
  await salvarMedicamento(atualizado)
}

export async function progressoCurso(medicamentoId: string) {
  const med = await obterMedicamento(medicamentoId)
  if (!med?.totalTomas) return null
  const tomadas = (await listarDosesMedicamento(medicamentoId)).filter(
    (d) => d.status === 'tomado',
  ).length
  return { tomadas, total: med.totalTomas }
}

export async function reconciliar() {
  await regenerarTodasAgendas()
}

export async function dosesDeHojeComStatus() {
  const data = hojeISO()
  const doses = await listarDosesPorData(data)
  const meds = await listarMedicamentos()
  const mapa = new Map(meds.map((m) => [m.id, m]))

  // Incluir doses adiadas de outros dias que avisam hoje
  const abertas = await listarDosesAbertas()
  const agora = new Date()
  const extras = abertas.filter((d) => {
    if (d.data === data) return false
    if (!d.avisarEm) return false
    const avisar = new Date(d.avisarEm)
    return hojeISO(avisar) === data || avisar <= agora
  })

  const todas = [...doses]
  for (const e of extras) {
    if (!todas.some((d) => d.id === e.id)) todas.push(e)
  }

  return todas
    .map((d) => ({ dose: d, medicamento: mapa.get(d.medicamentoId)! }))
    .filter((x) => x.medicamento)
    .sort((a, b) => {
      const ta = doseDueAt(a.dose).getTime()
      const tb = doseDueAt(b.dose).getTime()
      return ta - tb || a.medicamento.nome.localeCompare(b.medicamento.nome, 'pt-BR')
    })
}

export async function marcarNotificado(doseId: string) {
  const dose = await obterDose(doseId)
  if (!dose) return
  if (dose.status === 'pendente' || dose.status === 'adiado') {
    dose.status = 'notificado'
    dose.notificadoEm = new Date().toISOString()
    await salvarDose(dose)
  }
}
