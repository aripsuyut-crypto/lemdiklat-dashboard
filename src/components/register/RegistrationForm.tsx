import { useRef, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Resolver } from 'react-hook-form'
import { AlertCircle, Loader2, Send } from 'lucide-react'
import {
  registrationSchema,
  type RegistrationFormInput,
  type RegistrationFormValues,
} from '@/lib/validation/registration'
import { registerApplicant, type OpenBatch, type RegistrationResult } from '@/services/registration'
import { cn } from '@/lib/utils'

interface RegistrationFormProps {
  batches: OpenBatch[]
  onSuccess: (result: RegistrationResult, batch: OpenBatch, values: RegistrationFormValues) => void
}

export function RegistrationForm({ batches, onSuccess }: RegistrationFormProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  // Guard tambahan agar klik ganda tidak mengirim dua permintaan
  const submittingRef = useRef(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegistrationFormInput, unknown, RegistrationFormValues>({
    resolver: zodResolver(registrationSchema) as unknown as Resolver<RegistrationFormInput, unknown, RegistrationFormValues>,
    defaultValues: {
      batchId: batches.length === 1 ? batches[0].id : '',
      namaRoblox: '',
      pangkat: '',
      umur: '',
      divisi: '',
    },
  })

  const onSubmit = async (values: RegistrationFormValues) => {
    if (submittingRef.current) return
    submittingRef.current = true
    setServerError(null)

    try {
      const batch = batches.find((b) => b.id === values.batchId)
      if (!batch) throw new Error('Gelombang rekrutmen tidak ditemukan. Muat ulang halaman.')

      const result = await registerApplicant({
        batchId: values.batchId,
        namaRoblox: values.namaRoblox,
        pangkat: values.pangkat,
        umur: values.umur,
        divisi: values.divisi,
      })
      onSuccess(result, batch, values)
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Terjadi kesalahan. Silakan coba lagi.')
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <Field label="Gelombang Rekrutmen" htmlFor="batchId" error={errors.batchId?.message}>
        <select
          id="batchId"
          disabled={isSubmitting}
          className={inputClass(!!errors.batchId)}
          {...register('batchId')}
        >
          <option value="">Pilih gelombang</option>
          {batches.map((batch) => (
            <option key={batch.id} value={batch.id}>
              {batch.name}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Nama Roblox" htmlFor="namaRoblox" error={errors.namaRoblox?.message}>
        <input
          id="namaRoblox"
          type="text"
          autoComplete="off"
          disabled={isSubmitting}
          placeholder="Contoh: Budi_Santoso"
          className={inputClass(!!errors.namaRoblox)}
          {...register('namaRoblox')}
        />
      </Field>

      <Field label="Pangkat" htmlFor="pangkat" error={errors.pangkat?.message}>
        <input
          id="pangkat"
          type="text"
          autoComplete="off"
          disabled={isSubmitting}
          placeholder="Contoh: Bripda"
          className={inputClass(!!errors.pangkat)}
          {...register('pangkat')}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Umur" htmlFor="umur" error={errors.umur?.message}>
          <input
            id="umur"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            disabled={isSubmitting}
            placeholder="Contoh: 20"
            className={inputClass(!!errors.umur)}
            {...register('umur')}
          />
        </Field>

        <Field label="Divisi / Satuan Kerja" htmlFor="divisi" error={errors.divisi?.message}>
          <input
            id="divisi"
            type="text"
            autoComplete="off"
            disabled={isSubmitting}
            placeholder="Contoh: Satuan Patroli"
            className={inputClass(!!errors.divisi)}
            {...register('divisi')}
          />
        </Field>
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-merah/30 bg-merah/5 p-3 text-sm text-merah"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
        {isSubmitting ? (
          <>
            <Loader2 size={18} className="animate-spin" /> Mengirim...
          </>
        ) : (
          <>
            <Send size={18} /> Kirim Pendaftaran
          </>
        )}
      </button>

      <p className="text-center text-xs text-neutral-500">
        Setelah dikirim, nomor registrasi dan kode akses akan ditampilkan. Simpan keduanya.
      </p>
    </form>
  )
}

function inputClass(hasError: boolean) {
  return cn(
    'input-base disabled:opacity-60',
    hasError && 'border-merah focus:border-merah focus:ring-merah/20',
  )
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error && <p className="mt-1.5 text-xs text-merah">{error}</p>}
    </div>
  )
}
