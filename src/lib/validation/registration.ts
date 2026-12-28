import { z } from 'zod'

export const registrationSchema = z.object({
  batchId: z.string().min(1, 'Pilih gelombang rekrutmen'),
  namaRoblox: z
    .string()
    .trim()
    .min(3, 'Nama Roblox minimal 3 karakter')
    .max(40, 'Nama Roblox maksimal 40 karakter'),
  pangkat: z
    .string()
    .trim()
    .min(2, 'Pangkat wajib diisi')
    .max(60, 'Pangkat maksimal 60 karakter'),
  umur: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Umur harus berupa angka')
    .refine((v) => Number(v) >= 10 && Number(v) <= 99, 'Umur harus antara 10 dan 99')
    .transform((v) => Number(v)),
  divisi: z
    .string()
    .trim()
    .min(2, 'Divisi / satuan kerja wajib diisi')
    .max(80, 'Divisi maksimal 80 karakter'),
})

/** Nilai mentah dari form (semua string) */
export type RegistrationFormInput = z.input<typeof registrationSchema>
/** Nilai setelah lolos validasi (umur sudah berupa angka) */
export type RegistrationFormValues = z.output<typeof registrationSchema>
