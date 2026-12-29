import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { AppLayout } from '@/components/layout/AppLayout'
import { LoginPage } from '@/pages/LoginPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { PlaceholderPage } from '@/pages/PlaceholderPage'
import { Phase1Page } from '@/pages/Phase1Page'
import { Phase2Page } from '@/pages/Phase2Page'
import { PhaseOneTestPage } from '@/pages/tes/PhaseOneTestPage'
import { DocumentsPage } from '@/pages/DocumentsPage'
import { AccountsPage, ActivityLogPage, ApplicantsPage, BatchesPage, NotificationsPage, ProfilePage, SettingsPage } from '@/pages/MorePages'
import { CekStatusPage } from '@/pages/CekStatusPage'
import { MembersPage } from '@/pages/MembersPage'
import { HasilSeleksiPage } from '@/pages/HasilSeleksiPage'
import { PengumumanPage } from '@/pages/PengumumanPage'
import { PengumumanAdminPage } from '@/pages/PengumumanAdminPage'
import { navItems } from '@/config/navigation'

// Modul yang sudah dibangun. Sisanya masih memakai halaman placeholder.
const IMPLEMENTED = ['/dashboard', '/phase-1', '/phase-2', '/hasil-seleksi', '/anggota', '/dokumen', '/pendaftaran', '/seleksi-administrasi', '/gelombang', '/notifikasi', '/activity-log', '/pengaturan', '/profile', '/manajemen-akun', '/pengumuman-admin']

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/cek-status" element={<CekStatusPage />} />
      <Route path="/pengumuman" element={<PengumumanPage />} />
      <Route path="/tes/phase-1" element={<PhaseOneTestPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/phase-1" element={<Phase1Page />} />
        <Route path="/phase-2" element={<Phase2Page />} />
        <Route path="/pendaftaran" element={<ApplicantsPage key="all" />} />
        <Route path="/seleksi-administrasi" element={<ApplicantsPage key="adm" admin />} />
        <Route path="/gelombang" element={<BatchesPage />} />
        <Route path="/notifikasi" element={<NotificationsPage />} />
        <Route path="/activity-log" element={<ActivityLogPage />} />
        <Route path="/pengaturan" element={<SettingsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/manajemen-akun" element={<AccountsPage />} />
        <Route path="/dokumen" element={<DocumentsPage />} />
        <Route path="/anggota" element={<MembersPage />} />
        <Route path="/hasil-seleksi" element={<HasilSeleksiPage />} />
        <Route path="/pengumuman-admin" element={<PengumumanAdminPage />} />
        {navItems
          .filter((item) => !IMPLEMENTED.includes(item.path))
          .map((item) => (
            <Route key={item.path} path={item.path} element={<PlaceholderPage />} />
          ))}
      </Route>

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
