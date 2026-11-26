"use client"

import { useMemo, useRef, useState } from "react"
import { PanelRightCloseIcon, PanelRightOpenIcon, PlusIcon } from "lucide-react"
import { BuildPanel, defaultSelection, FocusPicker } from "@/components/build-panel"
import { PresetLibrary } from "@/components/preset-library"
import { Button } from "@/components/ui/button"
import { useT } from "@/lib/i18n"
import { type FocusId } from "@/lib/focus"
import { vesselsFor, type MetaBuild } from "@/lib/optimizer"
import { useSave } from "@/lib/save-store"
import { type Draft, type Preset } from "@/lib/workspace"
import { tuningFor, tuningSize, updateWorkspace, useWorkspace } from "@/lib/workspace-store"
import { cn } from "@/lib/utils"

export function OptimizerApp() {
  const t = useT()
  const prefs = useWorkspace()
  const { snapshot, inventory, loading } = useSave()
  const [creating, setCreating] = useState<FocusId[] | null>(null)
  const [viewRevision, setViewRevision] = useState(0)
  const buildRef = useRef<HTMLDivElement>(null)
  const { hero, mode, saved, showPresets } = prefs
  const selection = prefs.sel[hero] ?? defaultSelection(hero, mode)
  const draft = prefs.drafts[hero]
  // notas personalizadas de /pesos; a string mantém a mesma referência enquanto nada muda
  const tuningKey = JSON.stringify(tuningFor(prefs.tuning, hero))
  const tuning = useMemo(() => JSON.parse(tuningKey) as ReturnType<typeof tuningFor>, [tuningKey])
  const customWeights = tuningSize(prefs.tuning, hero)

  const revealBuild = (keepCreatorOpen = false) => {
    setViewRevision((revision) => revision + 1)
    if (keepCreatorOpen) return
    setCreating(null)
    if (window.matchMedia("(max-width: 1279px)").matches) {
      requestAnimationFrame(() => buildRef.current?.scrollIntoView({ block: "start" }))
    }
  }

  const setDraft = (next?: Draft) => updateWorkspace((current) => {
    const drafts = { ...current.drafts }
    if (next) drafts[hero] = next
    else delete drafts[hero]
    return { ...current, drafts }
  })

  const openPreset = (preset: Preset) => {
    updateWorkspace((current) => {
      const currentSelection = current.sel[preset.hero]
      const selection = preset.selection ?? (currentSelection?.kind === "custom" && !currentSelection.foci.length ? defaultSelection(preset.hero, preset.mode) : currentSelection)
      return {
        ...current,
        hero: preset.hero,
        mode: preset.mode,
        sel: selection ? { ...current.sel, [preset.hero]: selection } : current.sel,
        drafts: { ...current.drafts, [preset.hero]: {
          name: preset.name, handles: preset.handles, vessel: preset.vessel, readOnly: true,
          savedId: preset.sourceId === preset.id ? undefined : preset.id,
          sourceId: preset.sourceId,
        } },
      }
    })
    revealBuild()
  }

  const openMeta = (build: MetaBuild) => {
    updateWorkspace((current) => {
      const drafts = { ...current.drafts }
      delete drafts[hero]
      return {
        ...current,
        mode: build.modes.includes(current.mode) ? current.mode : build.modes[0] ?? current.mode,
        sel: { ...current.sel, [hero]: { kind: "meta", buildId: build.id } },
        drafts,
      }
    })
    revealBuild()
  }

  const create = (empty: boolean) => {
    if (!creating?.length) return
    const vessels = vesselsFor(hero, inventory.ownedVessels)
    const vessel = vessels.find((v) => v.owned) ?? vessels[0]
    if (empty && !vessel) return
    updateWorkspace((current) => {
      const drafts = { ...current.drafts }
      if (empty) drafts[hero] = { name: "", vessel: vessel.name, handles: Array(6).fill(null) }
      else delete drafts[hero]
      return { ...current, foci: creating, sel: { ...current.sel, [hero]: { kind: "custom", foci: creating } }, drafts }
    })
    revealBuild(empty)
  }

  const save = (next: Draft, copy: boolean) => {
    const id = !copy && next.savedId && saved.some((p) => p.id === next.savedId)
      ? next.savedId : crypto.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const preset = { ...next, name: next.name.trim(), savedId: id, id, hero, mode, selection }
    return updateWorkspace((current) => ({
      ...current,
      drafts: { ...current.drafts, [hero]: preset },
      saved: [preset, ...current.saved.filter((p) => p.id !== id)],
    }))
  }

  const creationControls = (
    <div className="space-y-3">
      <Button onClick={() => setCreating(creating ? null : prefs.foci)} aria-expanded={!!creating} aria-controls={creating ? "create-build" : undefined}>
        <PlusIcon />{t.ui.createBuild}
      </Button>
      {creating && (
        <form id="create-build" aria-labelledby="create-build-title" onSubmit={(e) => { e.preventDefault(); create(false) }}
          className="space-y-4 rounded-2xl border border-sky-400/25 bg-card/60 p-4 sm:p-5">
          <h2 id="create-build-title" className="font-semibold">{t.ui.customTab} · {t.hero(hero)}</h2>
          <FocusPicker foci={creating} onChange={setCreating} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!creating.length}>{t.ui.generateBuild}</Button>
            <Button type="button" variant="outline" onClick={() => create(true)} disabled={!creating.length}>{t.ui.newBuild}</Button>
            <Button type="button" variant="ghost" onClick={() => setCreating(null)}>{t.ui.cancelCreate}</Button>
          </div>
        </form>
      )}
    </div>
  )

  return (
    <main id="build-workspace" className="mx-auto w-full max-w-[1920px] px-4 py-5 sm:px-7 sm:py-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.ui.workspace}</h1>
          {customWeights > 0 && <p className="mt-1 inline-flex rounded-full border border-amber-300/30 bg-amber-300/10 px-2 py-0.5 text-xs text-amber-200">
            {t.lang === "pt" ? `Pesos personalizados ativos para ${t.hero(hero)} (${customWeights})` : `Custom weights active for ${t.hero(hero)} (${customWeights})`}
          </p>}
          <p className="mt-1 text-sm text-muted-foreground">{snapshot ? `${snapshot.character} · ${inventory.relics.length} ${t.ui.relics}` : loading ? t.ui.loadingSave : t.ui.importSaveHint}</p>
        </div>
        <Button type="button" variant="outline" size="sm" aria-expanded={showPresets} aria-controls={showPresets ? "preset-library" : undefined}
          onClick={() => updateWorkspace((current) => ({ ...current, showPresets: !current.showPresets }))}>
          {showPresets ? <PanelRightCloseIcon /> : <PanelRightOpenIcon />}
          {showPresets ? t.ui.hidePresets : t.ui.showPresets}
        </Button>
      </div>
      <div className={cn("grid items-start gap-5", showPresets && "xl:grid-cols-[minmax(0,1fr)_18.5rem]")}>
        <div ref={buildRef} className="min-w-0 scroll-mt-32 xl:scroll-mt-24">
          <BuildPanel key={`${hero}:${viewRevision}`} hero={hero} mode={mode} selection={selection} draft={draft}
            partyMode={prefs.partyMode}
            onPartyMode={(partyMode) => updateWorkspace((p) => ({ ...p, partyMode }))}
            includeKillBonuses={prefs.includeKillBonuses}
            onIncludeKillBonuses={(includeKillBonuses) => updateWorkspace((p) => ({ ...p, includeKillBonuses }))}
            ownedVesselsOnly={prefs.ownedVesselsOnly}
            onOwnedVesselsOnly={(ownedVesselsOnly) => updateWorkspace((p) => ({ ...p, ownedVesselsOnly }))}
            onHero={(hero) => updateWorkspace((p) => ({ ...p, hero }))}
            onMode={(mode) => updateWorkspace((p) => ({ ...p, mode }))}
            onDraft={setDraft} onSave={save} creationControls={creationControls} tuning={tuning} />
        </div>
        {showPresets && <PresetLibrary hero={hero} saved={saved} includeKillBonuses={prefs.includeKillBonuses} ownedVesselsOnly={prefs.ownedVesselsOnly} partyMode={prefs.partyMode} tuning={tuning}
          activePreset={draft?.savedId ?? draft?.sourceId}
          activeMeta={!draft?.savedId && !draft?.sourceId && selection.kind === "meta" ? selection.buildId : undefined}
          onPreset={openPreset} onMeta={openMeta} />}
      </div>
    </main>
  )
}
