import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

interface Batch { id: string; name: string; phase1_mulai: string | null; phase1_selesai: string | null }
interface Waiting { id: string; nama_roblox: string; registration_number: string }

const toLocal = (v: string | null) => (v ? new Date(new Date(v).getTime() - new Date(v).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')
const toIso = (v: string) => (v ? new Date(v).toISOString() : null)
const field = 'rounded-lg border border-neutral-300 px-2 py-1'

export function JadwalPhase1() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [waiting, setWaiting] = useState<Waiting[]>([])
  const [info, setInfo] = useState('')

  const load = useCallback(async () => {
    const [b, a] = await Promise.all([
      supabase.from('recruitment_batches').select('id, name, phase1_mulai, phase1_selesai').is('archived_at', null),
      supabase.from('applicants').select('id, nama_roblox, registration_number').eq('admin_disetujui', false).eq('status', 'MENUNGGU ADMINISTRASI'),
    ])
    if (b.error || a.error) return setInfo((b.error ?? a.error)!.message)
    setBatches(b.data)
    setWaiting(a.data)
  }, [])
  useEffect(() => { load() }, [load])

  const save = async (b: Batch) => {
    const { error } = await supabase.from('recruitment_batches').update({ phase1_mulai: b.phase1_mulai, phase1_selesai: b.phase1_selesai }).eq('id', b.id)
    setInfo(error ? error.message : 'Jadwal tersimpan.')
  }
  const approve = async (ids: string[]) => {
    const { error } = await supabase.from('applicants').update({ admin_disetujui: true }).in('id', ids)
    setInfo(error ? error.message : `${ids.length} peserta disetujui.`)
    await load()
  }
  const change = (id: string, key: 'phase1_mulai' | 'phase1_selesai', value: string) =>
    setBatches((list) => list.map((b) => (b.id === id ? { ...b, [key]: toIso(value) } : b)))

  return (
    <section className="space-y-3 rounded-xl border-t-4 border-emas bg-neutral-50 p-4 text-sm">
      <h2 className="font-display font-bold">Jadwal Tes PHASE 1</h2>
      {batches.map((b) => (
        <div key={b.id} className="flex flex-wrap items-center gap-2">
          <b>{b.name}</b>
          <label>Dibuka <input type="datetime-local" className={field} value={toLocal(b.phase1_mulai)} onChange={(e) => change(b.id, 'phase1_mulai', e.target.value)} /></label>
          <label>Ditutup <input type="datetime-local" className={field} value={toLocal(b.phase1_selesai)} onChange={(e) => change(b.id, 'phase1_selesai', e.target.value)} /></label>
          <button type="button" className="btn-outline" onClick={() => save(b)}>Simpan jadwal</button>
        </div>
      ))}
      <h2 className="font-display font-bold">Menunggu Persetujuan ({waiting.length})</h2>
      {waiting.length > 1 && <button type="button" className="btn-primary" onClick={() => approve(waiting.map((w) => w.id))}>Setujui semua</button>}
      {waiting.map((w) => (
        <p key={w.id}>{w.nama_roblox} · {w.registration_number}
          <button type="button" className="ml-3 font-semibold text-emerald-700 underline" onClick={() => approve([w.id])}>Setujui</button>
        </p>
      ))}
      {info && <p className="font-semibold">{info}</p>}
    </section>
  )
}
