"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { CheckIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusIcon } from "@/components/relic-card"
import { RelicIcon } from "@/components/relic-icon"
import { filterRelics, RelicFilters, useRelicFilters } from "@/components/relic-filters"
import { useT } from "@/lib/i18n"
import { SLOT_COLOR, type Relic, type Stat } from "@/lib/relics"
import { useSave } from "@/lib/save-store"
import { isKillBonus, needsTrio, type makeReviewer, type PartyMode, type Vessel } from "@/lib/optimizer"
import { fitsSlot } from "@/lib/workspace"
import { cn } from "@/lib/utils"

export function RelicPicker({ relics, vessel, slot, review, includeKillBonuses, partyMode, onChoose, onClose }: {
  relics: (Relic | null)[]; vessel: Vessel; slot: number
  review: ReturnType<typeof makeReviewer>; includeKillBonuses: boolean; partyMode: PartyMode; onChoose: (r: Relic | null) => void; onClose: () => void
}) {
  const t = useT()
  const { inventory } = useSave()
  const [filters, setFilters] = useRelicFilters()
  const [impact, setImpact] = useState("all")
  const searchRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) searchRef.current?.focus({ preventScroll: true })
    else panelRef.current?.scrollIntoView({ block: "start" })
  }, [])
  const entries = useMemo(() => {
    const baseline = review?.(relics).score ?? 0
    const equipped = new Set(relics.flatMap((r, i) => r && i !== slot ? [r.handle] : []))
    return inventory.relics.filter((r) => fitsSlot(r, vessel, slot) && !equipped.has(r.handle)).map((r) => {
      const candidate = [...relics]
      candidate[slot] = r
      const rating = review?.(candidate, slot)
      return {
        r,
        delta: rating ? Math.round((rating.score - baseline) * 100) / 100 : null,
        slotImpact: rating?.slotImpact,
        excluded: rating?.excluded.includes(r.handle),
      }
    }).sort((a, b) => Number(!!a.excluded) - Number(!!b.excluded) || (b.delta ?? 0) - (a.delta ?? 0))
  }, [relics, review, slot, vessel, inventory])
  const available = useMemo(() => entries.map(({ r }) => r), [entries])
  const filtered = filterRelics(entries, filters, ({ r }) => r)
  const items = filtered.filter(({ delta }) => impact === "all" || (delta !== null && String(Math.sign(delta)) === impact))
  const color = SLOT_COLOR[vessel.slots[slot]]
  const current = relics[slot]
  const number = new Intl.NumberFormat(t.lang === "pt" ? "pt-BR" : "en", { maximumFractionDigits: 2, signDisplay: "exceptZero" })
  const comparison = current ? t.ui.versusEquippedRelic : t.ui.versusEmptySlot
  const effectPoints = (points: number | undefined) => points === undefined ? undefined
    : <ScorePoints points={points} number={number} label={t.ui.effectScore} />

  return (
    <aside ref={panelRef} id="relic-picker" aria-labelledby="relic-picker-title" className="order-first min-w-0 scroll-mt-32 rounded-2xl border border-sky-400/20 bg-card/60 lg:sticky lg:top-20 lg:order-none lg:flex lg:max-h-[calc(100dvh-6rem)] lg:flex-col"
      onKeyDown={(event) => { if (event.key === "Escape" && !event.defaultPrevented) onClose() }}>
      <div className="shrink-0 space-y-3 border-b p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="relic-picker-title" className="font-semibold">{t.ui.compatibleRelics}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {slot >= 3 ? t.ui.deep : t.ui.normal} · Slot {slot % 3 + 1} · {color === "Any" ? t.ui.anyColor : t.color(color)}
            </p>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label={t.ui.close} onClick={onClose}><XIcon /></Button>
        </div>
        <RelicFilters filters={filters} onChange={(next) => { setFilters(next); listRef.current?.scrollTo(0, 0) }}
          searchRef={searchRef} slotColor={color} available={available} onClear={() => setImpact("all")}>
          {review && <select value={impact} aria-label={t.ui.filterImpact} onChange={(e) => { setImpact(e.target.value); listRef.current?.scrollTo(0, 0) }}
            className="h-9 min-w-40 flex-1 rounded-4xl border border-input bg-background px-3 text-sm">
            <option value="all">{t.ui.anyImpact}</option>
            <option value="1">{t.ui.positiveImpact}</option>
            <option value="0">{t.ui.neutralImpact}</option>
            <option value="-1">{t.ui.negativeImpact}</option>
          </select>}
        </RelicFilters>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs text-muted-foreground">
          <span aria-live="polite" className="tabular-nums">{items.length} {t.ui.of} {entries.length} {t.ui.relics}</span>
          {current && <Button variant="outline" size="xs" onClick={() => onChoose(null)}>{t.ui.removeRelic}</Button>}
        </div>
      </div>
      <ul ref={listRef} className="max-h-[55dvh] min-h-0 space-y-1 overflow-y-auto overscroll-contain p-3 lg:max-h-none">
        {items.map(({ r, delta, slotImpact, excluded }) => (
          <li key={r.handle}>
            <button type="button" aria-pressed={r.handle === current?.handle} onClick={() => onChoose(r)}
              className="block w-full rounded-xl border bg-background/35 px-3 py-2.5 text-left hover:bg-muted aria-pressed:border-sky-400/30 aria-pressed:bg-sky-400/10">
              <span className="flex items-center gap-2.5">
                <RelicIcon iconId={r.iconId} color={r.color} size={r.size} deep={r.deep} className="size-8 shrink-0" />
                <span className="min-w-0 flex-1 text-sm font-medium">{t.relic(r.name)}</span>
                {r.handle === current?.handle && <CheckIcon className="size-4 shrink-0 text-sky-300" />}
                {delta !== null && r.handle !== current?.handle && (
                  <span className="shrink-0 text-right">
                    <ScorePoints points={delta} number={number} label={t.ui.scoreDelta} className="text-sm" />
                    <span className="block text-[10px] text-muted-foreground">{comparison}</span>
                  </span>
                )}
              </span>
              {current && slotImpact && (
                <span className="mt-1 flex justify-end gap-1.5 text-[10px] text-muted-foreground">
                  <ScorePoints points={slotImpact.points} number={number} label={t.ui.scoreDelta} />
                  {t.ui.versusEmptySlot}
                </span>
              )}
              <span className="mt-2 block divide-y divide-border/60 border-t">
                {r.effects.map((effect, i) => (
                  <span key={i} className="block py-1.5 last:pb-0">
                    <PickerEffect name={effect.name} icon={effect.icon} stats={effect.stats} hero={effect.hero}
                      ignored={partyMode === "solo" && needsTrio(effect.key) ? t.ui.ignoredInSolo
                        : !includeKillBonuses && isKillBonus(effect.key) ? t.ui.ignoredInScore : undefined}
                      points={effectPoints(slotImpact?.lines[i]?.effect)} />
                    {effect.curse && <span className="mt-1.5 ml-6 block">
                      <PickerEffect name={effect.curse} icon={effect.curseIcon} stats={effect.curseStats} curse points={effectPoints(slotImpact?.lines[i]?.curse)} />
                    </span>}
                  </span>
                ))}
              </span>
              {excluded && <span className="mt-2 block text-xs text-amber-300">{t.ui.excludedRelic}</span>}
            </button>
          </li>
        ))}
        {!items.length && <li className="p-4 text-sm text-muted-foreground">{t.ui.none}</li>}
      </ul>
    </aside>
  )
}

