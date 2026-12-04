import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useEffect } from 'react';
// import { useForm } from 'react-hook-form';
// import { useEffect, useState } from 'react';
import { socket } from './lib/socket';
import { ProtectedRoute } from './components/guard/ProtectedRoute';
import Home from './pages/Home';
import Quiz from './pages/Quiz';
import Auth from './pages/Auth';
import Lobby from './pages/Lobby';
import MainLayout from './layout/Layout';
import Profile from './pages/Profile';
import Friends from './pages/Friends';
import Privacy from './pages/Privacy';
import CGU from './pages/CGU';
import Error404 from './pages/Error404';
import Room from './pages/Room';
import Ranking from './pages/Ranking';

// interface ChatMessage {
// from:     string;
// content:  string;
// at:       string;
// }
// Catalogue du design system : uniquement en développement (absent du build de prod).
const DevUi = import.meta.env.DEV
  ? lazy(() => import('./pages/dev/DevUi'))
  : null;

function App() {
  // check connection state + log debug
  useEffect(() => {
    // Handlers nommés : off() doit recevoir la MÊME fonction que on().
    // Sans handler, off('connect') retirerait aussi les écouteurs posés
    // ailleurs (ex. la resynchronisation du jeu après une reconnexion).
    const onConnect = () => console.log('connected WS, id=', socket.id);
    const onDisconnect = (reason: string) =>
      console.log('disconnected WS :', reason);
    // err.message === 'UNAUTHORIZED' : JWT absent, invalide ou expiré.
    const onConnectError = (err: Error) =>
      console.log('refused WS :', err.message);
    const onException = (err: unknown) =>
      console.log('⚠️ Erreur ValidationPipe:', err);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('exception', onException);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('exception', onException);
    };
  }, []);

  //messages

  // const [messages, setMessages] = useState<ChatMessage[]>([]);
  // useEffect(() => {
  // const onMessage = (msg:ChatMessage) =>
  // setMessages((prev) => [...prev,msg]);
  // socket.on('chatMessage', onMessage);
  // return () => {
  // socket.off('chatMessage',onMessage);//cleanup à chaque démontage
  // };
  // }, []);

  // const sendMessage = () => {
  // if (messages.trim()) {
  // socket.emit('message_to_server', messages);
  // setMessages('');
  // }
  // };

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/quiz" element={<Quiz />} />
          <Route path="/lobby" element={<ProtectedRoute><Lobby /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/friends" element={<ProtectedRoute><Friends /></ProtectedRoute>} />
          <Route path="/ranking" element={<ProtectedRoute><Ranking /></ProtectedRoute>} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<CGU />} />
          {DevUi && (
            <Route
              path="/dev/ui"
              element={
                <Suspense fallback={null}>
                  <DevUi />
                </Suspense>
              }
            />
          )}
          <Route path="*" element={<Error404 />} />
          <Route path="/room/:code" element={<ProtectedRoute><Room /></ProtectedRoute>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
