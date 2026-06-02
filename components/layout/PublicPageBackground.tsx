import type { ReactNode } from 'react'

type PublicPageBackgroundProps = {
  children: ReactNode
  className?: string
  centered?: boolean
}

/** Dark network background for landing + auth pages only (not dashboard). */
export default function PublicPageBackground({
  children,
  className = '',
  centered = false,
}: PublicPageBackgroundProps) {
  return (
    <div
      className={`min-h-screen bg-[#0f1f4d] bg-cover bg-center bg-no-repeat bg-fixed relative ${className}`}
      style={{ backgroundImage: "url('/images/portal-bg.png')" }}
    >
      <div className="absolute inset-0 bg-[#0a1628]/35 pointer-events-none" aria-hidden />
      <div
        className={`relative z-10 min-h-screen ${centered ? 'flex items-center justify-center p-4' : ''}`}
      >
        {children}
      </div>
    </div>
  )
}
