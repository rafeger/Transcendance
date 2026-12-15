import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef, useId } from "react";
import { Button, useToast } from './ui';
import ThemeSwitcher from './ThemeSwitcher';
import UserMenu from './UserMenu';
import { useAuth } from '../contexts/useAuth';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { FriendshipDto } from '../types/friends';
import { socket } from '../lib/socket';
import { IoSettingsSharp, IoMenu, IoClose } from "react-icons/io5";
import { LogOut } from 'lucide-react';
import LanguageSelector from './language/LanguageSelect';
import { useTranslation } from 'react-i18next';
import { apiFetch } from '../lib/api';



function Header() {
  const { t } = useTranslation();
  const { isAuthenticated, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [isSettingOpen, setSettingOpen] = useState(false);

  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [isMenuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const mobileNavId = useId();
  // connecté : les réglages sont dans le menu du compte (UserMenu)
  const showSettings = !isLoading && !isAuthenticated;

  // Menu mobile : se ferme par Échap (focus rendu au bouton) ou par clic
  // à l'extérieur, comme le UserMenu. Écouteurs posés seulement quand il est ouvert.
  useEffect(() => {
    if (!isMenuOpen) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (menuButtonRef.current?.contains(target) || mobileNavRef.current?.contains(target)) return;
      setMenuOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isMenuOpen]);

  const { data: receivedRequests = [] } = useQuery({
    queryKey: ['friends', 'requests', 'received'],
    queryFn: () => apiFetch<FriendshipDto[]>('/friends/requests/received'),
    enabled: isAuthenticated,
  });

  useEffect(() => {

    if (!isAuthenticated) return;

    const handleRequestsReceived = () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast({variant:'info', message: "Demande d'ami reçue !"});
    };

    const hanleRequestsAccepted = (payload?: { message: string }) => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      showToast({
        variant:'success', 
        message: payload?.message || "Votre demande d'ami a été acceptée !" });
    };

    const handleFriendsRemoved = () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
    };

    socket.on('friend:request_received', handleRequestsReceived);
    socket.on('friend:request_accepted', hanleRequestsAccepted );
    socket.on('friend:removed', handleFriendsRemoved);

    return () => {
      socket.off('friend:request_received', handleRequestsReceived);
      socket.off('friend:request_accepted', hanleRequestsAccepted );
      socket.off('friend:removed', handleFriendsRemoved)
    };

  }, [isAuthenticated, queryClient, showToast]);

  const pendingCount = isAuthenticated ? receivedRequests.length : 0;

  // Déconnexion depuis le menu mobile : on ferme le menu, on repart à l'accueil
  // (sinon la garde d'une page connectée renverrait vers /auth), puis logout.
  async function handleLogout() {
    setMenuOpen(false);
    navigate('/');
    await logout();
  }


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
                    {t('header.settings')}
                  </h2>

                  <div className="mt-4 flex items-center justify-between gap-4">
                    <span>{t('header.theme')}</span>
                    <ThemeSwitcher />
                  </div>

                  <div className='mt-4 flex items-center justify-between gap-4'>
                    <span>{t('header.language')}</span>
                    <LanguageSelector />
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
          aria-label={t('header.nav_main')}
          className="hidden md:flex items-center gap-6"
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
            {t('header.home')}
          </NavLink>

          <NavLink
            to="/quiz"
            className={({ isActive }) =>
              `text-xl font-semibold transition hover:text-nav-active ${
                isActive ? 'text-nav-active' : 'text-nav'
              }`
            }
          >
            {t('header.quiz')}
          </NavLink>

          {/* Lobby, Profil, Amis, Classement réservés aux connecté·es (cohérent avec le menu mobile) */}
          {isAuthenticated && (
            <>
              <NavLink
                to="/lobby"
                className={({ isActive }) =>
                  `text-xl font-semibold transition hover:text-nav-active ${
                    isActive ? 'text-nav-active' : 'text-nav'
                  }`
                }
              >
                {t('header.lobby')}
              </NavLink>

              <NavLink
                to="/profile"
                className={({ isActive }) =>
                  `text-xl font-semibold transition hover:text-nav-active ${
                    isActive ? 'text-nav-active' : 'text-nav'
                  }`
                }
              >
                {t('header.profile')}
              </NavLink>

              <NavLink
                to="/friends"
                className={({ isActive }) =>
                  `relative inline-flex items-center gap-1.5 text-xl font-semibold transition hover:text-nav-active ${
                    isActive ? 'text-nav-active' : 'text-nav'
                  }`
                }
              >
                <span> {t('header.friends')}</span>
                {pendingCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-cyan-500 px-1.5 text-xs font-bold text-slate-950">
                    {pendingCount > 99 ? '99+' : pendingCount}
                  </span>
                )}
              </NavLink>

              <NavLink
                to="/ranking"
                className={({ isActive }) =>
                  `text-xl font-semibold transition hover:text-nav-active ${
                    isActive ? 'text-nav-active' : 'text-nav'
                  }`
                }
              >
                {t('header.ranking')}
              </NavLink>
            </>
          )}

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
                {t('header.login')}
              </Link>
            )}
          </div>
        </nav>

        <button type='button'
        ref={menuButtonRef}
        onClick={() => setMenuOpen(!isMenuOpen)}
        className='rounded-lg p-2 text-slate-700 hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800 md:hidden'
        aria-label={isMenuOpen ? t('header.close_menu') : t('header.open_menu')}
        aria-expanded={isMenuOpen} aria-controls={mobileNavId}>
          {isMenuOpen ? <IoClose size={26}/> : <IoMenu size={26}/>}
        </button>

        {isMenuOpen && (
          <nav ref={mobileNavRef} id={mobileNavId} aria-label={t('header.nav_mobile')}
          className="border-t border-slate-200 bg-white px-6 py-4 dark:border-white/10 dark:bg-slate-950 md:hidden">
            <div className="mx-auto flex max-w-7xl flex-col gap-4">
              {[
                { to: "/", label: t('header.home') },
                { to: "/quiz", label: t('header.quiz') },
                // réservés aux connecté·es
                ...(isAuthenticated
                  ? [
                      { to: "/lobby", label: t('header.lobby') },
                      { to: "/friends", label: t('header.friends') },
                      { to: "/profile", label: t('header.profile') },
                      { to: "/ranking", label: t('header.ranking') },
                    ]
                  : []),
              ].map((item) => (
                <NavLink key={item.to} to={item.to} end={item.to === "/"}
                onClick={() => setMenuOpen(false)}>
                  {item.label}
                </NavLink>
              ))}

              {/* on ne tranche rien tant que la session n'est pas vérifiée (comme le desktop) */}
              {!isLoading && (
                <>
                  <hr className="border-slate-200 dark:border-white/10" />

                  {isAuthenticated ? (
                    <>
                      {/* réglages compacts : seulement connecté·e (déconnecté·e, l'engrenage les porte déjà) */}
                      <div
                        role="group"
                        aria-label={t('header.settings')}
                        className="flex flex-wrap items-center justify-between gap-3"
                      >
                        <ThemeSwitcher />
                        <LanguageSelector />
                      </div>

                      <Button variant="danger" className="w-full" onClick={handleLogout}>
                        <LogOut aria-hidden="true" className="size-4" />
                        {t('header.logout')}
                      </Button>
                    </>
                  ) : (
                    <NavLink to="/auth" onClick={() => setMenuOpen(false)}>
                      {t('header.login')}
                    </NavLink>
                  )}
                </>
              )}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}

export default Header;
