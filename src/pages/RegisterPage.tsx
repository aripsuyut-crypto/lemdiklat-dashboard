import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CalendarDays, ListChecks, MessageCircle, ShieldCheck } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { BRAND } from '@/config/brand'
import { RegistrationForm } from '@/components/register/RegistrationForm'
import { RegistrationSuccess } from '@/components/register/RegistrationSuccess'
import { Skeleton } from '@/components/ui/Loader'
import type { RegistrationFormValues } from '@/lib/validation/registration'
import {
  fetchOpenBatches,
  fetchPublicSettings,
  type OpenBatch,
  type PublicSettings,
  type RegistrationResult,
} from '@/services/registration'

const DEFAULT_REQUIREMENTS = [
  'Memiliki akun Roblox aktif dan dapat diakses.',
  'Mengisi seluruh data dengan jujur dan benar.',
  'Mengikuti seluruh tahapan seleksi sesuai jadwal yang ditetapkan.',
  'Hanya mendaftar satu kali dalam satu gelombang rekrutmen.',
]

const STAGES = [
  { title: 'Pendaftaran', desc: 'Mengisi formulir dan menerima nomor registrasi.' },
  { title: 'PHASE 1: Tes Tertulis', desc: 'Menjawab 25 pertanyaan esai.' },
  { title: 'PHASE 2: Wawancara', desc: 'Wawancara dengan 15 pertanyaan.' },
  { title: 'Keputusan Akhir', desc: 'Panitia menetapkan hasil seleksi.' },
  { title: 'Pengumuman', desc: 'Hasil diumumkan melalui sistem.' },
]

interface SuccessState {
  result: RegistrationResult
  batchName: string
  namaRoblox: string
}

