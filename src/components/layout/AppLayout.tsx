import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Sidebar } from './Sidebar'
import { navItems } from '@/config/navigation'
import { useAuth } from '@/context/AuthContext'

export function AppLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  // Di layar kecil, sidebar dimulai dalam kondisi ciut agar konten tetap lapang.
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  )
  const current = navItems.find((item) => item.path === pathname)

  return (
    <div className="flex min-h-screen bg-neutral-50">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-neutral-200 bg-white/90 px-4 py-4 backdrop-blur md:px-8">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-merah">
              LEMDIKLAT POLRI
            </p>
            <h1 className="truncate font-display text-xl font-bold text-hitam">
              {current?.label ?? 'Panitia'}
            </h1>
          </div>
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-hitam">{user?.email}</p>
            <span className="mt-0.5 inline-block rounded bg-hitam px-2 py-0.5 text-[10px] font-bold tracking-widest text-emas">
              PANITIA LEMDIKLAT
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  )
}
