import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../contexts/useAuth';
import { Button } from '../ui';

/**
 * Réglages 2FA (dans le profil).
 * 4 états possibles, pilotés par l'état local + `user.twoFactorEnabled` :
 *  - codes de secours à afficher (une seule fois, juste après activation)
 *  - 2FA active       -> formulaire de désactivation (mot de passe + code)
 *  - enrôlement en cours (otpauthUrl présent) -> QR + saisie du 1er code
 *  - 2FA désactivée   -> bouton "Enable 2FA"
 */
export function TwoFactorSettings() {
  const { user, checkAuth } = useAuth();
  const enabled = user?.twoFactorEnabled ?? false;

  const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null); // enrôlement en cours
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setOtpauthUrl(null);
    setCode('');
    setPassword('');
    setError(null);
  };

  // 1) démarrer l'enrôlement : le backend renvoie l'URI otpauth -> on en fait un QR
  const startEnroll = async () => {
    setError(null);
    try {
      const res = await apiFetch<{ otpauthUrl: string }>('/auth/2fa/enable', {
        method: 'POST',
      });
      setOtpauthUrl(res.otpauthUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error');
    }
  };

  // 2) confirmer avec le 1er code -> active la 2FA + renvoie les codes de secours
  const confirm = async () => {
    setError(null);
    try {
      const res = await apiFetch<{ recoveryCodes: string[] }>(
        '/auth/2fa/confirm',
        {
          method: 'POST',
          body: JSON.stringify({ token: code }),
        },
      );
      setRecoveryCodes(res.recoveryCodes); // affichés UNE seule fois
      setOtpauthUrl(null);
      setCode('');
      await checkAuth(); // rafraîchit user.twoFactorEnabled
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error');
    }
  };

  // 3) désactiver : mot de passe + code (ré-auth forte, côté backend)
  const disable = async () => {
    setError(null);
    try {
      await apiFetch('/auth/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ password, token: code }),
      });
      reset();
      await checkAuth();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error');
    }
  };

  return (
    <section className="mt-10">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <h2 className="text-2xl font-bold">Two-factor authentication</h2>
        <span
          className={`text-sm ${enabled ? 'text-success' : 'text-muted'}`}
        >
          {enabled ? 'Enabled' : 'Disabled'}
        </span>
      </div>

      <div className="mt-4 space-y-4">
        {error && <p className="text-sm text-red-400">{error}</p>}

        {recoveryCodes ? (
          // Codes de secours : affichés UNE SEULE fois
          <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-4">
            <p className="font-medium text-amber-300">
              Save these recovery codes now — they won't be shown again.
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm">
              {recoveryCodes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <Button
              type="button"
              variant="primary"
              className="mt-4"
              onClick={() => setRecoveryCodes(null)}
            >
              I saved them
            </Button>
          </div>
        ) : enabled ? (
          // 2FA active -> désactivation protégée
          <form
            onSubmit={(e) => {
              e.preventDefault();
              disable();
            }}
            className="space-y-3"
          >
            <p className="text-sm text-muted">
              To disable 2FA, confirm your password and a current code.
            </p>
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="block w-64 rounded-md border px-3 py-2 text-black"
            />
            <input
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="block w-64 rounded-md border px-3 py-2 text-black"
            />
            <Button type="submit" variant="ghost">
              Disable 2FA
            </Button>
          </form>
        ) : otpauthUrl ? (
          // enrôlement en cours -> QR + 1er code
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Scan this QR code in your authenticator app, then enter the
              generated code.
            </p>
            <div className="inline-block rounded-lg bg-white p-3">
              <QRCodeSVG value={otpauthUrl} size={160} />
            </div>
            <input
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="block w-64 rounded-md border px-3 py-2 text-black"
            />
            <div className="flex gap-3">
              <Button type="button" variant="primary" onClick={confirm}>
                Confirm
              </Button>
              <Button type="button" variant="ghost" onClick={reset}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          // 2FA désactivée -> activer
          <div>
            <p className="text-sm text-muted">
              Add a second factor to secure your account.
            </p>
            <Button
              type="button"
              variant="primary"
              className="mt-3"
              onClick={startEnroll}
            >
              Enable 2FA
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
