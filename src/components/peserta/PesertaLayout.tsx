import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ClipboardList, Home, LogOut, Megaphone } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { BRAND } from '@/config/brand'
import { cn } from '@/lib/utils'

interface PesertaLayoutProps {
  children: ReactNode
  nama?: string
  registrasi?: string
  onLogout?: () => void
}

const MENU = [
  { to: '/cek-status', label: 'Beranda', icon: Home },
  { to: '/tes/phase-1', label: 'Tes PHASE 1', icon: ClipboardList },
  { to: '/pengumuman', label: 'Pengumuman', icon: Megaphone },
]

/** Kerangka halaman peserta: sidebar di desktop, bilah menu bawah di HP. */
export function PesertaLayout({ children, nama, registrasi, onLogout }: PesertaLayoutProps) {
  const { pathname } = useLocation()

  return (
    <div className="flex min-h-screen bg-neutral-100">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-emas/30 bg-hitam text-white md:flex">
        <div className="border-b border-emas/20 px-5 py-6">
          <Logo className="h-12 max-w-[170px]" />
        </div>

        {nama && (
          <div className="mx-4 mt-5 rounded-xl bg-white/5 p-4 ring-1 ring-white/10">
            <p className="text-[10px] font-semibold tracking-[0.2em] text-emas">PESERTA</p>
            <p className="mt-1 truncate font-display font-bold">{nama}</p>
            {registrasi && <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-400">{registrasi}</p>}
          </div>
        )}

        <nav className="flex-1 space-y-1 px-3 py-5">
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-[0.2em] text-emas/80">MENU</p>
          {MENU.map((item) => {
            const active = pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition duration-200',
                  active ? 'bg-merah text-white shadow-md' : 'text-neutral-300 hover:bg-white/5 hover:text-emas',
                )}
              >
                {active && <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-emas" />}
                <item.icon size={18} className={active ? 'text-emas' : ''} />
                {item.label}
              </Link>
            )
          })}
        </nav>

        {onLogout && (
          <div className="border-t border-emas/20 p-3">
            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-neutral-300 transition duration-200 hover:bg-merah/20 hover:text-white"
            >
              <LogOut size={18} /> Keluar
            </button>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Bilah atas HP */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
          <Logo className="h-9 max-w-[120px]" />
          <p className="text-[11px] font-semibold tracking-[0.2em] text-merah">PESERTA</p>
        </header>

        <main className="flex-1 px-4 pb-28 pt-6 md:px-10 md:pb-12 md:pt-10">
          <motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
            {children}
          </motion.div>
          <p className="mt-10 text-center text-[11px] tracking-[0.15em] text-neutral-400">{BRAND.systemName}</p>
        </main>

        {/* Bilah menu bawah HP */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid border-t border-neutral-200 bg-hitam/95 backdrop-blur md:hidden" style={{ gridTemplateColumns: `repeat(${MENU.length + (onLogout ? 1 : 0)}, minmax(0,1fr))` }}>
          {MENU.map((item) => {
            const active = pathname === item.to
            return (
              <Link key={item.to} to={item.to} className={cn('flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold', active ? 'text-emas' : 'text-neutral-400')}>
                <item.icon size={20} />
                {item.label}
              </Link>
            )
          })}
          {onLogout && (
            <button type="button" onClick={onLogout} className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold text-neutral-400">
              <LogOut size={20} />
              Keluar
            </button>
          )}
        </nav>
      </div>
    </div>
  )
}
