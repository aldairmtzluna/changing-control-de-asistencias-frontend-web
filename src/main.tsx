import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import { AppRoutes } from './App';
import { AdminModulesProvider } from './auth/AdminModulesProvider';
import { SessionProvider } from './auth/SessionProvider';
import { AlertProvider } from './components/alert/AlertProvider';
import { I18nProvider } from './i18n/I18nProvider';
import { ThemeProvider } from './theme/ThemeProvider';
import './styles/tokens.css';
import './styles/theme.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <I18nProvider>
          {/* Las alertas envuelven todo: cualquier pantalla puede invocarlas. */}
          <AlertProvider>
            <SessionProvider>
              <AdminModulesProvider>
                <AppRoutes />
              </AdminModulesProvider>
            </SessionProvider>
          </AlertProvider>
        </I18nProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
);
