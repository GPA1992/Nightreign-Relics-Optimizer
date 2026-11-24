"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import type { RelicColor, RelicSize } from "@/lib/relics"

const GEM_SCALE: Record<RelicSize, number> = { large: 1, medium: 0.8, small: 0.62 }

/**
 * Mostra o ícone do jogo em /public/relics/<iconId>.png.
 * Sem iconId (ou se o arquivo não existir), desenha uma gema na cor da relíquia.
 */
export function RelicIcon({
  iconId,
  color,
  size,
  deep,
  className,
}: {
  iconId?: number | null
  color: RelicColor | "Any"
  size: RelicSize
  deep: boolean
  className?: string
}) {
  const [failedId, setFailedId] = useState<number | null>(null)
  const img = useRef<HTMLImageElement>(null)
  const showImg = iconId != null && failedId !== iconId

  // a imagem pode falhar antes da hidratação, quando o onError ainda não existe
  useEffect(() => {
    const el = img.current
    if (iconId != null && el && el.complete && el.naturalWidth === 0) setFailedId(iconId)
  }, [iconId])

  return (
    <span className={cn("relative grid size-11 shrink-0 place-items-center", className)}>
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={img}
          src={`/relics/${iconId}.png`}
          alt=""
          loading="lazy"
          className="size-full object-contain drop-shadow"
          onError={() => setFailedId(iconId)}
        />
      ) : (
        <Gem color={color} size={size} deep={deep} />
      )}
    </span>
  )
}

function Gem({ color, size, deep }: { color: RelicColor | "Any"; size: RelicSize; deep: boolean }) {
  const s = GEM_SCALE[size]
  const fill = `var(--relic-${color.toLowerCase()})`
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden>
      <g transform={`translate(20 20) scale(${s}) translate(-20 -20)`}>
        {deep && <circle cx="20" cy="20" r="18" fill="none" stroke={fill} strokeOpacity=".45" strokeDasharray="3 3" />}
        <path d="M20 4 L34 16 L20 36 L6 16 Z" fill={fill} opacity={deep ? 0.75 : 1} />
        <path d="M20 4 L34 16 L20 19 L6 16 Z" fill="white" opacity=".28" />
        <path d="M20 19 L34 16 L20 36 Z" fill="black" opacity=".22" />
      </g>
    </svg>
  )
}
