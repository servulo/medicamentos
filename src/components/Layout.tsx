import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/', label: 'Hoje', end: true },
  { to: '/medicamentos', label: 'Medicamentos' },
  { to: '/historico', label: 'Histórico' },
  { to: '/configuracoes', label: 'Ajustes' },
]

export function Layout() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-block">
          <p className="brand">Medicamentos</p>
          <p className="brand-sub">Seus horários, neste aparelho</p>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>

      <nav className="app-nav" aria-label="Principal">
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            {l.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
