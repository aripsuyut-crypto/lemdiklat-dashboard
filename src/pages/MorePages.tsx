import { JadwalPhase1 } from '@/components/ui/JadwalPhase1'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { supabase } from '@/lib/supabase'
import { formatDateTime, getCurrentUserId, setApplicantStatus } from '@/services/applicants'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>
type Result = { data?: any; error: { message: string } | null }
const field = 'w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm'
const card = 'rounded-xl border border-neutral-200 p-4 text-sm'

function useRows(table: string, order: string, asc = false) {
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const r = await supabase.from(table).select('*').order(order, { ascending: asc }).limit(500)
    if (r.error) setError(r.error.message)
    else setRows(r.data)
  }, [table, order, asc])
  useEffect(() => { load() }, [load])
  const run = async (action: PromiseLike<Result>) => {
    const r = await action
    setError(r.error?.message ?? '')
    if (!r.error) await load()
    return !r.error
  }
  return { rows, error, setError, run, load }
}

function Page({ title, error, children }: { title: string; error: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      {error && <p className="text-merah">{error}</p>}
      {children}
    </div>
  )
}

// Formulir sederhana: daftar kolom [nama kolom, label, tipe]
function Fields({ fields, value, onChange }: { fields: string[][]; value: Row; onChange: (v: Row) => void }) {
  return (
    <div className="grid max-w-2xl gap-2 sm:grid-cols-2">
      {fields.map(([k, label, type]) => (
        <label key={k} className="text-xs text-neutral-500">{label}
          <input className={field} type={type ?? 'text'} value={value[k] ?? ''} onChange={(e) => onChange({ ...value, [k]: e.target.value })} />
        </label>
      ))}
    </div>
  )
}
const pick = (fields: string[][], v: Row) =>
  Object.fromEntries(fields.map(([k, , type]) => [k, v[k] === '' || v[k] == null ? (type ? null : '') : type === 'datetime-local' ? new Date(v[k]).toISOString() : v[k]]))

const PERSON = [['nama_roblox', 'Nama Roblox'], ['pangkat', 'Pangkat'], ['umur', 'Umur', 'number'], ['divisi', 'Divisi / Satuan Kerja']]

export function ApplicantsPage({ admin = false }: { admin?: boolean }) {
  const ask = useConfirm()
  const { rows, error, setError, run, load } = useRows('applicants', 'created_at')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Row | null>(null)
  const list = rows.filter((r) => (!admin || r.status === 'MENUNGGU ADMINISTRASI') && `${r.nama_roblox} ${r.registration_number}`.toLowerCase().includes(q.toLowerCase()))
  const reject = async (id: string) => {
    const res = await ask({
      title: 'Tolak administrasi?',
      message: 'Peserta tidak akan melanjutkan ke tes PHASE 1. Tulis alasannya untuk arsip.',
      confirmText: 'Tolak peserta',
      tone: 'danger',
      requireReason: { label: 'Alasan tidak lolos administrasi', placeholder: 'Contoh: data tidak sesuai dengan ketentuan', minLength: 5 },
    })
    if (!res.ok) return
    try { await setApplicantStatus(id, 'TIDAK DITERIMA', res.reason ?? ''); await load() } catch (e) { setError((e as Error).message) }
  }
  return (
    <Page title={admin ? 'Seleksi Administrasi' : 'Data Pendaftar'} error={error}>
      {admin && <JadwalPhase1 />}
      <input className={field} placeholder="Cari nama / no. registrasi" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.map((r) => (
        <div key={r.id} className={card}>
          <b>{r.nama_roblox}</b> · {r.registration_number} · {r.pangkat} · {r.umur} th · {r.divisi} · {r.status}
          <button type="button" className="ml-3 underline" onClick={() => setEdit(r)}>Ubah</button>
          {admin && <button type="button" className="ml-3 text-merah underline" onClick={() => reject(r.id)}>Tolak</button>}
          {edit?.id === r.id && edit && (
            <div className="mt-3 space-y-2">
              <Fields fields={PERSON} value={edit} onChange={setEdit} />
              <button type="button" className="btn-primary" onClick={async () => (await run(supabase.from('applicants').update(pick(PERSON, edit)).eq('id', r.id))) && setEdit(null)}>Simpan</button>
            </div>
          )}
        </div>
      ))}
      {!list.length && <p className="text-neutral-500">Tidak ada data.</p>}
    </Page>
  )
}

