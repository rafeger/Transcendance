import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
// import { useForm } from 'react-hook-form';
import { useEffect } from 'react';
import { socket } from './lib/socket';
import { ProtectedRoute } from './components/guard/ProtectedRoute';
import { RoomRouterSync } from './components/guard/RoomRouterSync';

import Home from './pages/Home';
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
import Achievements from './pages/Achievements';
import PublicProfile from './pages/PublicProfile';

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
    const onConnect = () => {
      console.log('connected WS, id=', socket.id);
    };

    // le bandeau « reconnexion » est affiché par le Layout (useRoom)
    const onDisconnect = (reason: string) => {
      console.log('disconnected WS :', reason);
    };

    const onError = (err: Error) => {
      console.log('refused WS :', err.message);
    };

    const onException = (err: unknown) => {
      console.log('⚠️ Erreur ValidationPipe:', err);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onError);
    socket.on('exception', onException);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onError);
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
    <RoomRouterSync />

      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/lobby" element={<ProtectedRoute><Lobby /></ProtectedRoute>} />
          <Route path="/room/:code" element={<ProtectedRoute><Room /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/profile/:username" element={<ProtectedRoute><PublicProfile /></ProtectedRoute>} />
          <Route path="/friends" element={<ProtectedRoute><Friends /></ProtectedRoute>} />
          <Route path="/ranking" element={<ProtectedRoute><Ranking /></ProtectedRoute>} />
          <Route path="/achievements" element={<ProtectedRoute><Achievements /></ProtectedRoute>} />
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
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
