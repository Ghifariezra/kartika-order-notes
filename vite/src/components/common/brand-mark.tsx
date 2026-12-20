import { cn } from '@/lib/utils'

const PALETTE = {
  solid: { tile: '#9A3412', stem: '#FFF7ED' },
  light: { tile: '#FFF7ED', stem: '#9A3412' },
} as const

interface BrandMarkProps {
  variant?: keyof typeof PALETTE
  className?: string
}

/**
 * Logo Masakan Kartika: huruf K dari batang dan dua daun pisang, dengan bintang
 * ("kartika" = bintang). Varian `light` dipakai di atas latar terakota.
 */
export function BrandMark({ variant = 'solid', className }: BrandMarkProps) {
  const colors = PALETTE[variant]
  return (
    <svg
      aria-hidden="true"
      className={cn('size-10 shrink-0', className)}
      data-slot="brand-mark"
      data-variant={variant}
      focusable="false"
      viewBox="0 0 140 140"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect fill={colors.tile} height="140" rx="32" width="140" />
      <rect fill={colors.stem} height="78" rx="10" width="21" x="37" y="33" />
      <path d="M57 72 C 63 51, 78 41, 97 39 C 95 56, 82 69, 57 72 Z" fill="#B9D67A" />
      <path
        d="M60 69.5 Q 75 53 92 44"
        fill="none"
        stroke="#8FB552"
        strokeLinecap="round"
        strokeWidth="2.4"
      />
      <path d="M57 70 C 80 73, 97 89, 105 111 C 84 111, 65 95, 57 70 Z" fill="#6FA03A" />
      <path
        d="M60 73 Q 82 84 100 106"
        fill="none"
        stroke="#4E8530"
        strokeLinecap="round"
        strokeWidth="2.4"
      />
      <polygon
        fill="#FBBF24"
        points="107,17 109.1,22.4 114.9,22.7 110.4,26.4 111.9,32 107,28.9 102.1,32 103.6,26.4 99.1,22.7 104.9,22.4"
      />
    </svg>
  )
}
