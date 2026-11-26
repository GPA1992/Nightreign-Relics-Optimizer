"use client"

import { useMemo, useState } from "react"
import { BookmarkIcon, Loader2Icon, SearchIcon } from "lucide-react"
import { Input } from "@/components/ui/input"
import { useT } from "@/lib/i18n"
import { buildsFor, type MetaBuild, type Mode, type PartyMode, type Tuning } from "@/lib/optimizer"
import { peekResult, useOptimizeMany, type OptimizeTask } from "@/lib/optimizer-client"
import { type Preset } from "@/lib/workspace"
import { useSave } from "@/lib/save-store"
import { type ScoringInventory } from "@/lib/relics"
import { cn } from "@/lib/utils"

const META_COLUMNS = "grid grid-cols-[minmax(0,1fr)_3rem_0.625rem_3.75rem] items-center gap-x-1.5 px-2.5"
const MODES: Mode[] = ["normal", "deep"]

/** Nota de cada build de meta (normal e profundeza), calculada em segundo plano. */
function useMetaScores(hero: string, buildIds: string[], options: OptimizeTask["options"], inventory: ScoringInventory) {
  const { includeKillBonuses, partyMode, ownedVesselsOnly, notes, baseWeightMeta, baseWeightCustom } = options
  const tasks = useMemo(() => buildIds.flatMap((buildId) => MODES.map((mode): OptimizeTask => ({
    hero, mode, sel: { kind: "meta", buildId }, top: 1, options: { includeKillBonuses, partyMode, ownedVesselsOnly, notes, baseWeightMeta, baseWeightCustom },
  }))), [hero, buildIds, includeKillBonuses, partyMode, ownedVesselsOnly, notes, baseWeightMeta, baseWeightCustom])
  const results = useOptimizeMany(tasks, inventory, "low")
  return (buildId: string, mode: Mode): number | null | undefined => {
    const i = buildIds.indexOf(buildId) * MODES.length + MODES.indexOf(mode)
    // se o painel já calculou as 3 melhores desse build, a 1ª é a nota
    const result = results[i] ?? (tasks[i] && peekResult({ ...tasks[i], top: 3 }, inventory))
    return result ? result[0]?.score ?? null : undefined
  }
}