const BATCH = [['name', 'Nama gelombang'], ['description', 'Deskripsi'], ['opens_at', 'Dibuka', 'datetime-local'], ['closes_at', 'Ditutup', 'datetime-local'], ['max_participants', 'Batas peserta', 'number'], ['passing_phase1', 'Batas lulus PHASE 1', 'number'], ['passing_phase2', 'Batas lulus PHASE 2', 'number']]
const toLocal = (v: string | null) => (v ? new Date(new Date(v).getTime() - new Date(v).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')

export function BatchesPage() {
  const ask = useConfirm()
  const { rows, error, run } = useRows('recruitment_batches', 'created_at')
  const [form, setForm] = useState<Row>({})
  const update = (id: string, v: Row) => run(supabase.from('recruitment_batches').update(v).eq('id', id))
  const toggle = async (b: Row) => {
    if (!b.is_active && !(await run(supabase.from('recruitment_batches').update({ is_active: false }).neq('id', b.id)))) return
    await update(b.id, { is_active: !b.is_active })
  }
  const save = async () => {
    const v = pick(BATCH, form)
    const t = supabase.from('recruitment_batches')
    if (await run(form.id ? t.update(v).eq('id', form.id) : t.insert(v))) setForm({})
  }
  return (
    <Page title="Gelombang Rekrutmen" error={error}>
      <Fields fields={BATCH} value={form} onChange={setForm} />
      <button type="button" className="btn-primary" onClick={save}>{form.id ? 'Simpan perubahan' : 'Buat gelombang'}</button>
      {form.id && <button type="button" className="btn-outline ml-2" onClick={() => setForm({})}>Batal</button>}
      {rows.map((b) => (
        <div key={b.id} className={card}>
          <b>{b.name}</b> · {b.archived_at ? 'Diarsipkan' : b.is_active ? 'Aktif' : 'Nonaktif'}
          <button type="button" className="ml-3 underline" onClick={() => setForm({ ...b, opens_at: toLocal(b.opens_at), closes_at: toLocal(b.closes_at) })}>Ubah</button>
          {!b.archived_at && <button type="button" className="ml-3 underline" onClick={() => toggle(b)}>{b.is_active ? 'Tutup pendaftaran' : 'Buka pendaftaran'}</button>}
          <button type="button" className="ml-3 underline" onClick={async () => {
            const { ok } = await ask({
              title: b.archived_at ? 'Pulihkan gelombang?' : 'Arsipkan gelombang?',
              message: b.archived_at ? `"${b.name}" akan tampil kembali di daftar aktif.` : `"${b.name}" akan diarsipkan dan pendaftarannya ditutup.`,
              confirmText: b.archived_at ? 'Pulihkan' : 'Arsipkan',
              tone: b.archived_at ? 'default' : 'danger',
            })
            if (ok) update(b.id, b.archived_at ? { archived_at: null } : { archived_at: new Date().toISOString(), is_active: false })
          }}>{b.archived_at ? 'Pulihkan' : 'Arsipkan'}</button>
        </div>
      ))}
    </Page>
  )
}

export function NotificationsPage() {
  const { rows, error, run } = useRows('notifications', 'created_at')
  const [uid, setUid] = useState('')
  useEffect(() => { getCurrentUserId().then(setUid).catch(() => {}) }, [])
  const unread = rows.filter((n) => !n.dibaca_oleh.includes(uid))
  return (
    <Page title={`Notifikasi (${unread.length} belum dibaca)`} error={error}>
      {rows.map((n) => (
        <div key={n.id} className={`${card} ${n.dibaca_oleh.includes(uid) ? '' : 'border-l-4 border-l-merah'}`}>
          <b>{n.judul}</b><p>{n.pesan}</p><span className="text-neutral-500">{formatDateTime(n.created_at)}</span>
          {!n.dibaca_oleh.includes(uid) && <button type="button" className="ml-3 underline" onClick={() => run(supabase.from('notifications').update({ dibaca_oleh: [...n.dibaca_oleh, uid] }).eq('id', n.id))}>Tandai dibaca</button>}
        </div>
      ))}
    </Page>
  )
}

export function ActivityLogPage() {
  const { rows, error } = useRows('activity_logs', 'id')
  return (
    <Page title="Activity Log" error={error}>
      {rows.map((l) => (
        <div key={l.id} className={card}><b>{l.aksi}</b> · {l.entitas} · {l.actor_email || 'Publik / sistem'} · {formatDateTime(l.created_at)}<p>{l.ringkasan}</p></div>
      ))}
    </Page>
  )
}

const SETTINGS = [['organization_name', 'Nama organisasi'], ['tagline', 'Tagline'], ['signer_name', 'Nama penandatangan'], ['signer_title', 'Jabatan penandatangan'], ['document_prefix', 'Kode nomor dokumen'], ['registration_info', 'Informasi pendaftaran'], ['discord_contact', 'Kontak Discord']]

function Questions({ table, title }: { table: string; title: string }) {
  const { rows, error, run } = useRows(table, 'nomor', true)
  const [draft, setDraft] = useState<Row>({})
  return (
    <details className={card}>
      <summary className="font-bold">{title}</summary>
      {error && <p className="text-merah">{error}</p>}
      {rows.map((r) => (
        <div key={r.id} className="mt-3">
          <textarea className={field} rows={2} value={draft[r.id] ?? r.pertanyaan} onChange={(e) => setDraft({ ...draft, [r.id]: e.target.value })} />
          <button type="button" className="underline" disabled={!draft[r.id]?.trim()} onClick={async () => (await run(supabase.from(table).update({ pertanyaan: draft[r.id].trim() }).eq('id', r.id))) && setDraft(({ [r.id]: _, ...rest }) => rest)}>Simpan soal {r.nomor}</button>
        </div>
      ))}
    </details>
  )
}

export function SettingsPage() {
  const { rows, error, setError, run } = useRows('organization_settings', 'id')
  const [form, setForm] = useState<Row>({})
  const [saved, setSaved] = useState('')
  useEffect(() => { if (rows[0]) setForm(rows[0]) }, [rows])
  const save = async (v: Row) => {
    setSaved('')
    if (await run(supabase.from('organization_settings').update(v).eq('id', 1))) setSaved('Tersimpan.')
  }
  const upload = async (file?: File) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2_000_000) return setError('Logo harus PNG, JPG, atau WEBP, maksimal 2 MB.')
    const path = `logo-${Date.now()}.${file.type.split('/')[1]}`
    const { error } = await supabase.storage.from('branding').upload(path, file)
    if (error) return setError(error.message)
    await save({ logo_url: supabase.storage.from('branding').getPublicUrl(path).data.publicUrl })
  }
  return (
    <Page title="Pengaturan" error={error}>
      <label className="block text-sm">Unggah / ganti logo<input type="file" accept="image/png,image/jpeg,image/webp" className="block" onChange={(e) => upload(e.target.files?.[0])} /></label>
      {form.logo_url && <img src={form.logo_url} alt="Logo" className="h-24 object-contain" />}
      <Fields fields={SETTINGS} value={form} onChange={setForm} />
      <button type="button" className="btn-primary" onClick={() => save(Object.fromEntries(SETTINGS.map(([k]) => [k, form[k] ?? ''])))}>Simpan</button>
      {saved && <p className="text-sm text-emerald-700">{saved}</p>}
      <Questions table="phase1_questions" title="Pertanyaan PHASE 1" />
      <Questions table="phase2_questions" title="Pertanyaan PHASE 2" />
    </Page>
  )
}

