import { Link, useNavigate } from 'react-router-dom';
import { useRoom } from '../contexts/useRoom';
import { useTranslation } from 'react-i18next';

function Error404() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { leaveRoom } = useRoom();

  const handleGoHome = () => {
    leaveRoom?.();
    navigate('/');

  }
  return (
    <main className="stay-dark flex flex-col min-h-screen bg-bg text-fg px-4 py-16 justify-center text-center">
      <span className="text-8xl font-extrabold tracking-tight">404</span>
      <h1 className="text-8xl font-extrabold tracking-tight">
        {t('error404.not_found')}
      </h1>
      <p className="mt-4 max-w-md leading-7 text-muted mx-auto mt-8">
        {t('error404.oops')}
      </p>

      <button
      onClick={handleGoHome}
        className=" mt-8 mx-auto flex flex-col gap-4 sm:flex-row rounded-lg 
            border px-4 py-2 cursor-pointer"
      >
        <Link to="/" className="">
          {t('error404.return')}
        </Link>
      </button>
    </main>
  );
}

export default Error404;
