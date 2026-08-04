import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { DoseActionModal } from './components/DoseActionModal'
import { Layout } from './components/Layout'
import { obterDose, obterMedicamento } from './db'
import { progressoCurso } from './db/schedule'
import { bootstrapApp } from './hooks/useAppData'
import { iniciarMonitoramento, registrarAcao } from './notifications'
import { ConfiguracoesPage } from './pages/ConfiguracoesPage'
import { HistoricoPage } from './pages/HistoricoPage'
import { HojePage } from './pages/HojePage'
import { MedicamentosPage } from './pages/MedicamentosPage'
import type { Dose, Medicamento } from './types'

function AppRoutes() {
  const [alerta, setAlerta] = useState<{
    dose: Dose
    medicamento: Medicamento
    progresso: { tomadas: number; total: number } | null
  } | null>(null)

  useEffect(() => {
    void bootstrapApp()
    iniciarMonitoramento((doseId) => {
      void (async () => {
        const dose = await obterDose(doseId)
        if (!dose) return
        if (
          dose.status !== 'pendente' &&
          dose.status !== 'notificado' &&
          dose.status !== 'adiado'
        ) {
          return
        }
        const med = await obterMedicamento(dose.medicamentoId)
        if (!med) return
        const progresso = await progressoCurso(med.id)
        setAlerta({ dose, medicamento: med, progresso })
      })()
    })
  }, [])

  async function agir(acao: 'tomado' | 'adiado' | 'pulado', minutos?: number) {
    if (!alerta) return
    await registrarAcao(alerta.dose.id, acao, minutos ?? null)
    setAlerta(null)
  }

  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HojePage />} />
          <Route path="medicamentos" element={<MedicamentosPage />} />
          <Route path="historico" element={<HistoricoPage />} />
          <Route path="configuracoes" element={<ConfiguracoesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>

      {alerta && (
        <DoseActionModal
          dose={alerta.dose}
          medicamento={alerta.medicamento}
          progresso={alerta.progresso}
          onTomou={() => void agir('tomado')}
          onPulou={() => void agir('pulado')}
          onAdiar={(m) => void agir('adiado', m)}
          onFechar={() => setAlerta(null)}
        />
      )}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