export function RegisterPage() {
  const [batches, setBatches] = useState<OpenBatch[] | null>(null)
  const [settings, setSettings] = useState<PublicSettings | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [success, setSuccess] = useState<SuccessState | null>(null)
  const [formKey, setFormKey] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([fetchOpenBatches(), fetchPublicSettings()])
      .then(([openBatches, publicSettings]) => {
        if (!active) return
        setBatches(openBatches)
        setSettings(publicSettings)
      })
      .catch((err: unknown) => {
        if (!active) return
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat data pendaftaran.')
      })
    return () => {
      active = false
    }
  }, [])

  const organizationName = settings?.organization_name || BRAND.name
  const tagline = settings?.tagline || BRAND.tagline
  const hasOpenBatch = (batches?.length ?? 0) > 0

  function handleSuccess(result: RegistrationResult, batch: OpenBatch, values: RegistrationFormValues) {
    setSuccess({ result, batchName: batch.name, namaRoblox: values.namaRoblox })
  }

  function handleReset() {
    setSuccess(null)
    setFormKey((k) => k + 1)
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-neutral-200 bg-white/90 px-6 py-3 backdrop-blur md:px-12">
        <Logo className="h-12 max-w-[160px]" />
        <div className="flex gap-2">
          <Link to="/cek-status" className="btn-outline py-2 text-xs sm:text-sm">
            Cek Status
          </Link>
          <Link to="/login" className="btn-outline py-2 text-xs sm:text-sm">
            Masuk Panitia
          </Link>
        </div>
      </header>

      <section className="relative overflow-hidden bg-hitam px-6 py-20 text-white md:px-12">
        <div className="absolute inset-0 bg-gradient-to-br from-merah/40 via-transparent to-transparent" />
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative mx-auto max-w-3xl text-center"
        >
          <p className="text-xs font-semibold tracking-[0.3em] text-emas">{organizationName}</p>
          <h1 className="mt-4 font-display text-4xl font-extrabold md:text-5xl">
            Pendaftaran Calon Anggota
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm tracking-[0.18em] text-neutral-300">{tagline}</p>
          <div className="mx-auto mt-8 h-px w-24 bg-emas" />
          <a href="#daftar" className="btn-primary mt-8 px-8 py-3">
            DAFTAR SEKARANG
          </a>
        </motion.div>
      </section>

      <main className="mx-auto grid max-w-6xl gap-10 px-6 py-14 lg:grid-cols-5 md:px-12">
        <div className="space-y-6 lg:col-span-2">
          <InfoCard icon={CalendarDays} title="Pembukaan Rekrutmen">
            {batches === null && !loadError && <Skeleton className="h-16 w-full" />}
            {loadError && <p className="text-sm text-merah">{loadError}</p>}
            {batches && !hasOpenBatch && (
              <p className="text-sm text-neutral-600">
                Saat ini belum ada gelombang rekrutmen yang dibuka. Pantau informasi dari panitia.
              </p>
            )}
            {batches?.map((batch) => (
              <div key={batch.id} className="border-t border-neutral-200 pt-4 first:border-0 first:pt-0">
                <p className="font-display font-bold text-hitam">{batch.name}</p>
                {batch.description && (
                  <p className="mt-1 text-sm text-neutral-600">{batch.description}</p>
                )}
                {(batch.opens_at || batch.closes_at) && (
                  <p className="mt-2 text-xs text-emas">
                    {batch.opens_at && `Dibuka: ${formatDate(batch.opens_at)}`}
                    {batch.opens_at && batch.closes_at && ' · '}
                    {batch.closes_at && `Ditutup: ${formatDate(batch.closes_at)}`}
                  </p>
                )}
              </div>
            ))}
          </InfoCard>

          <InfoCard icon={ListChecks} title="Persyaratan Pendaftaran">
            <ul className="space-y-2.5">
              {DEFAULT_REQUIREMENTS.map((item) => (
                <li key={item} className="flex gap-3 text-sm text-neutral-700">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-merah" />
                  {item}
                </li>
              ))}
            </ul>
            {settings?.registration_info && (
              <p className="mt-4 whitespace-pre-line border-t border-neutral-200 pt-4 text-sm text-neutral-600">
                {settings.registration_info}
              </p>
            )}
          </InfoCard>

          <InfoCard icon={ShieldCheck} title="Tahapan Seleksi">
            <ol className="space-y-4">
              {STAGES.map((stage, index) => (
                <li key={stage.title} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-hitam font-display text-sm font-bold text-emas">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-hitam">{stage.title}</p>
                    <p className="text-xs text-neutral-500">{stage.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </InfoCard>

          <InfoCard icon={MessageCircle} title="Informasi Kontak">
            <p className="text-sm text-neutral-700">
              {settings?.discord_contact || 'Informasi kontak akan diumumkan oleh panitia.'}
            </p>
          </InfoCard>
        </div>

        <div id="daftar" className="scroll-mt-24 lg:col-span-3">
          {success ? (
            <RegistrationSuccess
              registrationNumber={success.result.registration_number}
              accessCode={success.result.access_code}
              batchName={success.batchName}
              namaRoblox={success.namaRoblox}
              onReset={handleReset}
            />
          ) : (
            <div className="card p-6 sm:p-8">
              <h2 className="font-display text-2xl font-bold">Formulir Pendaftaran</h2>
              <p className="mt-2 text-sm text-neutral-500">
                Isi seluruh kolom dengan benar. Identitas ini hanya diminta satu kali dan digunakan kembali pada PHASE 2.
              </p>
              <div className="mt-4 h-px w-16 bg-emas" />

              <div className="mt-6">
                {batches === null && !loadError && (
                  <div className="space-y-4">
                    <Skeleton className="h-11 w-full" />
                    <Skeleton className="h-11 w-full" />
                    <Skeleton className="h-11 w-full" />
                  </div>
                )}
                {loadError && <p className="text-sm text-merah">{loadError}</p>}
                {batches && !hasOpenBatch && (
                  <p className="rounded-lg bg-neutral-100 p-4 text-sm text-neutral-600">
                    Formulir belum tersedia karena tidak ada gelombang yang dibuka.
                  </p>
                )}
                {batches && hasOpenBatch && (
                  <RegistrationForm key={formKey} batches={batches} onSuccess={handleSuccess} />
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="border-t border-neutral-200 bg-hitam px-6 py-6 text-center text-xs tracking-[0.2em] text-neutral-400">
        {BRAND.systemName}
      </footer>
    </div>
  )
}

function InfoCard({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof CalendarDays
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="card p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-merah/10 text-merah">
          <Icon size={18} />
        </span>
        <h3 className="font-display text-base font-bold">{title}</h3>
      </div>
      {children}
    </div>
  )
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })
}
