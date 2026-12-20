import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { AuthProvider, useAuth } from './AuthContext.jsx';
import { ToastProvider } from './components/Toasts.jsx';
import { ConfirmProvider } from './components/Confirm.jsx';
import AdminLayout from './components/AdminLayout.jsx';
import AdminSpinner from './components/Spinner.jsx';
import Login from './pages/Login.jsx';
import SetupNeeded from './pages/SetupNeeded.jsx';
import NotAllowed from './pages/NotAllowed.jsx';
import './Admin.css';

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Projects = lazy(() => import('./pages/Projects.jsx'));
const ProjectEditor = lazy(() => import('./pages/ProjectEditor.jsx'));
const Categories = lazy(() => import('./pages/Categories.jsx'));
const Tools = lazy(() => import('./pages/Tools.jsx'));
const Skills = lazy(() => import('./pages/Skills.jsx'));
const Services = lazy(() => import('./pages/Services.jsx'));
const Testimonials = lazy(() => import('./pages/Testimonials.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Messages = lazy(() => import('./pages/Messages.jsx'));
const Media = lazy(() => import('./pages/Media.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Account = lazy(() => import('./pages/Account.jsx'));


// only signed-in admins get past this; everyone else goes to the login page.
// (The database checks admin rights again on every single request.)
function RequireAdmin({ children }) {
  const { status, session, isAdmin } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <AdminSpinner label="Checking your session…" />;
  if (!session) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (!isAdmin) return <NotAllowed />;
  return children;
}

function AdminRoutes() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/new" element={<ProjectEditor />} />
        <Route path="projects/:id" element={<ProjectEditor />} />
        <Route path="categories" element={<Categories />} />
        <Route path="tools" element={<Tools />} />
        <Route path="skills" element={<Skills />} />
        <Route path="services" element={<Services />} />
        <Route path="testimonials" element={<Testimonials />} />
        <Route path="profile" element={<Profile />} />
        <Route path="messages" element={<Messages />} />
        <Route path="media" element={<Media />} />
        <Route path="settings" element={<Settings />} />
        <Route path="account" element={<Account />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}

// The dashboard lives at /admin, completely separate from the public site's chrome.
export default function AdminApp() {
  if (!isSupabaseConfigured) {
    return (
      <div className="adm">
        <SetupNeeded />
      </div>
    );
  }
  return (
    <div className="adm">
      <AuthProvider>
        <ToastProvider>
          <ConfirmProvider>
            <Suspense fallback={<AdminSpinner />}>
              <AdminRoutes />
            </Suspense>
          </ConfirmProvider>
        </ToastProvider>
      </AuthProvider>
    </div>
  );
}
