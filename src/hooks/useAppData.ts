import { useCallback, useEffect, useState } from 'react'
import {
  excluirMedicamento,
  listarHistorico,
  listarMedicamentos,
  novoId,
  salvarMedicamento,
} from '../db'
import { progressoCurso, regenerarAgendaMedicamento, regenerarTodasAgendas } from '../db/schedule'
import type { HistoricoEvento, Medicamento } from '../types'

export function useMedicamentos() {
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    const list = await listarMedicamentos()
    setMedicamentos(list)
    setLoading(false)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const salvar = useCallback(
    async (
      input: Omit<Medicamento, 'id' | 'criadoEm' | 'atualizadoEm'> & { id?: string },
    ) => {
      const agora = new Date().toISOString()
      const existente = input.id
        ? medicamentos.find((m) => m.id === input.id)
        : undefined
      const med: Medicamento = {
        id: input.id ?? novoId(),
        nome: input.nome.trim(),
        quantidade: input.quantidade.trim(),
        diasDaSemana: [...input.diasDaSemana].sort((a, b) => a - b),
        horarios: [...input.horarios].sort(),
        totalTomas: input.totalTomas,
        status: input.status,
        criadoEm: existente?.criadoEm ?? agora,
        atualizadoEm: agora,
      }
      await salvarMedicamento(med)
      await regenerarAgendaMedicamento(med.id)
      await refresh()
      return med
    },
    [medicamentos, refresh],
  )

  const remover = useCallback(
    async (id: string) => {
      await excluirMedicamento(id)
      await refresh()
    },
    [refresh],
  )

  const alternarAtivo = useCallback(
    async (id: string) => {
      const med = medicamentos.find((m) => m.id === id)
      if (!med || med.status === 'concluido') return
      const novoStatus = med.status === 'ativo' ? 'inativo' : 'ativo'
      await salvarMedicamento({
        ...med,
        status: novoStatus,
        atualizadoEm: new Date().toISOString(),
      })
      if (novoStatus === 'ativo') await regenerarAgendaMedicamento(id)
      await refresh()
    },
    [medicamentos, refresh],
  )

  return { medicamentos, loading, refresh, salvar, remover, alternarAtivo }
}

export function useProgresso(medicamentoId: string | undefined) {
  const [prog, setProg] = useState<{ tomadas: number; total: number } | null>(null)

  useEffect(() => {
    if (!medicamentoId) {
      setProg(null)
      return
    }
    void progressoCurso(medicamentoId).then(setProg)
  }, [medicamentoId])

  return prog
}

export function useHistorico() {
  const [eventos, setEventos] = useState<HistoricoEvento[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    setEventos(await listarHistorico())
    setLoading(false)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { eventos, loading, refresh }
}

export async function bootstrapApp() {
  await regenerarTodasAgendas()
}