function ScorePoints({ points, number, label, className }: {
  points: number; number: Intl.NumberFormat; label: string; className?: string
}) {
  const value = number.format(points)
  return <span aria-label={`${label} ${value}`} title={label} className={cn("min-w-10 shrink-0 text-right font-semibold tabular-nums",
    points > 0 ? "text-emerald-300" : points < 0 ? "text-curse" : "text-muted-foreground", className)}>{value}</span>
}

function PickerEffect({ name, icon, stats, hero, curse, ignored, points }: {
  name: string; icon: number | null; stats: Stat[]; hero?: string | null; curse?: boolean; ignored?: string; points?: React.ReactNode
}) {
  const t = useT()
  const label = t.effect(name).replace(/^\[\w+\]\s*/, "")
  const values = [...new Set(stats.map(([key, value]) => t.statValue(key, value)))].filter((value) => !label.endsWith(` ${value}`))
  return (
    <span className={cn("flex items-start gap-2 text-xs leading-snug", curse && "text-curse", ignored && "text-muted-foreground")}>
      <StatusIcon id={icon} className="size-5" />
      <span className="min-w-0 flex-1 pt-0.5">
        {hero && <span className="mr-1.5 text-[10px] font-medium text-muted-foreground">{t.hero(hero)}</span>}
        <span>{label}</span>
        {ignored && <span className="ml-1.5 text-[10px] text-muted-foreground">· {ignored}</span>}
      </span>
      {values.length > 0 && <span className={cn("max-w-[35%] pt-0.5 text-right tabular-nums", curse ? "text-curse/80" : "text-muted-foreground")}>{values.join(" · ")}</span>}
      {points}
    </span>
  )
}
