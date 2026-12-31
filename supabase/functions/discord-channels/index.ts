// Edge Function: daftar channel teks dari server Discord (memakai bot).
// Hanya akun panitia yang aktif yang boleh memanggil.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

  // 1. Pastikan pemanggil sudah login
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: userData, error: userErr } = await userClient.auth.getUser()
  if (userErr || !userData.user) return json({ error: 'Unauthorized' }, 401)

  // 2. Pastikan akun panitia aktif
  const admin = createClient(url, serviceKey)
  const { data: profile } = await admin
    .from('profiles')
    .select('is_active')
    .eq('id', userData.user.id)
    .maybeSingle()
  if (!profile?.is_active) return json({ error: 'Forbidden' }, 403)

  // 3. Ambil channel dari Discord
  const token = Deno.env.get('DISCORD_BOT_TOKEN')
  const guild = Deno.env.get('DISCORD_GUILD_ID')
  if (!token || !guild) return json({ error: 'Konfigurasi bot belum lengkap' }, 500)

  const res = await fetch(`https://discord.com/api/v10/guilds/${guild}/channels`, {
    headers: { Authorization: `Bot ${token}` },
  })
  if (!res.ok) return json({ error: `Discord menolak permintaan (${res.status})` }, 502)

  const channels = (await res.json()) as { id: string; name: string; type: number; position?: number }[]
  const teks = channels
    .filter((c) => c.type === 0 || c.type === 5) // teks dan pengumuman
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((c) => ({ kunci: c.id, label: `# ${c.name}` }))

  return json(teks)
})
