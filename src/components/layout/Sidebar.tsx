import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronsLeft, ChevronsRight, LogOut } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { navSections } from '@/config/navigation'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    const count = async () => {
      const { data } = await supabase.auth.getUser()
      if (!data.user) return
      const r = await supabase.from('notifications').select('id', { count: 'exact', head: true }).not('dibaca_oleh', 'cs', `{${data.user.id}}`)
      setUnread(r.count ?? 0)
    }
    count()
    const timer = setInterval(count, 30000)
    return () => clearInterval(timer)
  }, [pathname])

  async function handleLogout() {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <motion.aside
      animate={{ width: collapsed ? 80 : 272 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
      className="sticky top-0 flex h-screen shrink-0 flex-col border-r border-emas/30 bg-hitam text-white"
    >
      <div className="flex items-center justify-center border-b border-emas/20 px-4 py-5">
        {collapsed ? (
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-merah font-display text-lg font-extrabold text-emas">
            L
          </div>
        ) : (
          <Logo className="h-14 w-full max-w-[200px]" />
        )}
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {navSections.map((section) => (
          <div key={section.title}>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-[0.2em] text-emas/80">
                {section.title}
              </p>
            )}
            <ul className="space-y-1">
              {section.items.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition duration-200',
                        collapsed && 'justify-center px-0',
                        isActive
                          ? 'bg-merah text-white shadow-md'
                          : 'text-neutral-300 hover:bg-white/5 hover:text-emas',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-emas" />
                        )}
                        <item.icon
                          size={18}
                          className={cn(
                            'shrink-0 transition duration-200',
                            isActive ? 'text-emas' : 'group-hover:scale-110',
                          )}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                        {item.path === '/notifikasi' && unread > 0 && (
                          <span className="ml-auto rounded-full bg-emas px-1.5 text-[11px] font-bold text-hitam">{unread}</span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t border-emas/20 p-3">
        <button
          type="button"
          onClick={handleLogout}
          title={collapsed ? 'Logout' : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-neutral-300 transition duration-200 hover:bg-merah/20 hover:text-white',
            collapsed && 'justify-center px-0',
          )}
        >
          <LogOut size={18} className="shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-emas transition duration-200 hover:bg-white/5',
            collapsed && 'justify-center px-0',
          )}
          aria-label={collapsed ? 'Buka sidebar' : 'Ciutkan sidebar'}
        >
          {collapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
          {!collapsed && <span>Ciutkan</span>}
        </button>
      </div>
    </motion.aside>
  )
}
