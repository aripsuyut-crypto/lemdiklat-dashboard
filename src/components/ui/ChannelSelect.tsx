import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

const label = (name: string) => (name === 'discord_webhook_url' ? 'Channel utama' : `#${name.replace('discord_ch_', '')}`)

export function ChannelSelect() {
  const [list, setList] = useState<string[]>([])
  const [selected, setSelected] = useState('discord_webhook_url')
  const [info, setInfo] = useState('')

  useEffect(() => {
    const load = async () => {
      const [all, current] = await Promise.all([supabase.rpc('daftar_channel'), supabase.rpc('discord_channel_aktif')])
      if (all.error || current.error) return setInfo((all.error ?? current.error)!.message)
      setList(all.data as string[])
      setSelected(current.data as string)
    }
    load()
  }, [])

  const choose = async (name: string) => {
    const { error } = await supabase.rpc('pilih_channel', { p_channel: name })
    if (error) return setInfo(error.message)
    setSelected(name)
    setInfo('')
  }

  return (
    <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
      Kirim ke channel:
      <select value={selected} onChange={(e) => choose(e.target.value)} className="rounded-lg border border-emas bg-white px-3 py-2 font-normal">
        {list.map((n) => <option key={n} value={n}>{label(n)}</option>)}
      </select>
      {info && <span className="font-normal text-merah">{info}</span>}
    </label>
  )
}
