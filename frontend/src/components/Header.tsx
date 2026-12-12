import { Link, NavLink } from 'react-router-dom';
import { useState } from "react";
import { IoSettingsSharp } from "react-icons/io5";
import { Button } from './ui';
import ThemeSwitcher from './ThemeSwitcher';
import UserMenu from './UserMenu';
import { useAuth } from '../contexts/useAuth';

function Header() {
  const { isAuthenticated, isLoading } = useAuth();
  const [isSettingOpen, setSettingOpen] = useState(false);
  // connecté : les réglages sont dans le menu du compte (UserMenu)
  const showSettings = !isLoading && !isAuthenticated;

  return (
    <header className="border-b border-chrome-line bg-chrome">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5">
        {/* place gardée même vide : le logo ne bouge pas à la connexion */}
        <div className="relative z-50 min-w-15">
          {showSettings && (
            <>
              <Button
                type="button"
                onClick={() => setSettingOpen((open) => !open)}
                aria-expanded={isSettingOpen}
                aria-label="Settings"
                className="rounded-lg border border-slate-300 bg-rose-200 px-4 py-2 transition hover:bg-rose-300
                dark:border-white/20 dark:bg-blue-700 dark:hover:bg-blue-700
                papyrus:border-border papyrus:bg-surface papyrus:hover:bg-raised"
              >
                <IoSettingsSharp size={24} color='black'/>
              </Button>
              {isSettingOpen && (
                <section className="mt-4 max-w-sm rounded-xl border bg-rose-200 p-5
                dark:bg-blue-700 papyrus:border-border papyrus:bg-surface">
                  <h2 className="text-xl font-bold">
                    Settings
                  </h2>

                  <div className="mt-4 flex items-center justify-between gap-4">
                    <span>Theme</span>
                    <ThemeSwitcher />
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <Link to="/" className="text-5xl font-extrabold tracking-wide">
          <span className='text-brand-1'>Quiz</span>
          <span className="text-brand-2">Arena</span>
        </Link>
        <nav
          aria-label="Navigation principale"
          className="flex items-center gap-4 md:gap-8"
        >
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `hidden text-xl font-semibold transition hover:text-nav-active sm:block ${
                isActive ? 'text-nav-active' : 'text-nav'
              }`
            }
          >
            Home
          </NavLink>

          <NavLink
            to="/quiz"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-nav-active ${
                isActive ? 'text-nav-active' : 'text-nav'
              }`
            }
          >
            Quiz
          </NavLink>

          <NavLink
            to="/lobby"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-nav-active ${
                isActive ? 'text-nav-active' : 'text-nav'
              }`
            }
          >
            Lobby
          </NavLink>

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-nav-active ${
                isActive ? 'text-nav-active' : 'text-nav'
              }`
            }
          >
            Profile
          </NavLink>

          <NavLink
            to="/friends"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-nav-active ${
                isActive ? 'text-nav-active' : 'text-nav'
              }`
            }
          >
            Friends
          </NavLink>

          <NavLink
            to="/ranking"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-nav-active ${
                isActive ? 'text-nav-active' : 'text-nav'
              }`
            }
          >
            Ranking
          </NavLink>

          {/* largeur fixe : le logo ne bouge pas quand la photo remplace « Connexion » */}
          <div className="flex min-w-28 justify-end">
            {isLoading ? (
              // session pas encore vérifiée : ni « Connexion » ni photo
              <span aria-hidden="true" className="size-11" />
            ) : isAuthenticated ? (
              <UserMenu />
            ) : (
              <Link
                to="/auth"
                className="rounded-xl bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-400
                papyrus:bg-primary papyrus:hover:bg-primary-hover"
              >
                Connexion
              </Link>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

export default Header;
