import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { HomePage } from './pages/HomePage.tsx';
import { NewPlanPage } from './pages/NewPlanPage.tsx';
import { PlanPage } from './pages/PlanPage.tsx';
import '@fontsource-variable/instrument-sans/wdth.css';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <BrowserRouter>
        <header className="site-header">
          <Link to="/" className="wordmark"><span>Study</span> planner</Link>
        </header>
        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/new" element={<NewPlanPage />} />
            <Route path="/plans/:id" element={<PlanPage />} />
            <Route path="*" element={<p>Page not found. <Link to="/">See your plans</Link></p>} />
          </Routes>
        </main>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
