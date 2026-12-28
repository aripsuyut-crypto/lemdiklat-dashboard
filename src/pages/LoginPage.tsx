import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { AlertCircle, Eye, EyeOff, LogIn, Mail, Lock } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { BRAND } from '@/config/brand'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email wajib diisi')
    .email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
})

type LoginValues = z.infer<typeof loginSchema>

export function LoginPage() {
  const { session, loading, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard'

  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  if (!loading && session) return <Navigate to={from} replace />

  const onSubmit = async (values: LoginValues) => {
    setServerError(null)
    const error = await signIn(values.email, values.password)
    if (error) {
      setServerError(
        error === 'Invalid login credentials' ? 'Email atau password salah.' : error,
      )
      return
    }
    navigate(from, { replace: true })
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-hitam p-12 text-white lg:flex">
        <div className="absolute inset-0 bg-gradient-to-br from-merah/40 via-transparent to-transparent" />
        <div className="relative">
          <Logo className="h-20 max-w-[260px]" />
        </div>
        <div className="relative space-y-6">
          <div className="h-px w-24 bg-emas" />
          <h1 className="font-display text-4xl font-extrabold leading-tight">
            LEMDIKLAT POLRI
            <br />
            <span className="text-emas">MANAGEMENT SYSTEM</span>
          </h1>
          <p className="max-w-md text-sm tracking-[0.2em] text-neutral-300">{BRAND.tagline}</p>
        </div>
        <p className="relative text-xs text-neutral-500">
          Akses terbatas untuk PANITIA LEMDIKLAT.
        </p>
      </aside>

      <main className="flex items-center justify-center p-6 sm:p-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >
          <div className="mb-8 lg:hidden">
            <Logo className="h-16 max-w-[200px]" />
          </div>

          <h2 className="font-display text-3xl font-bold">Masuk</h2>
          <p className="mt-2 text-sm text-neutral-500">
            Gunakan akun PANITIA LEMDIKLAT yang telah diaktifkan.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className={cn('input-base pl-10', errors.email && 'border-merah focus:border-merah focus:ring-merah/20')}
                  {...register('email')}
                />
              </div>
              {errors.email && <p className="mt-1.5 text-xs text-merah">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={cn('input-base pl-10 pr-11', errors.password && 'border-merah focus:border-merah focus:ring-merah/20')}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 transition hover:text-merah"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <p className="mt-1.5 text-xs text-merah">{errors.password.message}</p>}
            </div>

            {serverError && (
              <div className="flex items-start gap-2 rounded-lg border border-merah/30 bg-merah/5 p-3 text-sm text-merah">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
              {isSubmitting ? (
                'Memproses...'
              ) : (
                <>
                  <LogIn size={18} /> Masuk
                </>
              )}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-neutral-500">
            Akun panitia dibuat dan diaktifkan oleh pengelola sistem.
          </p>

          <div className="mt-8 border-t border-neutral-200 pt-6 text-center">
            <p className="text-sm text-neutral-600">Calon anggota?</p>
            <Link to="/register" className="btn-outline mt-3 w-full">
              Daftar sebagai Calon Anggota
            </Link>
          </div>
        </motion.div>
      </main>
    </div>
  )
}