export function PresetLibrary({ hero, saved, activePreset, activeMeta, includeKillBonuses, ownedVesselsOnly, partyMode, tuning, onPreset, onMeta }: {
  hero: string; saved: Preset[]; activePreset?: string; activeMeta?: string; includeKillBonuses: boolean; ownedVesselsOnly: boolean
  partyMode: PartyMode
  tuning: Tuning
  onPreset: (preset: Preset) => void; onMeta: (build: MetaBuild) => void
}) {
  const t = useT()
  const { inventory, gamePresets, loading } = useSave()
  const [query, setQuery] = useState("")
  const builds = useMemo(() => {
    const { own, generic } = buildsFor(hero)
    return [...own, ...generic]
  }, [hero])
  const buildIds = useMemo(() => builds.map(({ id }) => id), [builds])
  const scoreOf = useMetaScores(hero, buildIds, { includeKillBonuses, partyMode, ownedVesselsOnly, ...tuning }, inventory)
  const scoring = loading || inventory.relics.length > 0
  const number = new Intl.NumberFormat(t.lang === "pt" ? "pt-BR" : "en", { maximumFractionDigits: 2 })
  const format = (score?: number | null) => score != null ? number.format(score) : "—"
  const normalize = (value: string) => value.toLocaleLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
  const search = normalize(query.trim())
  const matches = (value: string) => !search || normalize(value).includes(search)
  const matchingBuilds = builds.filter((build) => matches(t.build(build).name))
  const characterFirst = (a: Preset, b: Preset) => Number(b.hero === hero) - Number(a.hero === hero)
  const presetMatches = (preset: Preset) => matches(`${preset.name} ${t.hero(preset.hero)}`)
  const matchingSaved = saved.filter(presetMatches).sort(characterFirst)
  const matchingGame = gamePresets.filter(presetMatches).sort(characterFirst)
  const renderPreset = (p: Preset) => (
    <li key={p.id}>
      <button type="button" aria-pressed={activePreset === p.id} onClick={() => onPreset(p)}
        className="w-full rounded-lg border border-transparent px-2.5 py-2 text-left hover:bg-muted aria-pressed:border-sky-400/30 aria-pressed:bg-sky-400/10">
        <span className="block break-words text-[13px] leading-snug font-medium">{p.name}</span>
        <span className="mt-0.5 block text-[11px] text-muted-foreground">{t.hero(p.hero)} · {p.mode === "deep" ? t.ui.deep : t.ui.normal}</span>
      </button>
    </li>
  )

  return (
    <aside id="preset-library" aria-labelledby="preset-library-title" className="order-first min-w-0 self-start rounded-2xl border bg-card/55 xl:sticky xl:top-20 xl:order-none">
      <h2 id="preset-library-title" className="flex items-center gap-2 border-b px-3 py-2.5 text-sm font-semibold"><BookmarkIcon className="size-4 text-sky-300" />Presets</h2>
      <div className="relative m-2.5">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.ui.presetSearch} aria-label={t.ui.presetSearch} className="h-8 pl-8 text-xs" />
      </div>
      <div className="max-h-[30dvh] space-y-4 overflow-y-auto overscroll-contain px-3 pb-3 xl:max-h-[calc(100dvh-12rem)]">
        <section aria-labelledby="meta-library-title">
          <div className={cn(META_COLUMNS, "mb-2 border border-transparent")}>
            <h3 id="meta-library-title" className="text-xs font-semibold text-amber-300">{t.ui.metaTab}</h3>
            <span className="text-center text-[10px] font-medium text-muted-foreground">{t.ui.normal}</span>
            <span />
            <span title={t.ui.deep} className="text-center text-[10px] font-medium text-muted-foreground">{t.ui.deepScoreHeading}</span>
          </div>
          <ul className="space-y-1.5">
            {matchingBuilds.map((build) => {
              const normalScore = scoreOf(build.id, "normal")
              const deepScore = scoreOf(build.id, "deep")
              const normal = format(normalScore)
              const deep = format(deepScore)
              const name = t.build(build).name.replace(/^[^·]+ · /, "")
              return <li key={build.id}>
                <button type="button" aria-pressed={activeMeta === build.id} onClick={() => onMeta(build)}
                  className={cn(META_COLUMNS, "min-h-10 w-full rounded-lg border border-amber-300/10 bg-amber-300/5 py-2 text-left hover:bg-amber-300/10",
                    activeMeta === build.id && "border-amber-300/45 bg-amber-300/15")}>
                  <span className="break-words pr-0.5 text-xs font-medium leading-snug">{name}</span>
                  <span aria-label={`${t.ui.normal} ${normal}`} className="rounded-md bg-background/60 py-1 text-center text-xs font-semibold text-amber-200 tabular-nums">{scoring && normalScore === undefined ? <Pending /> : normal}</span>
                  <span aria-hidden="true" className="text-center text-[10px] text-muted-foreground/70">/</span>
                  <span aria-label={`${t.ui.deep} ${deep}`} className="rounded-md bg-amber-300/10 py-1 text-center text-xs font-semibold text-amber-200 tabular-nums">{scoring && deepScore === undefined ? <Pending /> : deep}</span>
                </button>
              </li>
            })}
          </ul>
        </section>
        <section aria-labelledby="saved-library-title" className="border-t pt-3">
          <h3 id="saved-library-title" className="mb-1 px-2.5 text-xs font-semibold text-muted-foreground">{t.ui.presetInBrowser}</h3>
          {matchingSaved.length ? <ul>{matchingSaved.map(renderPreset)}</ul> : <p className="px-2.5 text-xs text-muted-foreground">{t.ui.noPresets}</p>}
        </section>
        <details className="border-t pt-3">
          <summary className="cursor-pointer px-2.5 text-xs font-semibold text-muted-foreground">{t.ui.presetFromGame} ({matchingGame.length})</summary>
          <ul className="mt-1">{matchingGame.map(renderPreset)}</ul>
        </details>
      </div>
    </aside>
  )
}

function Pending() {
  return <Loader2Icon aria-hidden="true" className="mx-auto size-3.5 animate-spin text-amber-200/70" />
}
