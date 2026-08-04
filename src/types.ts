export type MedicamentoStatus = 'ativo' | 'concluido' | 'inativo'
export type DoseStatus = 'pendente' | 'notificado' | 'tomado' | 'adiado' | 'pulado'
export type HistoricoAcao = 'tomado' | 'adiado' | 'pulado'

/** 0 = Domingo … 6 = Sábado */
export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6

export interface Medicamento {
  id: string
  nome: string
  quantidade: string
  diasDaSemana: number[]
  horarios: string[]
  totalTomas: number | null
  status: MedicamentoStatus
  criadoEm: string
  atualizadoEm: string
}

export interface Dose {
  id: string
  medicamentoId: string
  data: string
  horario: string
  status: DoseStatus
  avisarEm: string | null
  notificadoEm: string | null
}

export interface HistoricoEvento {
  id: string
  medicamentoId: string
  medicamentoNome: string
  doseId: string
  dataPrevista: string
  horarioPrevisto: string
  acao: HistoricoAcao
  minutosAdiamento: number | null
  timestamp: string
}

export interface DoseComMedicamento extends Dose {
  medicamento: Medicamento
}

export const DIAS_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const
export const DIAS_COMPLETOS = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const
export const ADIAR_OPCOES = [5, 10, 15, 30] as const