export function ProfilePage() {
  const { rows, error, setError, run } = useRows('profiles', 'email', true)
  const [uid, setUid] = useState('')
  const [form, setForm] = useState<Row>({})
  const [password, setPassword] = useState('')
  const [info, setInfo] = useState('')
  useEffect(() => { getCurrentUserId().then(setUid).catch((e) => setError(e.message)) }, [setError])
  const me = rows.find((r) => r.id === uid)
  useEffect(() => { if (me) setForm(me) }, [me])
  const changePassword = async () => {
    setInfo('')
    if (password.length < 8) return setError('Password minimal 8 karakter.')
    const { error } = await supabase.auth.updateUser({ password })
    setError(error?.message ?? '')
    if (!error) { setPassword(''); setInfo('Password diganti.') }
  }
  const photo = async (file?: File) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2_000_000) return setError('Foto harus PNG, JPG, atau WEBP, maksimal 2 MB.')
    const path = `avatar-${uid}-${Date.now()}`
    const { error } = await supabase.storage.from('branding').upload(path, file)
    if (error) return setError(error.message)
    await run(supabase.from('profiles').update({ avatar_url: supabase.storage.from('branding').getPublicUrl(path).data.publicUrl }).eq('id', uid))
  }
  return (
    <Page title="Profil" error={error}>
      {me?.avatar_url && <img src={me.avatar_url} alt="Foto profil" className="h-24 w-24 rounded-full object-cover" />}
      <label className="block text-sm">Foto profil<input type="file" accept="image/png,image/jpeg,image/webp" className="block" onChange={(e) => photo(e.target.files?.[0])} /></label>
      <p className="text-sm">{me?.email} · dibuat {formatDateTime(me?.created_at ?? null)}</p>
      <Fields fields={[['full_name', 'Nama pengguna'], ['jabatan', 'Jabatan / tugas']]} value={form} onChange={setForm} />
      <button type="button" className="btn-primary" onClick={() => run(supabase.from('profiles').update({ full_name: form.full_name, jabatan: form.jabatan }).eq('id', uid))}>Simpan profil</button>
      <input type="password" autoComplete="new-password" className={`${field} max-w-sm`} placeholder="Password baru" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="button" className="btn-outline" onClick={changePassword}>Ubah password</button>
      {info && <p className="text-sm text-emerald-700">{info}</p>}
    </Page>
  )
}

