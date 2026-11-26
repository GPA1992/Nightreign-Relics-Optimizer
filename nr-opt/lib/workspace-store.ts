"use client"

import { useMemo, useSyncExternalStore } from "react"
import { type Lang } from "@/lib/i18n"
import { HEROES, type Mode, type PartyMode, type Selection, type Tuning } from "@/lib/optimizer"
import { type FocusId } from "@/lib/focus"
import { validDraft, validFoci, validPreset, validSelection, type Draft, type Preset } from "@/lib/workspace"

/** Notas personalizadas por personagem (slug do efeito → nota 0–10) e pesos do valor base. */
export type TuningSettings = { notes: Record<string, Record<string, number>>; baseWeightMeta?: number; baseWeightCustom?: number }
export type TuningPreset = { id: string; name: string; tuning: TuningSettings; savedAt: number }

export const NOTE_RANGE = [-10, 20] as const
/** Atalhos da aba Editar. Régua: nota 8 = um efeito bom (1 ponto). */
export const NOTE_PRESETS = { cancel: 0, negative: -4, veryNegative: -8 } as const
export const BASE_WEIGHT_RANGE = [0, 3] as const

const clamp = (value: unknown, [min, max]: readonly [number, number]) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : undefined

export function validTuning(value: unknown): TuningSettings {
  const raw = (value && typeof value === "object" ? value : {}) as Partial<TuningSettings>
  const notes: TuningSettings["notes"] = {}
  for (const hero of HEROES) {
    const entries = Object.entries(raw.notes?.[hero] ?? {}).flatMap(([slug, note]) => {
      const v = clamp(note, NOTE_RANGE)
      return v === undefined ? [] : [[slug, v] as const]
    })
    if (entries.length) notes[hero] = Object.fromEntries(entries)
  }
  return { notes, baseWeightMeta: clamp(raw.baseWeightMeta, BASE_WEIGHT_RANGE), baseWeightCustom: clamp(raw.baseWeightCustom, BASE_WEIGHT_RANGE) }
}

/** Ajustes já resolvidos para um personagem, no formato que o otimizador recebe. */
export function tuningFor(tuning: TuningSettings, hero: string): Tuning {
  return { notes: tuning.notes[hero], baseWeightMeta: tuning.baseWeightMeta, baseWeightCustom: tuning.baseWeightCustom }
}

/** Mesmo conteúdo, independente da ordem em que as notas foram editadas. */
export function sameTuning(a: TuningSettings, b: TuningSettings) {
  const canon = (t: TuningSettings) => JSON.stringify([
    t.baseWeightMeta ?? null, t.baseWeightCustom ?? null,
    Object.keys(t.notes).sort().map((hero) => [hero, Object.entries(t.notes[hero]).sort(([x], [y]) => x.localeCompare(y))]),
  ])
  return canon(a) === canon(b)
}

/** Quantos ajustes valem: de todos os personagens, ou só os que afetam `hero` (notas dele + percentuais globais). */
export const tuningSize = (tuning: TuningSettings, hero?: string) =>
  (hero ? Object.keys(tuning.notes[hero] ?? {}).length : Object.values(tuning.notes).reduce((sum, notes) => sum + Object.keys(notes).length, 0))
  + Number(tuning.baseWeightMeta !== undefined) + Number(tuning.baseWeightCustom !== undefined)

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
  tuning: TuningSettings
  tuningPresets: TuningPreset[]
  /** predefinição escolhida por último (a que "Salvar aqui" atualiza) */
  activeTuningPreset?: string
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
    tuning: validTuning(s.tuning),
    tuningPresets: Array.isArray(s.tuningPresets)
      ? s.tuningPresets.flatMap((p) => p && typeof p.id === "string" && typeof p.name === "string"
        ? [{ id: p.id, name: p.name.slice(0, 80), tuning: validTuning(p.tuning), savedAt: Number(p.savedAt) || 0 }] : [])
      : [],
    activeTuningPreset: typeof s.activeTuningPreset === "string" && Array.isArray(s.tuningPresets)
      && s.tuningPresets.some((p) => p?.id === s.activeTuningPreset) ? s.activeTuningPreset : undefined,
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
