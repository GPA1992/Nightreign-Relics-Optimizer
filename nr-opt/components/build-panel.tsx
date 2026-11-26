"use client"

import { useMemo, useRef, useState } from "react"
import { Loader2Icon, PencilIcon, PlusIcon, SaveIcon } from "lucide-react"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { RelicCard } from "@/components/relic-card"
import { RelicIcon } from "@/components/relic-icon"
import { BuildSummary } from "@/components/build-summary"
import { RelicPicker } from "@/components/relic-picker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n"
import { FOCI, FOCUS_GROUPS, type FocusId } from "@/lib/focus"
import { DEAD_LINE, HEROES, RATING_FOCI, buildById, buildsFor, heroId, makeReviewer, vesselsFor, type Mode, type PartyMode, type Result, type Selection, type Tuning } from "@/lib/optimizer"
import { useOptimize } from "@/lib/optimizer-client"
import { SLOT_COLOR, type Relic, type RelicColor } from "@/lib/relics"
import { summarize } from "@/lib/summary"
import { moveToVessel, relicsFor, type Draft } from "@/lib/workspace"
import { useSave } from "@/lib/save-store"

export type { Mode, Selection }

const NO_RESULTS: Result[] = []

export function defaultSelection(hero: string, mode: Mode): Selection {
  const { own, generic } = buildsFor(hero)
  return { kind: "meta", buildId: (own.find((build) => build.modes.includes(mode)) ?? generic[0]).id }
}

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("space-y-3 rounded-2xl border bg-card/40 p-4", className)}>{children}</div>
}

function Pill({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "rounded-lg border px-2.5 py-1.5 text-left text-sm transition-colors",
        on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
        className
      )}
    >
      {children}
    </button>
  )
}

export function HeroPicker({ hero, onChange }: { hero: string; onChange: (h: string) => void }) {
  const t = useT()
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {HEROES.map((h) => (
        <Pill key={h} on={h === hero} onClick={() => onChange(h)} className="truncate px-1.5 text-center font-medium">
          {t.hero(h)}
        </Pill>
      ))}
    </div>
  )
}

