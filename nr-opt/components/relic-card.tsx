"use client"

import { Badge } from "@/components/ui/badge"
import { RelicIcon } from "@/components/relic-icon"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n"
import { needsTrio, type PartyMode } from "@/lib/optimizer"
import type { Effect, RelicColor, RelicSize } from "@/lib/relics"

const PLUS = /\s*(\+\d+)$/

/** Separa "Texto +2" em ["Texto", "+2"] para mostrar o nível à parte. */
function splitLevel(text: string): [string, string | null] {
  const m = PLUS.exec(text)
  return m ? [text.slice(0, m.index), m[1]] : [text, null]
}

export function StatusIcon({ id, className }: { id: number | null; className?: string }) {
  if (id == null) return <span className={cn("size-6 shrink-0", className)} />
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/icones_status/icons/${id}.png`}
      alt=""
      loading="lazy"
      className={cn("size-6 shrink-0 rounded-sm", className)}
    />
  )
}

function EffectRow({ effect, hero, weak, ignoredInSolo }: { effect: Effect; hero?: string; weak?: boolean; ignoredInSolo?: boolean }) {
  const t = useT()
  const inactive = !!(hero && effect.hero && effect.hero !== hero)
  const dim = inactive || weak || ignoredInSolo
  const [text, level] = splitLevel(t.effect(effect.name).replace(/^\[\w+\]\s*/, ""))
  const [curseText, curseLevel] = effect.curse ? splitLevel(t.effect(effect.curse)) : ["", null]

  return (
    <li className="py-2 first:pt-0 last:pb-0" title={inactive ? t.ui.otherHero : undefined}>
      <div className={cn("flex items-start gap-2.5", dim && "opacity-40")}>
        <StatusIcon id={effect.icon} className="mt-px" />
        <div className="min-w-0 flex-1">
          {(effect.hero || weak || ignoredInSolo) && (
            <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              {effect.hero && t.hero(effect.hero)}
              {inactive && <span className="font-normal normal-case tracking-normal">· {t.ui.otherHeroShort}</span>}
              {(weak || ignoredInSolo) && !inactive && (
                <span className="font-normal normal-case tracking-normal">
                  {effect.hero ? "· " : ""}
                  {ignoredInSolo ? t.ui.ignoredInSolo : t.ui.weakLine}
                </span>
              )}
            </div>
          )}
          <p className="text-[13px] leading-snug">{text}</p>
          {t.lang === "pt" && effect.values.length > 0 && (
            <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">
              {effect.values.join(" · ")}
              {effect.conditional && <span className="italic"> · condicional</span>}
            </p>
          )}
        </div>
        {level && (
          <span className="mt-px shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
            {level}
          </span>
        )}
      </div>

      {effect.curse && (
        <div className="mt-1.5 ml-8 flex items-start gap-2 rounded-md border border-curse/25 bg-curse/10 px-2 py-1.5">
          <StatusIcon id={effect.curseIcon} className="size-5" />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold tracking-wider text-curse uppercase">{t.ui.curse}</div>
            <p className="text-[12.5px] leading-snug text-curse">{curseText}</p>
            {t.lang === "pt" && effect.curseValues.length > 0 && (
              <p className="text-[11px] leading-snug text-curse/75">{effect.curseValues.join(" · ")}</p>
            )}
          </div>
          {curseLevel && (
            <span className="shrink-0 text-[11px] font-semibold text-curse tabular-nums">{curseLevel}</span>
          )}
        </div>
      )}
    </li>
  )
}

export function EffectList({ effects, hero, weak, partyMode }: { effects: Effect[]; hero?: string; weak?: boolean[]; partyMode?: PartyMode }) {
  return (
    <ul className="divide-y divide-border/60">
      {effects.map((e, i) => (
        <EffectRow key={i} effect={e} hero={hero} weak={weak?.[i]} ignoredInSolo={partyMode === "solo" && needsTrio(e.key)} />
      ))}
    </ul>
  )
}

export function RelicCard({
  name,
  iconId,
  color,
  size,
  deep,
  unique,
  effects,
  hero,
  partyMode,
  weak,
  className,
}: {
  name: string
  iconId?: number | null
  color: RelicColor
  size: RelicSize
  deep: boolean
  unique?: boolean
  effects: Effect[]
  hero?: string
  partyMode?: PartyMode
  /** linhas que não ajudam nesta build (mostradas apagadas) */
  weak?: boolean[]
  className?: string
}) {
  const t = useT()
  const accent = `var(--relic-${color.toLowerCase()})`
  const used = weak ? weak.filter((w) => !w).length : null
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border bg-card/60 transition-colors hover:bg-card",
        deep && "border-dashed",
        className
      )}
    >
      {/* cabeçalho: ícone, nome e etiquetas */}
      <div
        className="flex items-center gap-3 border-b px-3 py-2.5"
        style={{ background: `linear-gradient(90deg, color-mix(in oklch, ${accent} 16%, transparent), transparent 70%)` }}
      >
        <RelicIcon iconId={iconId} color={color} size={size} deep={deep} className="size-12" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold" title={t.lang === "pt" ? name : undefined}>
            {t.relic(name)}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full" style={{ background: accent }} />
              {t.color(color)}
            </span>
            <span aria-hidden>·</span>
            <span>{t.size(size)}</span>
            {unique && (
              <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
                {t.ui.unique}
              </Badge>
            )}
          </div>
        </div>
        {used != null && (
          <div
            title={t.ui.usedLinesHint}
            className={cn(
              "shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
              used === effects.length ? "bg-emerald-500/15 text-emerald-400" : used >= 2 ? "bg-muted" : "bg-curse/15 text-curse"
            )}
          >
            {used}/{effects.length}
          </div>
        )}
      </div>

      {/* efeitos */}
      <div className="px-3 py-2.5">
        <EffectList effects={effects} hero={hero} weak={weak} partyMode={partyMode} />
      </div>
    </div>
  )
}
