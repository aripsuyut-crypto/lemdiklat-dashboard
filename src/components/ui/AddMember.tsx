import { useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import type { BatchOption } from '@/services/applicants'

const EMPTY = { batch: '', nama: '', pangkat: '', umur: '', divisi: '', peran: 'ANGGOTA' }
const field = 'rounded-lg border border-neutral-300 px-3 py-2 text-sm'

export function AddMember({ batches, onAdded }: { batches: BatchOption[]; onAdded: () => void }) {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc('tambah_anggota', {
      p_batch_id: v.batch, p_nama: v.nama, p_pangkat: v.pangkat, p_umur: Number(v.umur), p_divisi: v.divisi, p_peran: v.peran,
    })
    setBusy(false)
    if (error) return setError(error.code === '23505' ? 'Nama Roblox ini sudah terdaftar di gelombang tersebut.' : error.message)
    setV(EMPTY)
    setOpen(false)
    onAdded()
  }

  if (!open) return <button type="button" className="btn-primary" onClick={() => setOpen(true)}>+ Tambah Anggota</button>

  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-2 rounded-xl border-t-4 border-emas bg-neutral-50 p-4 sm:grid-cols-2">
      <input required minLength={3} maxLength={40} className={field} placeholder="Nama Roblox" value={v.nama} onChange={set('nama')} />
      <input required minLength={2} maxLength={60} className={field} placeholder="Pangkat" value={v.pangkat} onChange={set('pangkat')} />
      <input required type="number" min={10} max={99} className={field} placeholder="Umur" value={v.umur} onChange={set('umur')} />
      <input required minLength={2} maxLength={80} className={field} placeholder="Divisi / Satuan Kerja" value={v.divisi} onChange={set('divisi')} />
      <select required className={field} value={v.batch} onChange={set('batch')}>
        <option value="">Pilih gelombang</option>
        {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
      <select className={field} value={v.peran} onChange={set('peran')}>
        <option>ANGGOTA</option>
        <option>INSTRUKTUR</option>
      </select>
      {error && <p className="text-sm text-merah sm:col-span-2">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Menyimpan...' : 'Simpan'}</button>
      <button type="button" className="btn-outline" onClick={() => setOpen(false)}>Batal</button>
    </form>
  )
}
