import {
  adicionarHistorico,
  listarDosesAbertas,
  listarMedicamentos,
  novoId,
  obterDose,
  obterMedicamento,
  salvarDose,
} from '../db'
import { doseDueAt, marcarNotificado, talvezConcluirCurso } from '../db/schedule'
import type { Dose, HistoricoAcao, Medicamento } from '../types'

const NOTIFIED_KEY = 'med-notified-ids'
const CHECK_INTERVAL_MS = 20_000
const inFlight = new Set<string>()

type DoseListener = (doseId: string) => void

let intervalId: number | null = null
let onDue: DoseListener | null = null

function loadNotified(): Set<string> {
  try {
    const raw = sessionStorage.getItem(NOTIFIED_KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

function saveNotified(set: Set<string>) {
  sessionStorage.setItem(NOTIFIED_KEY, JSON.stringify([...set]))
}

export function clearNotifiedForDose(doseId: string) {
  const set = loadNotified()
  set.delete(doseId)
  saveNotified(set)
}

export async function pedirPermissaoNotificacao(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.requestPermission()
}

export function statusPermissao(): NotificationPermission | 'unsupported' {
  if (!('Notification' in window)) return 'unsupported'
  return Notification.permission
}

async function mostrarNotificacao(dose: Dose, med: Medicamento) {
  const title = `Hora de tomar: ${med.nome}`
  const body = `${med.quantidade} · ${dose.horario}`
  const tag = `dose-${dose.id}`

  try {
    const reg = await navigator.serviceWorker?.ready
    if (reg?.showNotification) {
      await reg.showNotification(title, {
        body,
        tag,
        data: { doseId: dose.id, url: `/?dose=${dose.id}` },
        icon: '/pwa-192.png',
        badge: '/pwa-192.png',
      } as NotificationOptions)
      return
    }
  } catch {
    // fallback abaixo
  }

  if (Notification.permission === 'granted') {
    const n = new Notification(title, {
      body,
      tag,
      data: { doseId: dose.id },
      icon: '/pwa-192.png',
    })
    n.onclick = () => {
      window.focus()
      window.location.href = `/?dose=${dose.id}`
      n.close()
    }
  }
}

export async function verificarDosesDevidas() {
  const canNotify =
    typeof Notification !== 'undefined' && Notification.permission === 'granted'

  const agora = Date.now()
  const abertas = await listarDosesAbertas()
  const meds = await listarMedicamentos()
  const mapa = new Map(meds.map((m) => [m.id, m]))
  const notified = loadNotified()

  for (const dose of abertas) {
    const med = mapa.get(dose.medicamentoId)
    if (!med || med.status !== 'ativo') continue

    const due = doseDueAt(dose).getTime()
    if (due > agora) continue

    const chaveSessao = dose.avisarEm
      ? `${dose.id}@${dose.avisarEm}`
      : dose.id

    if (notified.has(chaveSessao) || inFlight.has(chaveSessao)) continue

    inFlight.add(chaveSessao)
    try {
      await marcarNotificado(dose.id)
      notified.add(chaveSessao)
      if (dose.avisarEm) notified.delete(dose.id)
      saveNotified(notified)

      if (canNotify) {
        await mostrarNotificacao(dose, med)
      }

      onDue?.(dose.id)
    } finally {
      inFlight.delete(chaveSessao)
    }
  }
}

export function iniciarMonitoramento(listener?: DoseListener) {
  onDue = listener ?? null
  void verificarDosesDevidas()
  if (intervalId != null) window.clearInterval(intervalId)
  intervalId = window.setInterval(() => {
    void verificarDosesDevidas()
  }, CHECK_INTERVAL_MS)

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void verificarDosesDevidas()
  })
}

export function pararMonitoramento() {
  if (intervalId != null) {
    window.clearInterval(intervalId)
    intervalId = null
  }
  onDue = null
}

export async function registrarAcao(
  doseId: string,
  acao: HistoricoAcao,
  minutosAdiamento: number | null = null,
) {
  const dose = await obterDose(doseId)
  if (!dose) return
  const med = await obterMedicamento(dose.medicamentoId)
  if (!med) return

  if (acao === 'adiado' && minutosAdiamento != null) {
    const quando = new Date(Date.now() + minutosAdiamento * 60_000)
    dose.status = 'adiado'
    dose.avisarEm = quando.toISOString()
    dose.notificadoEm = null
    await salvarDose(dose)
    clearNotifiedForDose(doseId)
    // também limpar chaves com @
    const notified = loadNotified()
    for (const k of [...notified]) {
      if (k.startsWith(`${doseId}@`) || k === doseId) notified.delete(k)
    }
    saveNotified(notified)
  } else if (acao === 'tomado') {
    dose.status = 'tomado'
    dose.avisarEm = null
    await salvarDose(dose)
  } else if (acao === 'pulado') {
    dose.status = 'pulado'
    dose.avisarEm = null
    await salvarDose(dose)
  }

  await adicionarHistorico({
    id: novoId(),
    medicamentoId: med.id,
    medicamentoNome: med.nome,
    doseId: dose.id,
    dataPrevista: dose.data,
    horarioPrevisto: dose.horario,
    acao,
    minutosAdiamento,
    timestamp: new Date().toISOString(),
  })

  if (acao === 'tomado' || acao === 'pulado') {
    await talvezConcluirCurso(med)
  }
}
