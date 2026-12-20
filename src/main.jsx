import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom';
import App from './App.jsx';
import { PortfolioProvider } from './data/PortfolioContext.jsx';
import './index.css';

// the dashboard is its own little app at /admin (only downloaded when you go there)
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

// The real site uses normal URLs (/work, /about…). The single-file preview build can't,
// so it keeps the route in memory instead (VITE_ROUTER=memory).
const Router = import.meta.env.VITE_ROUTER === 'memory' ? MemoryRouter : BrowserRouter;

createRoot(document.getElementById('root')).render(
  <Router>
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={null}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route
        path="*"
        element={
          <PortfolioProvider>
            <App />
          </PortfolioProvider>
        }
      />
    </Routes>
  </Router>
);
