import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { BRAND } from '@/config/brand'
import { cn } from '@/lib/utils'

interface LogoProps {
  src?: string | null
  className?: string
}

/** Menampilkan logo dengan rasio asli. Bila belum ada logo, tampilkan placeholder. */
export function Logo({ src, className }: LogoProps) {
  const [failed, setFailed] = useState(false)
  const [uploaded, setUploaded] = useState<string | null>(null)
  useEffect(() => {
    supabase.from('organization_settings').select('logo_url').eq('id', 1).maybeSingle().then(({ data }) => {
      if (data?.logo_url) {
        setUploaded(data.logo_url)
        setFailed(false)
      }
    })
  }, [])
  const logo = src ?? uploaded ?? BRAND.logoUrl

  if (logo && !failed) {
    return (
      <img
        src={logo}
        alt="Logo LEMDIKLAT"
        onError={() => setFailed(true)}
        className={cn('h-auto w-auto max-h-full max-w-full object-contain', className)}
      />
    )
  }

  return (
    <div
      className={cn(
        'flex items-center justify-center rounded-lg border-2 border-dashed border-emas/70 px-3 py-2',
        'text-xs font-bold tracking-[0.25em] text-emas',
        className,
      )}
    >
      LOGO LEMDIKLAT
    </div>
  )
}
