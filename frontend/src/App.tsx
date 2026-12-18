import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PublicHomePage } from './pages/PublicHomePage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminResetPasswordPage } from './pages/AdminResetPasswordPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { MeetRoomPage } from './pages/MeetRoomPage';
import { UserLoginPage } from './pages/UserLoginPage';
import { UserAccountPage } from './pages/UserAccountPage';

export function App() {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  );
}

export default App;
