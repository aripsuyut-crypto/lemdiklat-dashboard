import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check, CheckCircle2, Copy, Info } from 'lucide-react'

interface RegistrationSuccessProps {
  registrationNumber: string
  accessCode: string
  batchName: string
  namaRoblox: string
  onReset: () => void
}

export function RegistrationSuccess({
  registrationNumber,
  accessCode,
  batchName,
  namaRoblox,
  onReset,
}: RegistrationSuccessProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35 }}
      className="card p-8"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emas/15 text-emas">
        <CheckCircle2 size={30} />
      </div>

      <p className="mt-5 text-xs font-semibold tracking-[0.25em] text-merah">PENDAFTARAN BERHASIL</p>
      <h2 className="mt-2 font-display text-2xl font-bold">Selamat, {namaRoblox}</h2>
      <p className="mt-2 text-sm text-neutral-600">
        Anda terdaftar pada <span className="font-semibold text-hitam">{batchName}</span>. Simpan nomor
        registrasi dan kode akses berikut.
      </p>

      <div className="mt-6 space-y-4">
        <CopyBox label="Nomor Registrasi" value={registrationNumber} />
        <CopyBox label="Kode Akses PHASE 1" value={accessCode} />
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-lg border border-emas/50 bg-emas/10 p-4 text-sm text-hitam">
        <Info size={18} className="mt-0.5 shrink-0 text-emas" />
        <p>
          Kode akses dibutuhkan untuk mengerjakan tes PHASE 1 dan tidak ditampilkan ulang. Jangan
          bagikan kode ini kepada orang lain.
        </p>
      </div>

      <Link
        to="/cek-status"
        onClick={() => {
          sessionStorage.setItem('peserta_reg', registrationNumber)
          sessionStorage.setItem('peserta_code', accessCode)
        }}
        className="btn-primary mt-8 w-full"
      >
        Masuk Dashboard Peserta
      </Link>

      <button type="button" onClick={onReset} className="btn-outline mt-3 w-full">
        Daftarkan peserta lain
      </button>
    </motion.div>
  )
}

function CopyBox({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">{label}</p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="break-all font-display text-lg font-bold tracking-wide text-hitam">{value}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold transition duration-200 hover:border-emas hover:text-merah"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? 'Tersalin' : 'Salin'}
        </button>
      </div>
    </div>
  )
}
