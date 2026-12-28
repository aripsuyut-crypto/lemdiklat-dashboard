import { useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Settings } from 'lucide-react'
import { navItems } from '@/config/navigation'

// Halaman sementara untuk modul yang akan dibangun pada tahap berikutnya.
export function PlaceholderPage() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const item = navItems.find((i) => i.path === pathname)
  const Icon = item?.icon ?? Settings

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="card mx-auto flex max-w-2xl flex-col items-center px-8 py-16 text-center"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-hitam text-emas">
        <Icon size={28} />
      </div>
      <h2 className="mt-6 font-display text-2xl font-bold">{item?.label ?? 'Modul'}</h2>
      <p className="mt-3 max-w-md text-sm text-neutral-500">
        Modul ini akan dibangun sesuai urutan pengerjaan dan terhubung langsung dengan database.
      </p>
      <div className="mt-8 h-px w-16 bg-emas" />
      <button onClick={() => navigate('/dashboard')} className="btn-outline mt-8">
        Kembali ke Dashboard
      </button>
    </motion.div>
  )
}
