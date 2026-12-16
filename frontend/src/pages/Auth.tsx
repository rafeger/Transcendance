import { useState } from 'react';
import { FaRegEye, FaRegEyeSlash } from 'react-icons/fa6';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, registerSchema } from '../schemas/auth.ts';
import { useAuth } from '../contexts/useAuth';
import { Input, Button } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useTranslation } from 'react-i18next';

type AuthFormData = {
  email: string;
  password: string;
  username?: string;
};

function Auth() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { checkAuth } = useAuth();
  const from = location.state?.from?.pathname || '/';
  const [isRegister, setRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [twofaPending, setTwofaPending] = useState(false);
  const [code, setCode] = useState('');

  const currentSchema = isRegister ? registerSchema : loginSchema;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormData>({
    resolver: zodResolver(currentSchema) as Resolver<AuthFormData>,
  });

  const toggleMode = (registerMode: boolean) => {
    setRegister(registerMode);
    setServerError(null);
    reset(); //vide champs + erreurs precedentes
  };

  const onSubmit = async (data: AuthFormData) => {
    setServerError(null);
    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
      const body = isRegister
        ? {
            email: data.email,
            userName: data.username,
            password: data.password,
          }
        : { email: data.email, password: data.password };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', //to save jwt in the front
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Authentification failed');
      }

      if (isRegister) {
        toggleMode(false);
        alert('Account created! Please sign in.');
        return;
      }

      const result = await response.json(); // { twofaRequired: boolean }
      if (result.twofaRequired) {
        setTwofaPending(true); // on affiche l'écran « entre ton code », PAS de checkAuth/navigate ici
        return;
      }
      await checkAuth();
      navigate(from, { replace: true });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setServerError(err.message);
      } else {
        setServerError('An error occured');
      }
    }
  };

  const onSubmit2fa = async () => {
    setServerError(null);
    if (!/^\d{6}$/.test(code)) {
      setServerError('The code must be 6 digits.');
      return;
    }
    try {
      await apiFetch('/auth/2fa/login', {
        method: 'POST',
        body: JSON.stringify({ token: code }),
      });
      await checkAuth(); // la vraie session est posée → on recharge l'utilisateur
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : t('common.error_generic'));
    }
  };

  return (
    <main className="min-h-screen bg-page px-4 py-16">
      <div className="mx-auto max-w-md text-center">
        <h1 className="mb-6 text-3xl font-bold">
          {twofaPending
            ? t('auth.factor')
            : isRegister
              ? t('auth.sign_up_title')
              : t('auth.sign_in_title')}
        </h1>
      </div>

      {serverError && (
        <div className="mx-auto mt-4 max-w-md rounded-lg border border-red-500/50 bg-red-500/10 p-3 text-center text-sm text-error">
          {serverError}
        </div>
      )}

      {twofaPending ? (
        /* ----- Étape 2 du login : saisie du code TOTP ----- */
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit2fa();
          }}
          className="mt-6 mx-auto max-w-md space-y-5 text-center"
        >
          <p className="text-sm text-muted">
            {t('auth.enter_code')}
          </p>
          <Input
            label={t('auth.code')}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            placeholder="123456"
            className="mx-auto w-40"
          />
          <div className="flex justify-center gap-3">
            <Button type="submit" variant="primary" className="mt-2">
              {t('auth.check')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="mt-2"
              onClick={() => {
                setTwofaPending(false);
                setCode('');
                setServerError(null);
              }}
            >
              {t('auth.cancel')}
            </Button>
          </div>
        </form>
      ) : (
        /* ----- Login / Register classique ----- */
        <>
          {/* Onglets  Sign In / Register */}
          <div
            className="mt-6 grid grid-cols-2 gap-2 rounded-lg bg-indigo-950
        p-1 w-full mx-auto max-w-md papyrus:bg-raised"
          >
            <Button
              type="button"
              variant="ghost"
              onClick={() => toggleMode(false)}
              className={`rounded-md px-4 py-2 font-medium transition ${
                !isRegister
                  ? 'bg-purple-400 text-white hover:bg-purple-400 papyrus:bg-primary papyrus:hover:bg-primary'
                  : 'text-white hover:text-white papyrus:text-fg papyrus:hover:text-fg'
              }`}
            >
              {t('auth.button_sign_in')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => toggleMode(true)}
              className={`rounded-md px-4 py-2 font-medium transition ${
                isRegister
                  ? 'bg-purple-400 text-white hover:bg-purple-400 papyrus:bg-primary papyrus:hover:bg-primary'
                  : 'text-white hover:text-white papyrus:text-fg papyrus:hover:text-fg'
              }`}
            >
              {t('auth.button_sign_up')}
            </Button>
          </div>

          <div className="mt-4 mx-auto max-w-md">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                window.location.href = '/api/auth/42';
              }}
              className="w-full rounded-md px-4 py-2 font-medium transition
              bg-purple-400 text-white hover:bg-purple-500 papyrus:bg-primary papyrus:hover:bg-primary-hover"
            >
              {t('auth.login42')}
            </Button>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="mt-6 space-y-5 text-center"
          >
            {isRegister && (
              <div className="mx-auto w-55">
                <Input
                  {...register('username')}
                  label={t('auth.username')}
                  type="text"
                  placeholder={t('auth.placeholder_name')}
                />
                {errors.username && (
                  <p className="mt-1 text-xs text-error">
                    {errors.username.message}
                  </p>
                )}
              </div>
            )}

            <div className="mx-auto w-55">
              <Input
                {...register('email')}
                label={t('auth.email')}
                id="email"
                type="text"
                placeholder={t('auth.placeholder_email')}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-error">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="mx-auto w-55">
              <div className="relative">
                <Input
                  {...register('password')}
                  label={t('auth.password')}
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder={t('auth.placeholder_password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? t('auth.hide_password') : t('auth.show_password')}
                  aria-pressed={showPassword}
                  className="absolute end-2 top-8 text-lg text-muted transition-colors hover:text-fg
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {showPassword ? <FaRegEyeSlash /> : <FaRegEye />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-error">
                  {errors.password.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="mt-4"
            >
              {isSubmitting
                ? t('auth.loading')
                : isRegister
                  ? t('auth.sign_up_title')
                  : t('auth.login')}
            </Button>
          </form>
        </>
      )}
    </main>
  );
}

export default Auth;
