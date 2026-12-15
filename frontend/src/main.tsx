import './lib/zod-setup.ts';          
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './contexts/ThemeContext.tsx';
import { AuthProvider } from './contexts/AuthContextValue.tsx';
import App from './App.tsx'
import "./index.css";
import './i18n.ts';
import { RoomProvider } from './contexts/RoomContextValue.tsx';
import { GameProvider } from './contexts/GameContextValue.tsx';
import { PresenceProvider } from './contexts/PresenceContextValue.tsx';
import { ToastProvider } from './components/ui/ToastProvider.tsx';

const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <PresenceProvider>
              <RoomProvider>
                <GameProvider>
                  <App />
                </GameProvider>
              </RoomProvider>
            </PresenceProvider>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
  );
