import { Link, NavLink } from 'react-router-dom';
import { VARIANT } from '../lib/variant.js';

export function Layout({ children }) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <Link to="/" className="brand">
            <span className="brand-title">Через границы</span>
            <span className="variant-badge">
              Вариант {VARIANT.number} · {VARIANT.startCode}
            </span>
          </Link>
          <nav className="nav-links">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                isActive ? 'nav-link active' : 'nav-link'
              }
            >
              Новая игра
            </NavLink>
            <NavLink
              to="/play"
              className={({ isActive }) =>
                isActive ? 'nav-link active' : 'nav-link'
              }
            >
              Игра
            </NavLink>
            <NavLink
              to="/history"
              className={({ isActive }) =>
                isActive ? 'nav-link active' : 'nav-link'
              }
            >
              История
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="app-main">{children}</main>
    </div>
  );
}
