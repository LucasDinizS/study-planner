import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { ApiError } from './api.ts';
import { SiteHeader } from './components/SiteHeader.tsx';
import { I18nProvider, useI18n } from './i18n.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { NewPlanPage } from './pages/NewPlanPage.tsx';
import { PlanPage } from './pages/PlanPage.tsx';
import '@fontsource-variable/instrument-sans/wdth.css';
import '@fontsource/alfa-slab-one';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Client errors will not fix themselves: show them right away.
      retry: (failures, error) => !(error instanceof ApiError && error.status < 500) && failures < 2,
    },
  },
});

function NotFound() {
  const { t } = useI18n();
  return <p>{t.pageNotFound} <Link to="/">{t.seeYourPlans}</Link></p>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SiteHeader />
        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/new" element={<NewPlanPage />} />
            <Route path="/plans/:id" element={<PlanPage />} />
            <Route path="/login" element={<AccountPage key="login" mode="login" />} />
            <Route path="/register" element={<AccountPage key="register" mode="register" />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
      </BrowserRouter>
    </QueryClientProvider>
    </I18nProvider>
  </StrictMode>,
);