export function FocusPicker({ foci, onChange }: { foci: FocusId[]; onChange: (f: FocusId[]) => void }) {
  const t = useT()
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{t.ui.customHint}</p>
      {FOCUS_GROUPS.map((g) => (
        <div key={g} className="space-y-1.5">
          <h4 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{t.focusGroup(g)}</h4>
          <div className="flex flex-wrap gap-1.5">
            {FOCI.filter((f) => f.group === g).map((f) => {
              const on = foci.includes(f.id)
              return (
                <Pill
                  key={f.id}
                  on={on}
                  onClick={() => onChange(on ? foci.filter((x) => x !== f.id) : [...foci, f.id])}
                  className="rounded-full px-3 py-1 text-xs font-medium"
                >
                  {t.focus(f.id)}
                </Pill>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

export function BuildPanel({ hero, onHero, mode, onMode, selection, draft, onDraft, onSave, includeKillBonuses, onIncludeKillBonuses,
  ownedVesselsOnly, onOwnedVesselsOnly, partyMode, onPartyMode, creationControls, tuning }: {
  hero: string
  onHero: (h: string) => void
  mode: Mode
  onMode: (m: Mode) => void
  selection: Selection
  draft?: Draft
  onDraft: (draft?: Draft) => void
  onSave: (draft: Draft, copy: boolean) => boolean
  includeKillBonuses: boolean
  onIncludeKillBonuses: (value: boolean) => void
  ownedVesselsOnly: boolean
  onOwnedVesselsOnly: (value: boolean) => void
  partyMode: PartyMode
  onPartyMode: (value: PartyMode) => void
  creationControls: React.ReactNode
  /** notas personalizadas de /pesos (já do personagem) */
  tuning: Tuning
}) {
  const t = useT()
  const [picked, setPicked] = useState({ key: "", index: 0 })
  const [editing, setEditing] = useState<number | null>(null)
  const { inventory, byHandle, loading: loadingSave } = useSave()
  const slotTrigger = useRef<HTMLButtonElement>(null)
  const [notice, setNotice] = useState<{ type: "saved" | "error" | "removed"; count?: number } | null>(null)
  const selKey = JSON.stringify(selection)
  const searchKey = `${hero}|${mode}|${selKey}|${includeKillBonuses}|${ownedVesselsOnly}|${partyMode}`
  const showingSuggestions = !draft
  const scoring = useMemo(() => ({ includeKillBonuses, inventory, partyMode, ...tuning }), [includeKillBonuses, inventory, partyMode, tuning])
  const task = useMemo(() => showingSuggestions
    ? { hero, mode, sel: JSON.parse(selKey) as Selection, top: 3, options: { includeKillBonuses, partyMode, ownedVesselsOnly, ...tuning } } : null,
  [hero, mode, selKey, showingSuggestions, includeKillBonuses, partyMode, ownedVesselsOnly, tuning])
  const { result, loading: searching } = useOptimize(task, inventory, byHandle)
  const results = result ?? NO_RESULTS
  const pending = loadingSave || searching
  const option = picked.key === searchKey ? picked.index : 0
  const suggestion = results[option] ?? results[0]
  const review = useMemo(() => makeReviewer(hero, mode, JSON.parse(selKey) as Selection, scoring), [hero, mode, selKey, scoring])
  const rate = useMemo(() => makeReviewer(hero, mode, { kind: "custom", foci: RATING_FOCI }, scoring), [hero, mode, scoring])
  const build = selection.kind === "meta" ? buildById(selection.buildId) : undefined
  const buildText = build ? t.build(build) : null
  const reference = buildText?.name.replace(/^[^·]+ · /, "") || (selection.kind === "custom" && selection.foci.map(t.focus).join(" + ")) || t.ui.customTab
  const editable = !!draft && !draft.readOnly
  const vessels = useMemo(() => vesselsFor(hero, inventory.ownedVessels), [hero, inventory])
  const vessel = vessels.find((v) => v.name === (draft?.vessel ?? suggestion?.vessel))
  const relics = useMemo(() => draft ? relicsFor(draft, byHandle, vessel) : suggestion?.relics ?? [], [draft, suggestion, byHandle, vessel])
  const feedback = draft ? review?.(relics) : suggestion
  const activeRelics = relics.slice(0, mode === "deep" ? 6 : 3)
  const ratings = vessel ? rate?.(activeRelics).detail ?? [] : []
  const excluded = draft ? review?.(relics).excluded ?? [] : []
  const summary = vessel ? summarize(activeRelics, heroId(hero), scoring) : null
  const showPicker = !!(editable && vessel && editing !== null)
  const number = new Intl.NumberFormat(t.lang === "pt" ? "pt-BR" : "en", { maximumFractionDigits: 2 })

  const beginEditing = () => {
    if (draft) {
      onDraft({ ...draft, readOnly: false })
      return
    }
    const startingVessel = vessel ?? vessels.find((v) => v.owned) ?? vessels[0]
    if (!startingVessel) return
    setNotice(null)
    onDraft({ vessel: startingVessel.name, name: reference,
      handles: Array.from({ length: 6 }, (_, i) => relics[i]?.handle ?? null) })
  }

  const changeVessel = (name: string) => {
    const nextVessel = vessels.find((v) => v.name === name)
    if (!nextVessel || !draft) return
    const next = moveToVessel(draft, nextVessel, byHandle)
    const removed = draft.handles.filter(Boolean).length - next.handles.filter(Boolean).length
    setNotice(removed ? { type: "removed", count: removed } : null)
    onDraft(next)
  }

  /** Salva a sugestão que está na tela como preset, sem precisar entrar no modo de edição. */
  const saveSuggestion = () => {
    if (!suggestion || !vessel) return
    const name = results.length > 1 ? `${reference} · ${t.ui.option(option + 1)}` : reference
    const ok = onSave({ vessel: vessel.name, name, readOnly: true, handles: Array.from({ length: 6 }, (_, i) => relics[i]?.handle ?? null) }, true)
    setNotice({ type: ok ? "saved" : "error" })
  }

  const save = (copy: boolean) => {
    if (draft?.name.trim() && relics.some(Boolean)) setNotice({ type: onSave(draft, copy) ? "saved" : "error" })
  }

  const choose = (relic: Relic | null) => {
    if (!draft || editing === null) return
    const handles = Array.from({ length: 6 }, (_, i) => i === editing ? relic?.handle ?? null : draft.handles[i] ?? null)
    onDraft({ ...draft, handles })
    setNotice(null)
  }

  const closePicker = () => {
    setEditing(null)
    requestAnimationFrame(() => slotTrigger.current?.focus())
  }

  const editSlot = (slot: number, trigger: HTMLButtonElement) => {
    slotTrigger.current = trigger
    if (editing === slot) closePicker()
    else setEditing(slot)
  }

  return (
    <div className={cn("grid min-w-0 items-start gap-5", showPicker && "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]")}>
      <section className="min-w-0 space-y-4">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">{t.ui.character}</h2>
            <Tabs value={mode} onValueChange={(value) => { setEditing(null); onMode(value as Mode) }}>
              <TabsList><TabsTrigger value="normal">{t.ui.normal}</TabsTrigger><TabsTrigger value="deep">{t.ui.deep}</TabsTrigger></TabsList>
            </Tabs>
          </div>
          <HeroPicker hero={hero} onChange={onHero} />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-sm text-muted-foreground">
            <label className="flex items-center gap-2">
              {t.ui.partyMode}
              <select value={partyMode} onChange={(e) => onPartyMode(e.target.value === "solo" ? "solo" : "trio")}
                className="rounded-lg border bg-background px-2.5 py-1 text-foreground">
                <option value="solo">{t.ui.solo}</option>
                <option value="trio">{t.ui.trio}</option>
              </select>
            </label>
            <label className="flex cursor-pointer items-start gap-2">
              <input type="checkbox" checked={includeKillBonuses} onChange={(e) => onIncludeKillBonuses(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-sky-500" />
              {t.ui.includeKillBonuses}
            </label>
            <label className="flex cursor-pointer items-start gap-2">
              <input type="checkbox" checked={ownedVesselsOnly} onChange={(e) => onOwnedVesselsOnly(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-sky-500" />
              {t.ui.ownedVesselsOnly}
            </label>
          </div>
        </Card>

        {creationControls}

        <Card className="space-y-4 border-sky-400/15">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              {editable && draft ? (
                <label className="block max-w-md space-y-1.5 text-xs text-muted-foreground">
                  <span>{t.ui.presetName}</span>
                  <Input value={draft.name} onChange={(e) => { onDraft({ ...draft, name: e.target.value }); setNotice(null) }} maxLength={80} placeholder={t.ui.presetName} className="text-foreground" />
                </label>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">{draft ? t.ui.scoringReference : t.ui.recommendedBuild}</p>
                  <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{draft?.name || reference}</h2>
                  {draft ? <p className="mt-1 text-sm text-muted-foreground">{reference}</p>
                    : buildText?.tagline && <p className="mt-1 text-sm text-muted-foreground">{buildText.tagline}</p>}
                </>
              )}
            </div>
            {(feedback || (pending && !draft)) && <div aria-live="polite" aria-busy={pending && !feedback} className="shrink-0 rounded-xl border border-sky-400/20 bg-sky-400/10 px-3 py-2 text-right sm:px-4">
              <p className="text-xs text-sky-100/80">{t.ui.score}</p>
              {feedback ? <p className="text-2xl font-semibold tracking-tight text-sky-200 tabular-nums">{number.format(feedback.score)}</p>
                : <p className="flex h-8 items-center justify-end"><Loader2Icon className="size-5 animate-spin text-sky-200" aria-label={t.ui.calculating} /></p>}
            </div>}
          </div>

          {build && !build.modes.includes(mode) && <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">{t.ui.modeMismatch(build.modes[0] === "deep" ? t.ui.deep : t.ui.normal)}</p>}
          {excluded.length > 0 && <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">{t.ui.excludedCombination}</p>}
          {selection.kind === "custom" && !selection.foci.length && <p className="text-sm text-muted-foreground">{t.ui.noFocus}</p>}
          {showingSuggestions && ownedVesselsOnly && inventory.relics.length > 0 && !vessels.some((v) => v.owned) && (
            <p role="status" className="text-sm text-muted-foreground">{t.ui.noOwnedVessels}</p>
          )}

          {!editable && <div className="flex flex-wrap items-center gap-2">
            {(suggestion || draft) && <Button onClick={beginEditing}><PencilIcon />{t.ui.editBuild}</Button>}
            {!draft && suggestion && <Button variant="outline" onClick={saveSuggestion}><SaveIcon />{t.ui.savePreset}</Button>}
            {draft && <Button variant="outline" onClick={() => { setNotice(null); onDraft() }}>{t.ui.useSuggestion}</Button>}
            {results.length > 1 && <div className="flex flex-wrap gap-1 sm:ml-auto">
              {results.map((r, i) => <Pill key={i} on={i === option} onClick={() => setPicked({ key: searchKey, index: i })} className="text-xs">
                {t.ui.option(i + 1)} <span className="ml-1 tabular-nums">{number.format(r.score)}</span>
              </Pill>)}
            </div>}
          </div>}

          {vessel && <div className="flex flex-wrap items-center gap-2">
            {editable ? <label className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
              {t.ui.vessel}
              <select value={vessel.name} onChange={(e) => changeVessel(e.target.value)} className="min-w-0 max-w-[min(62vw,22rem)] rounded-lg border bg-background px-2.5 py-2 text-foreground">
                {vessels.map((v) => <option key={v.name} value={v.name}>{t.vessel(v.name)}{v.owned ? "" : ` · ${t.ui.undetectedVessel}`}</option>)}
              </select>
            </label> : <Badge variant="secondary">{t.ui.vessel} · {t.vessel(vessel.name)}</Badge>}
            {!vessel.owned && <Badge variant="outline">{t.ui.undetectedVessel}</Badge>}
          </div>}

          {editable && draft && <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); save(false) }}>
            <Button type="submit" disabled={!draft.name.trim() || !relics.some(Boolean)}><SaveIcon />{draft.savedId ? t.ui.updatePreset : t.ui.savePreset}</Button>
            {draft.savedId && <Button type="button" variant="outline" disabled={!draft.name.trim() || !relics.some(Boolean)} onClick={() => save(true)}>{t.ui.saveCopy}</Button>}
            <Button type="button" variant="ghost" onClick={() => { setNotice(null); onDraft() }}>{t.ui.useSuggestion}</Button>
          </form>}
          {notice && (editable || notice.type !== "removed") && <p role="status" className="text-sm text-muted-foreground">{notice.type === "removed" ? t.ui.removedForVessel(notice.count ?? 0) : notice.type === "saved" ? t.ui.savedPreset : t.ui.saveFailed}</p>}
          {!vessel && pending && !draft && <BuildSkeleton deep={mode === "deep"} label={loadingSave ? t.ui.loadingSave : t.ui.calculating} />}
          {!vessel && !pending && showingSuggestions && inventory.relics.length > 0 && !results.length && !(ownedVesselsOnly && !vessels.some((v) => v.owned)) && (selection.kind === "meta" || selection.foci.length > 0) && (
            <p role="status" className="text-sm text-muted-foreground">{t.ui.noResults}</p>
          )}
          {vessel && (
            <div className="space-y-4">
              <SlotGroup title={t.ui.normalSlots} relics={activeRelics.slice(0, 3)} colors={vessel.slots.slice(0, 3).map((c) => SLOT_COLOR[c])} hero={hero} start={0}
                partyMode={partyMode} lineValues={feedback?.lineValues} editing={editable} activeSlot={showPicker ? editing : null} onEdit={editSlot} compact={showPicker} />
              {mode === "deep" && <SlotGroup title={t.ui.deepSlots} relics={activeRelics.slice(3, 6)} colors={vessel.slots.slice(3, 6).map((c) => SLOT_COLOR[c])} hero={hero} start={3}
                partyMode={partyMode} lineValues={feedback?.lineValues} editing={editable} activeSlot={showPicker ? editing : null} onEdit={editSlot} compact={showPicker} />}
              {mode === "normal" && <p className="text-xs text-muted-foreground">{t.ui.normalOnly}</p>}
            </div>
          )}
          {summary && <BuildSummary summary={summary} ratings={ratings} />}
        </Card>

        {(feedback || build) && <Card>
          <details>
            <summary className="cursor-pointer font-medium">{selection.kind === "meta" ? t.ui.goals : t.ui.focusPoints}</summary>
            <ul className="mt-2 divide-y text-sm">
              {feedback?.detail.map((row) => <li key={row.label} className="flex items-center justify-between gap-3 py-2">
                <span>{selection.kind === "meta" ? t.effect(row.label) : t.focus(row.label)}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{row.points === undefined ? `${row.have}×` : number.format(row.points)}</span>
              </li>)}
            </ul>
            {feedback && feedback.missing.length > 0 && <p className="text-sm text-curse">{t.ui.missing} {feedback.missing.map(t.effect).join(" · ")}</p>}
            {buildText?.description && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{buildText.description}</p>}
            {!!build?.keyRelics?.length && <p className="mt-2 text-sm text-muted-foreground">
              <span className="font-medium">{t.ui.keyRelics}</span> · {build.keyRelics.map(t.relic).join(" · ")}
            </p>}
            {build?.source && <p className="mt-2 text-xs text-muted-foreground">{t.ui.source} · {build.source}</p>}
            {!!build?.sources?.length && <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
              {build.sources.map(({ title, url }) => <li key={title}>{url
                ? <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{title}</a>
                : title}</li>)}
            </ul>}
          </details>
        </Card>}
      </section>
      {showPicker && vessel && editing !== null && (
        <RelicPicker key={`${vessel.name}:${editing}`} relics={relics} vessel={vessel} slot={editing} review={review} includeKillBonuses={includeKillBonuses}
          partyMode={partyMode} onChoose={choose} onClose={closePicker} />
      )}
    </div>
  )
}

function BuildSkeleton({ deep, label }: { deep: boolean; label: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2Icon className="size-4 animate-spin text-sky-300" />{label}</p>
      {[0, ...(deep ? [1] : [])].map((group) => (
        <div key={group} className="space-y-2">
          <div className="h-4 w-28 animate-pulse rounded bg-muted/70" />
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-2 rounded-xl border bg-background/30 p-3">
                <div className="flex items-center gap-2">
                  <div className="size-9 animate-pulse rounded-lg bg-muted/70" />
                  <div className="h-4 flex-1 animate-pulse rounded bg-muted/70" />
                </div>
                <div className="h-3 w-11/12 animate-pulse rounded bg-muted/50" />
                <div className="h-3 w-4/5 animate-pulse rounded bg-muted/50" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-muted/50" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function SlotGroup({ title, relics, colors, hero, start, partyMode, lineValues, editing, activeSlot, onEdit, compact }: {
  title: string; relics: (Relic | null)[]; colors: (RelicColor | "Any")[]; hero: string; start: number
  partyMode: PartyMode
  lineValues?: Map<number, number[]>; editing: boolean; activeSlot: number | null; compact: boolean
  onEdit: (slot: number, trigger: HTMLButtonElement) => void
}) {
  const t = useT()
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className={cn("grid items-start gap-2 sm:grid-cols-2", compact ? "2xl:grid-cols-3" : "lg:grid-cols-3")}>
        {colors.map((color, i) => {
          const r = relics[i]
          const active = start + i === activeSlot
          const colorName = color === "Any" ? t.ui.anyColor : t.color(color)
          return <div key={i} className={cn("min-w-0 space-y-2 rounded-xl border bg-background/30 p-2", active && "border-sky-400/50 bg-sky-400/5")}>
            {r ? <RelicCard name={r.name} iconId={r.iconId} color={r.color} size={r.size} deep={r.deep} unique={r.kind === "UniqueRelic"}
              effects={r.effects} hero={hero} partyMode={partyMode} weak={lineValues?.get(r.handle)?.map((v) => v < DEAD_LINE)} /> : (
              <div className="flex min-h-16 items-center gap-2 px-2 text-xs text-muted-foreground">
                <RelicIcon color={color} size="large" deep={start === 3} className="size-9 opacity-50" />
                {editing ? `${t.ui.emptyEditorSlot} · ${colorName}` : t.ui.emptySlot(colorName.toLowerCase())}
              </div>
            )}
            {editing && <Button variant="outline" size="sm" className="w-full" onClick={(e) => onEdit(start + i, e.currentTarget)}
              aria-expanded={active} aria-controls={active ? "relic-picker" : undefined} aria-label={`${r ? t.ui.changeRelic : t.ui.addRelic} · ${title} ${i + 1}`}>
              {r ? <PencilIcon /> : <PlusIcon />}{r ? t.ui.changeRelic : t.ui.addRelic}
            </Button>}
          </div>
        })}
      </div>
    </div>
  )
}

