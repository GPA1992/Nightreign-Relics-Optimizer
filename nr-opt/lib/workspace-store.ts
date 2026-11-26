"use client"

import { useMemo, useSyncExternalStore } from "react"
import { type Lang } from "@/lib/i18n"
import { HEROES, type Mode, type PartyMode, type Selection } from "@/lib/optimizer"
import { type FocusId } from "@/lib/focus"
import { validDraft, validFoci, validPreset, validSelection, type Draft, type Preset } from "@/lib/workspace"

type Prefs = {
  hero: string
  mode: Mode
  partyMode: PartyMode
  includeKillBonuses: boolean
  ownedVesselsOnly: boolean
  showPresets: boolean
  lang: Lang
  sel: Record<string, Selection>
  foci: FocusId[]
  drafts: Record<string, Draft>
  saved: Preset[]
}

const STORAGE_KEY = "nr-opt"
const listeners = new Set<() => void>()
let fallback: string | null = null

const readServer = () => null
function read() {
  if (fallback !== null) return fallback
  try { return localStorage.getItem(STORAGE_KEY) } catch { return null }
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => { if (!event.key || event.key === STORAGE_KEY) listener() }
  listeners.add(listener)
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

function parse(raw: string | null): Prefs {
  let s: Partial<Prefs> = {}
  try { s = JSON.parse(raw ?? "{}") ?? {} } catch {}
  const sel: Prefs["sel"] = {}
  const drafts: Prefs["drafts"] = {}
  for (const hero of HEROES) {
    const selection = validSelection(s.sel?.[hero], hero)
    if (selection) sel[hero] = selection
    const draft = validDraft(s.drafts?.[hero], hero)
    if (draft) drafts[hero] = draft
  }
  const foci = validFoci(s.foci)
  return {
    hero: HEROES.find((hero) => hero === s.hero) ?? HEROES[0],
    mode: s.mode === "deep" ? "deep" : "normal",
    partyMode: s.partyMode === "solo" ? "solo" : "trio",
    includeKillBonuses: s.includeKillBonuses !== false,
    ownedVesselsOnly: s.ownedVesselsOnly === true,
    showPresets: s.showPresets !== false,
    lang: s.lang === "en" ? "en" : "pt",
    sel,
    foci: foci.length ? foci : ["damage"],
    drafts,
    saved: Array.isArray(s.saved) ? s.saved.map(validPreset).filter((p): p is Preset => !!p) : [],
  }
}

export function useWorkspace() {
  const raw = useSyncExternalStore(subscribe, read, readServer)
  return useMemo(() => parse(raw), [raw])
}

export function updateWorkspace(update: (prefs: Prefs) => Prefs) {
  const raw = JSON.stringify(update(parse(read())))
  let persisted = true
  try {
    localStorage.setItem(STORAGE_KEY, raw)
    fallback = null
  } catch {
    fallback = raw
    persisted = false
  }
  listeners.forEach((listener) => listener())
  return persisted
}
