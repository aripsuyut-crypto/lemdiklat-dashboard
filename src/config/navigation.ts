import {
  Activity,
  Bell,
  CalendarRange,
  ClipboardCheck,
  Database,
  Megaphone,
  FileSignature,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Settings,
  ShieldCheck,
  Trophy,
  UserCircle,
  Users,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
}

export interface NavSection {
  title: string
  items: NavItem[]
}

export const navSections: NavSection[] = [
  {
    title: 'MAIN',
    items: [
      { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { path: '/pendaftaran', label: 'Data Pendaftar', icon: Users },
      { path: '/seleksi-administrasi', label: 'Seleksi Administrasi', icon: ClipboardCheck },
      { path: '/phase-1', label: 'PHASE 1', icon: FileText },
      { path: '/phase-2', label: 'PHASE 2', icon: MessageSquare },
      { path: '/hasil-seleksi', label: 'Hasil Seleksi', icon: Trophy },
    ],
  },
  {
    title: 'MANAGEMENT',
    items: [
      { path: '/anggota', label: 'Database Anggota', icon: Database },
      { path: '/gelombang', label: 'Gelombang Rekrutmen', icon: CalendarRange },
      { path: '/dokumen', label: 'Dokumen & SK', icon: FileSignature },
      { path: '/pengumuman-admin', label: 'Pengumuman', icon: Megaphone },
      { path: '/manajemen-akun', label: 'Manajemen Akun', icon: ShieldCheck },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      { path: '/notifikasi', label: 'Notifikasi', icon: Bell },
      { path: '/activity-log', label: 'Activity Log', icon: Activity },
      { path: '/pengaturan', label: 'Pengaturan', icon: Settings },
      { path: '/profile', label: 'Profil', icon: UserCircle },
    ],
  },
]

export const navItems = navSections.flatMap((section) => section.items)
