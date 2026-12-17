import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { ApiError } from './api.ts';
import { SiteHeader } from './components/SiteHeader.tsx';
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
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
            <Route path="*" element={<p>Page not found. <Link to="/">See your plans</Link></p>} />
          </Routes>
        </main>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
