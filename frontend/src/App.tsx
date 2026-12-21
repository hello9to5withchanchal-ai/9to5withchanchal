import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PublicHomePage } from './pages/PublicHomePage';

const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminResetPasswordPage = lazy(() =>
  import('./pages/AdminResetPasswordPage').then((m) => ({ default: m.AdminResetPasswordPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const MeetRoomPage = lazy(() =>
  import('./pages/MeetRoomPage').then((m) => ({ default: m.MeetRoomPage }))
);
const UserLoginPage = lazy(() =>
  import('./pages/UserLoginPage').then((m) => ({ default: m.UserLoginPage }))
);
const UserAccountPage = lazy(() =>
  import('./pages/UserAccountPage').then((m) => ({ default: m.UserAccountPage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--ivory)] text-sm font-medium text-[var(--muted)]">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--navy)]" />
      <span>Loading page...</span>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<PublicHomePage />} />
          <Route path="/login" element={<UserLoginPage />} />
          <Route path="/account" element={<UserAccountPage />} />
          <Route path="/meet/:roomCode" element={<MeetRoomPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/reset-password" element={<AdminResetPasswordPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
