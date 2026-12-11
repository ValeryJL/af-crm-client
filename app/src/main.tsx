import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import { AuthProvider } from './context/AuthContext.tsx'
import { MainLayout } from './layouts/MainLayout.tsx'
import { Dashboard } from './pages/Dashboard.tsx'
import { Clients } from './pages/Clients.tsx'
import { ClientDetail } from './pages/ClientDetail.tsx'
import { Services } from './pages/Services.tsx'
import { ServiceDetail } from './pages/ServiceDetail.tsx'
import { Equipments } from './pages/Equipments.tsx'
import { EquipmentDetail } from './pages/EquipmentDetail.tsx'
import { EquipmentProfiles } from './pages/EquipmentProfiles.tsx'
import { WorkOrders } from './pages/WorkOrders.tsx'
import { WeeklyPlanner } from './pages/WeeklyPlanner.tsx'
import { WorkOrderReport } from './pages/WorkOrderReport.tsx'
import { Login } from './pages/Login.tsx'
import { Setup } from './pages/Setup.tsx'
import { Technicians as Users } from './pages/Technicians.tsx'
import { Settings } from './pages/Settings.tsx'
import { RegisterInvited } from './pages/RegisterInvitedPage.tsx'
import { ServiceUnavailable } from './pages/ServiceUnavailable.tsx'
import { useAuth } from './context/AuthContext.tsx'
import apiClient from './api/client'
import type { ReactNode } from 'react'

const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { token, user, logout } = useAuth();
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  const role = user?.role;
  const isAdminRole = role === 'ADMIN' || role === 'SUPER_ADMIN';
  if (!isAdminRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#141517] p-6 font-sans">
        <div className="max-w-md w-full bg-[#1e2022] border border-[#333639] p-8 shadow-2xl space-y-4 text-center">
          <div className="inline-block px-2.5 py-1 bg-amber-500/15 border border-amber-500/30 text-amber-400 font-mono text-xs font-bold uppercase">
            Acceso Restringido · Solo Administradores
          </div>
          <h1 className="text-xl font-heading font-black text-white uppercase tracking-tight">
            Panel Administrativo AF-CRM
          </h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            Tu cuenta tiene rol <strong className="text-amber-400">{role || 'TECH'}</strong>. Este panel web es de uso exclusivo para administradores. Los técnicos operarán desde la aplicación móvil / PWA dedicada.
          </p>
          <button
            onClick={() => {
              logout();
              window.location.href = '/login';
            }}
            className="w-full py-2.5 px-4 bg-amber-600 hover:bg-amber-500 text-white font-heading font-bold text-xs uppercase tracking-wider transition-colors"
          >
            Cerrar Sesión
          </button>
        </div>
      </div>
    );
  }
  return <>{children}</>;
};

const SetupCheck = ({ children }: { children: ReactNode }) => {
  const [setupRequired, setSetupRequired] = useState<boolean | null>(null);
  const [isApiDown, setIsApiDown] = useState<boolean>(false);

  useEffect(() => {
    const checkSetup = async () => {
      try {
        const response = await apiClient.get('/auth/setup-status');
        setIsApiDown(false);
        if (response.data.setupRequired) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setSetupRequired(true);
        } else {
          setSetupRequired(false);
        }
      } catch (error: any) {
        console.error('Failed to check setup status:', error);
        const status = error.response?.status;

        if (!status || (status >= 502 && status <= 504)) {
          setIsApiDown(true);
          setSetupRequired(false);
        } else if (status === 401 || status === 404) {
          setSetupRequired(true);
        } else {
          setSetupRequired(false);
        }
      }
    };
    checkSetup();
  }, []);

  if (setupRequired === null && !isApiDown) return null;

  const currentPath = window.location.pathname;

  if (isApiDown && currentPath !== '/unavailable') {
    return <Navigate to="/unavailable" replace />;
  }

  if (!isApiDown && currentPath === '/unavailable') {
    return <Navigate to="/" replace />;
  }

  if (setupRequired && currentPath !== '/setup') {
    return <Navigate to="/setup" replace />;
  }

  if (!setupRequired && !isApiDown && currentPath === '/setup') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <SetupCheck>
          <Routes>
            <Route path="/setup" element={<Setup />} />
            <Route path="/unavailable" element={<ServiceUnavailable />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<RegisterInvited />} />
            <Route path="/" element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
              <Route index element={<Dashboard />} />
              <Route path="clients" element={<Clients />} />
              <Route path="clients/:id" element={<ClientDetail />} />
              <Route path="services" element={<Services />} />
              <Route path="services/:id" element={<ServiceDetail />} />
              <Route path="equipments" element={<Equipments />} />
              <Route path="equipments/:id" element={<EquipmentDetail />} />
              <Route path="equipment-profiles" element={<EquipmentProfiles />} />
              <Route path="work-orders" element={<WorkOrders />} />
              <Route path="planner" element={<WeeklyPlanner />} />
              <Route path="work-orders/:id/report" element={<WorkOrderReport />} />
              <Route path="users" element={<Users />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </SetupCheck>
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
)
