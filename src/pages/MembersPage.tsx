import { AddMember } from '@/components/ui/AddMember'
import { ChannelSelect } from '@/components/ui/ChannelSelect'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { fetchBatches, formatDateTime, type BatchOption } from '@/services/applicants'
import { Pagination } from '@/components/ui/Pagination'
import { errorMessage } from '@/lib/errors'

interface Member {
  id: string; member_code: string; registration_number: string; nama_roblox: string; pangkat: string
  umur: number; divisi: string; batch_id: string; tanggal_diterima: string; status_anggota: string; peran: string
}

export function MembersPage() {
  const [members, setMembers] = useState<Member[]>([])
  const [batches, setBatches] = useState<BatchOption[]>([])
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [version, setVersion] = useState(0)

  useEffect(() => {
    Promise.all([supabase.from('members').select('*').order('tanggal_diterima', { ascending: false }), fetchBatches()])
      .then(([m, b]) => {
        if (m.error) throw new Error(m.error.message)
        setMembers(m.data as Member[])
        setBatches(b)
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false))
  }, [version])

  const [info, setInfo] = useState('')
  const [sending, setSending] = useState(false)
  const [ask, setAsk] = useState<{ peran: string; label: string } | null>(null)
  const report = async (peran: string, label: string) => {
    setAsk(null)
    setSending(true)
    setError('')
    setInfo('')
    const { error } = await supabase.rpc('kirim_laporan_data', { p_peran: peran, p_judul: `Laporan Data ${label}`, p_batch_id: null })
    if (error) setError(error.message)
    else setInfo(`Laporan ${label} diproses. Cek channel Discord.`)
    setSending(false)
  }

  const setPeran = async (id: string, peran: string) => {
    const { error } = await supabase.from('members').update({ peran }).eq('id', id)
    if (error) return setError(error.message)
    setError('')
    setMembers((list) => list.map((m) => (m.id === id ? { ...m, peran } : m)))
  }

  const [removing, setRemoving] = useState<Member | null>(null)
  const remove = async (id: string) => {
    setRemoving(null)
    const { data, error } = await supabase.from('members').delete().eq('id', id).select('id')
    if (error) return setError(error.message)
    if (!data?.length) return setError('Anggota tidak terhapus: database menolak akses hapus.')
    setError('')
    setVersion((n) => n + 1)
    setPage(0)
  }

  const setStatus = async (id: string, status_anggota: string) => {
    const { error } = await supabase.from('members').update({ status_anggota }).eq('id', id)
    if (error) return setError(error.message)
    setError('')
    setMembers((list) => list.map((m) => (m.id === id ? { ...m, status_anggota } : m)))
  }

  const found = members.filter((m) => `${m.member_code} ${m.registration_number} ${m.nama_roblox} ${m.divisi}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Database Anggota</h1>
      {error && <p className="text-merah">{error}</p>}
      <AddMember batches={batches} onAdded={() => setVersion((n) => n + 1)} />
      <ChannelSelect />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={sending} onClick={() => setAsk({ peran: 'ANGGOTA', label: 'Anggota' })}>Kirim Laporan Anggota</button>
        <button type="button" className="btn-outline" disabled={sending} onClick={() => setAsk({ peran: 'INSTRUKTUR', label: 'Instruktur' })}>Kirim Laporan Instruktur</button>
      </div>
      {info && <p className="text-sm text-emerald-700">{info}</p>}
      <input className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" placeholder="Cari anggota" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
      <div className="overflow-x-auto rounded-xl border border-neutral-200">
        <table className="w-full whitespace-nowrap text-left text-sm">
          <thead className="bg-hitam text-emas">
            <tr>{['ID Anggota', 'No. Registrasi', 'Nama Roblox', 'Pangkat', 'Umur', 'Divisi', 'Gelombang', 'Diterima', 'Peran', 'Status', 'Aksi'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {found.slice(page * 15, (page + 1) * 15).map((m) => (
              <tr key={m.id} className="border-t border-neutral-100">
                {[m.member_code, m.registration_number, m.nama_roblox, m.pangkat, m.umur, m.divisi, batches.find((b) => b.id === m.batch_id)?.name ?? '-', formatDateTime(m.tanggal_diterima)].map((v, i) => <td key={i} className="px-4 py-3">{v}</td>)}
                <td className="px-4 py-3">
                  <select value={m.peran} onChange={(e) => setPeran(m.id, e.target.value)} className="rounded border border-neutral-300 p-1">
                    <option>ANGGOTA</option>
                    <option>INSTRUKTUR</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <select value={m.status_anggota} onChange={(e) => setStatus(m.id, e.target.value)} className="rounded border border-neutral-300 p-1">
                    {['AKTIF', 'NONAKTIF', 'CUTI'].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button type="button" className="font-semibold text-merah underline" onClick={() => setRemoving(m)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!found.length && <p className="p-6 text-center text-neutral-500">{loading ? 'Memuat...' : 'Belum ada anggota.'}</p>}
      </div>
      <Pagination page={page} pageCount={Math.ceil(found.length / 15)} onChange={setPage} />
      {ask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-hitam/60 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-labelledby="judul-dialog" className="w-full max-w-sm rounded-2xl border-t-4 border-emas bg-white p-6 text-center shadow-2xl">
            <h2 id="judul-dialog" className="font-display text-lg font-bold">Kirim ke Discord?</h2>
            <p className="mt-2 text-sm text-neutral-600">Laporan data {ask.label.toLowerCase()} akan dikirim ke channel Discord.</p>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <button type="button" autoFocus className="btn-outline" onClick={() => setAsk(null)}>Batal</button>
              <button type="button" className="btn-primary" onClick={() => report(ask.peran, ask.label)}>Ya, Kirim</button>
            </div>
          </div>
        </div>
      )}
      {removing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-hitam/60 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl border-t-4 border-merah bg-white p-6 text-center shadow-2xl">
            <h2 className="font-display text-lg font-bold">Hapus Anggota?</h2>
            <p className="mt-2 text-sm text-neutral-600">{removing.nama_roblox} ({removing.member_code}) akan dihapus dari database anggota.</p>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <button type="button" autoFocus className="btn-outline" onClick={() => setRemoving(null)}>Batal</button>
              <button type="button" className="btn-primary" onClick={() => remove(removing.id)}>Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}