import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Dose, HistoricoEvento, Medicamento } from '../types'

interface MedicamentosDB extends DBSchema {
  medicamentos: {
    key: string
    value: Medicamento
    indexes: { 'by-status': string }
  }
  doses: {
    key: string
    value: Dose
    indexes: {
      'by-medicamento': string
      'by-data': string
      'by-status': string
      'by-medicamento-data-horario': [string, string, string]
    }
  }
  historico: {
    key: string
    value: HistoricoEvento
    indexes: {
      'by-timestamp': string
      'by-medicamento': string
    }
  }
}

const DB_NAME = 'medicamentos-db'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<MedicamentosDB>> | null = null

export function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<MedicamentosDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const meds = db.createObjectStore('medicamentos', { keyPath: 'id' })
        meds.createIndex('by-status', 'status')

        const doses = db.createObjectStore('doses', { keyPath: 'id' })
        doses.createIndex('by-medicamento', 'medicamentoId')
        doses.createIndex('by-data', 'data')
        doses.createIndex('by-status', 'status')
        doses.createIndex('by-medicamento-data-horario', [
          'medicamentoId',
          'data',
          'horario',
        ])

        const hist = db.createObjectStore('historico', { keyPath: 'id' })
        hist.createIndex('by-timestamp', 'timestamp')
        hist.createIndex('by-medicamento', 'medicamentoId')
      },
    })
  }
  return dbPromise
}

export function novoId() {
  return crypto.randomUUID()
}

export async function listarMedicamentos(): Promise<Medicamento[]> {
  const db = await getDb()
  const all = await db.getAll('medicamentos')
  return all.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

export async function obterMedicamento(id: string) {
  const db = await getDb()
  return db.get('medicamentos', id)
}

export async function salvarMedicamento(med: Medicamento) {
  const db = await getDb()
  await db.put('medicamentos', med)
}

export async function excluirMedicamento(id: string) {
  const db = await getDb()
  const doses = await db.getAllFromIndex('doses', 'by-medicamento', id)
  const tx = db.transaction(['medicamentos', 'doses'], 'readwrite')
  await tx.objectStore('medicamentos').delete(id)
  for (const d of doses) {
    if (d.status === 'pendente' || d.status === 'notificado' || d.status === 'adiado') {
      await tx.objectStore('doses').delete(d.id)
    }
  }
  await tx.done
}

export async function listarDosesPorData(data: string): Promise<Dose[]> {
  const db = await getDb()
  return db.getAllFromIndex('doses', 'by-data', data)
}

export async function listarDosesMedicamento(medicamentoId: string): Promise<Dose[]> {
  const db = await getDb()
  return db.getAllFromIndex('doses', 'by-medicamento', medicamentoId)
}

export async function listarDosesAbertas(): Promise<Dose[]> {
  const db = await getDb()
  const all = await db.getAll('doses')
  return all.filter(
    (d) => d.status === 'pendente' || d.status === 'notificado' || d.status === 'adiado',
  )
}

export async function obterDose(id: string) {
  const db = await getDb()
  return db.get('doses', id)
}

export async function salvarDose(dose: Dose) {
  const db = await getDb()
  await db.put('doses', dose)
}

export async function salvarDoses(doses: Dose[]) {
  const db = await getDb()
  const tx = db.transaction('doses', 'readwrite')
  for (const d of doses) {
    await tx.store.put(d)
  }
  await tx.done
}

/** Remove doses pendentes futuras (sem adiamento ativo) para regenerar agenda. */
export async function limparDosesPendentesFuturas(medicamentoId: string, aPartirDe: string) {
  const db = await getDb()
  const doses = await db.getAllFromIndex('doses', 'by-medicamento', medicamentoId)
  const tx = db.transaction('doses', 'readwrite')
  for (const d of doses) {
    if (d.status === 'pendente' && d.data >= aPartirDe) {
      await tx.store.delete(d.id)
    }
  }
  await tx.done
}

export async function contarDosesMedicamento(medicamentoId: string): Promise<number> {
  const doses = await listarDosesMedicamento(medicamentoId)
  return doses.length
}

export async function contarTomadas(medicamentoId: string): Promise<number> {
  const doses = await listarDosesMedicamento(medicamentoId)
  return doses.filter((d) => d.status === 'tomado').length
}

export async function adicionarHistorico(evento: HistoricoEvento) {
  const db = await getDb()
  await db.put('historico', evento)
}

export async function listarHistorico(limite = 200): Promise<HistoricoEvento[]> {
  const db = await getDb()
  const all = await db.getAllFromIndex('historico', 'by-timestamp')
  return all.reverse().slice(0, limite)
}

export async function limparTodosDados() {
  const db = await getDb()
  const tx = db.transaction(['medicamentos', 'doses', 'historico'], 'readwrite')
  await tx.objectStore('medicamentos').clear()
  await tx.objectStore('doses').clear()
  await tx.objectStore('historico').clear()
  await tx.done
}
