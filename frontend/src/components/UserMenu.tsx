import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Trophy, UserRound } from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { Avatar, Button } from './ui';
import ThemeSwitcher from './ThemeSwitcher';
import { useTranslation } from 'react-i18next';
import LanguageSelector from './language/LanguageSelect';

// Menu du compte, à droite de l'en-tête quand on est connecté. La photo de
// profil ouvre un panneau : lien vers le profil, réglages, déconnexion.
// Il se ferme avec Échap, par un clic ailleurs, ou en suivant le lien.
function UserMenu() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const settingsId = useId();

  // Écouteurs posés seulement quand le menu est ouvert, retirés à la fermeture
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus(); // le clavier reprend là où il était
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  async function handleLogout() {
    setOpen(false);
    // d'abord l'accueil : sur une page réservée aux connectés, la garde
    // renverrait sinon vers /login dès que la session disparaît
    navigate('/');
    await logout(); // POST /api/auth/logout efface le cookie, ferme le socket
  }

  return (
    <div ref={rootRef} className="relative z-50">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Account menu (${user.userName})`}
        className="flex items-center gap-1 rounded-full p-0.5 transition hover:bg-fg/10
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Avatar name={user.userName} src={user.avatarUrl} size="md" />
        <ChevronDown
          aria-hidden="true"
          className={`size-4 text-nav transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute top-full right-0 mt-3 w-80 rounded-card border border-border bg-surface p-2 text-fg shadow-xl"
        >
          <div className="flex items-center gap-3 px-3 py-2">
            <Avatar name={user.userName} src={user.avatarUrl} size="md" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.userName}</p>
              <p className="truncate text-sm text-muted">{user.email}</p>
            </div>
          </div>

          <hr className="my-2 border-border" />

          <Link
            to="/profile"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-control px-3 py-2 font-medium transition-colors hover:bg-fg/5
            focus-visible:outline-2 focus-visible:outline-primary"
          >
            <UserRound aria-hidden="true" className="size-4 text-muted" />
            {t('header.profile')}
          </Link>
          <Link
            to="/achievements"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-control px-3 py-2 font-medium transition-colors hover:bg-fg/5
            focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Trophy aria-hidden="true" className="size-4 text-muted" />
            {t('header.achievements')}
          </Link>

          <hr className="my-2 border-border" />

          <section aria-labelledby={settingsId} className="px-3 py-2">
            <h2 id={settingsId} className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
              {t('header.settings')}
            </h2>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm">{t('header.theme')}</span>
              <ThemeSwitcher />
            </div>
            <div className='mt-4 flex items-center justify-between gap-4'>
                    <span>{t('header.language')}</span>
                    <LanguageSelector />
                  </div>
          </section>

          <hr className="my-2 border-border" />

          <Button variant="danger" className="w-full" onClick={handleLogout}>
            <LogOut aria-hidden="true" className="size-4" />
            {t('header.logout')}
          </Button>
        </div>
      )}
    </div>
  );
}

export default UserMenu;
