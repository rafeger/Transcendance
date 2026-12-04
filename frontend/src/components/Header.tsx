import { Link, NavLink } from 'react-router-dom';
import { useTheme } from "../contexts/ThemeContext";
import { useState } from "react";
import { IoSettingsSharp } from "react-icons/io5";
import { Button } from './ui';

function Header() {
  const { theme, setTheme } = useTheme();
  const [isSettingOpen, setSettingOpen] = useState(false);

  return (
    <header className={`border-b ${theme === 'dark' ?
    "bg-linear-to-r from-purple-700 to-pink-600" : theme === 'light' ?
    "bg-linear-to-r from-teal-300 to-sky-300" : 
    "bg-linear-to-r from-[#E9D7B5] to-[#D8BD91] border-[#C4A779]"}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5">
        <div className="relative z-50">
          <Button
            type="button"
            onClick={() => setSettingOpen((open) => !open)}
            className={`rounded-lg border px-4 py-2 transition ${
            theme === 'dark' ? "border-white/20 bg-blue-700" : 
            theme === 'papyrus' ? "bg-yellow-50 hover:bg-yellow-100"
              : "border-slate-300 bg-rose-200 hover:bg-rose-300"
              }`}
            >
            <IoSettingsSharp size={24} color='black'/>
          </Button>
          {isSettingOpen && (
          <section
            className={`mt-4 max-w-sm rounded-xl border p-5 ${
            theme === "dark"
            ? "border-white/20 bg-blue-700 text-white"
            : theme === "papyrus"
              ? "border-[#C4A779] bg-[#F3E6CC] text-[#654321]"
              : "border-slate-300 bg-rose-200 text-slate-900"
          }`}>
            <h2 className="text-xl font-bold">
              Settings
            </h2>
      
            <div className="mt-4 flex items-center justify-between gap-4">
              <span>Theme</span>
              <div className='flex flex-col'>
                <Button type="button" onClick={() => setTheme('dark')}
                variant={theme === 'dark' ? 'primary' : 'secondary'}
                className='hover:bg-sky-700'>
                  Dark
                </Button>

                <Button type="button" onClick={() => setTheme('light')}
                variant={theme === 'light' ? 'primary' : 'secondary'}
                className='hover:bg-rose-300'
                >
                  Light
                </Button>

                <Button type="button" onClick={() => setTheme('papyrus')}
                variant={theme === 'papyrus' ? 'primary' : 'secondary'}
                className='hover:bg-yellow-900'
                >
                  Papyrus
                </Button>
              </div>
            </div>
          </section>
        )}
      </div>

        <Link to="/" className="text-5xl font-extrabold tracking-wide">
          <span className={`${theme === 'dark' ? "text-pink-400" :
            theme === 'light' ? "text-green-400" : "text-[#AD8928]"
           }`}>Quiz</span>
          <span className={`${theme === 'dark' ? "text-blue-500" :
            theme === 'light' ? "text-sky-400" : "text-[#654321]"
           }`}>Arena</span>
        </Link>
        <nav
          aria-label="Navigation principale"
          className="flex items-center gap-4 md:gap-8"
        >
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `hidden text-xl font-semibold transition hover:text-white sm:block ${
                isActive ? 'text-white' : 'text-slate-400'
              }`
            }
          >
            Home
          </NavLink>

          <NavLink
            to="/quiz"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-white ${
                isActive ? 'text-white' : 'text-slate-400'
              }`
            }
          >
            Quiz
          </NavLink>

          <NavLink
            to="/lobby"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-white ${
                isActive ? 'text-white' : 'text-slate-400'
              }`
            }
          >
            Lobby
          </NavLink>

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-white ${
                isActive ? 'text-white' : 'text-slate-400'
              }`
            }
          >
            Profile
          </NavLink>

          <NavLink
            to="/friends"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-white ${
                isActive ? 'text-white' : 'text-slate-400'
              }`
            }
          >
            Friends
          </NavLink>

          <NavLink
            to="/ranking"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-white ${
                isActive ? 'text-white' : 'text-slate-400'
              }`
            }
          >
            Ranking
          </NavLink>

          <Link
            to="/auth"
            className="rounded-xl bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-400"
          >
            Connexion
          </Link>
        </nav>
      </div>
    </header>
  );
}

export default Header;