export function AccountsPage() {
  const ask = useConfirm()
  const { rows, error, setError, run } = useRows('profiles', 'email', true)
  const [uid, setUid] = useState('')
  const [info, setInfo] = useState('')
  useEffect(() => { getCurrentUserId().then(setUid).catch(() => {}) }, [])
  const reset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/profile` })
    setError(error?.message ?? '')
    setInfo(error ? '' : `Email reset dikirim ke ${email}.`)
  }
  return (
    <Page title="Manajemen Akun" error={error}>
      <p className="text-sm text-neutral-500">Akun baru ditambahkan lewat Supabase Dashboard &gt; Authentication &gt; Users &gt; Add user.</p>
      {info && <p className="text-sm text-emerald-700">{info}</p>}
      {rows.map((p) => (
        <div key={p.id} className={card}>
          <b>{p.full_name || p.email}</b> · {p.email} · {p.is_active ? 'Aktif' : 'Nonaktif'}
          {p.id !== uid && <button type="button" className="ml-3 underline" onClick={async () => {
            const { ok } = await ask({
              title: p.is_active ? 'Nonaktifkan akun?' : 'Aktifkan akun?',
              message: p.is_active ? `${p.email} tidak dapat login sampai diaktifkan kembali.` : `${p.email} dapat kembali login ke sistem.`,
              confirmText: p.is_active ? 'Nonaktifkan' : 'Aktifkan',
              tone: p.is_active ? 'danger' : 'default',
            })
            if (ok) run(supabase.from('profiles').update({ is_active: !p.is_active }).eq('id', p.id))
          }}>{p.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>}
          <button type="button" className="ml-3 underline" onClick={() => reset(p.email)}>Reset password</button>
        </div>
      ))}
    </Page>
  )
}
