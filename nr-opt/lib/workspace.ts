import { buildById, HEROES, heroName, vesselsFor, type Mode, type Selection, type Vessel } from "@/lib/optimizer"
import { FOCUS_BY_ID, type FocusId } from "@/lib/focus"
import { type Relic, type SaveHeader } from "@/lib/relics"

export type Draft = { vessel: string; handles: (number | null)[]; name: string; savedId?: string; sourceId?: string; readOnly?: boolean }
export type Preset = Draft & { id: string; hero: string; mode: Mode; selection?: Selection }

type RelicsByHandle = ReadonlyMap<number, Relic>

export function fitsSlot(relic: Relic, vessel: Vessel, slot: number) {
  const color = vessel.slots[slot]
  return relic.deep === (slot >= 3) && (color === 0 || relic.colorId === color)
}

export function relicsFor(draft: Draft, byHandle: RelicsByHandle, vessel?: Vessel): (Relic | null)[] {
  return Array.from({ length: 6 }, (_, i) => {
    const relic = byHandle.get(draft.handles[i] ?? 0)
    return relic && (!vessel || fitsSlot(relic, vessel, i)) ? relic : null
  })
}

/** Ao mudar de cálice, retém o máximo possível, preferindo as posições atuais. */
export function moveToVessel(draft: Draft, vessel: Vessel, byHandle: RelicsByHandle): Draft {
  const relics = relicsFor(draft, byHandle)
  const handles: Draft["handles"] = new Array(6).fill(null)
  for (const start of [0, 3]) {
    const candidates = relics.slice(start, start + 3)
    const used = new Set<number>()
    const slots: Draft["handles"] = new Array(3).fill(null)
    let best = -1
    const assign = (i: number, score: number) => {
      if (i === 3) {
        if (score > best) {
          best = score
          handles.splice(start, 3, ...slots)
        }
        return
      }
      candidates.forEach((r, j) => {
        if (!r || used.has(r.handle) || !fitsSlot(r, vessel, start + i)) return
        slots[i] = r.handle
        used.add(r.handle)
        assign(i + 1, score + 4 + Number(i === j))
        used.delete(r.handle)
      })
      slots[i] = null
      assign(i + 1, score)
    }
    assign(0, 0)
  }
  return { ...draft, vessel: vessel.name, handles }
}

export function validFoci(value: unknown): FocusId[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((id): id is FocusId => typeof id === "string" && Object.hasOwn(FOCUS_BY_ID, id)))]
    : []
}

export function validSelection(value: unknown, hero: string): Selection | undefined {
  const sel = value as Partial<Selection> | null
  if (sel?.kind === "custom") return { kind: "custom", foci: validFoci(sel.foci) }
  if (sel?.kind !== "meta" || typeof sel.buildId !== "string") return
  const build = buildById(sel.buildId)
  if (build && (!build.nightfarers.length || build.nightfarers.some((id) => heroName(id) === hero))) {
    return { kind: "meta", buildId: build.id }
  }
}

export function validDraft(value: unknown, hero: string): Draft | undefined {
  const d = value as Partial<Draft> | null
  const vessel = vesselsFor(hero).find((v) => v.name === d?.vessel)
  if (!vessel || !d || !Array.isArray(d.handles)) return
  const savedHandles = d.handles
  const seen = new Set<number>()
  const handles = Array.from({ length: 6 }, (_, slot) => {
    const handle = savedHandles[slot]
    if (typeof handle !== "number" || !Number.isInteger(handle) || handle <= 0 || handle > 0xffffffff || seen.has(handle)) return null
    seen.add(handle)
    return handle
  })
  return {
    vessel: vessel.name,
    name: typeof d.name === "string" ? d.name.slice(0, 80) : "",
    handles,
    savedId: typeof d.savedId === "string" ? d.savedId : undefined,
    sourceId: typeof d.sourceId === "string" ? d.sourceId : undefined,
    readOnly: d.readOnly === true ? true : undefined,
  }
}

export function validPreset(value: unknown): Preset | undefined {
  const p = value as Partial<Preset> | null
  if (!p || typeof p.id !== "string" || !p.hero || !HEROES.includes(p.hero)) return
  const draft = validDraft(p, p.hero)
  if (!draft) return
  return { ...draft, id: p.id, hero: p.hero, mode: p.mode === "deep" ? "deep" : "normal", selection: validSelection(p.selection, p.hero) }
}

export function gamePresetsFor(save?: SaveHeader | null): Preset[] {
  return save?.presets.flatMap((p, i): Preset[] => {
    const hero = heroName(p.hero)
    if (!hero || !p.vessel || !p.relics) return []
    const id = `game-${i}`
    const draft = validDraft({ vessel: p.vessel, handles: p.relics, name: p.name, sourceId: id }, hero)
    if (!draft) return []
    return [{ ...draft, id, hero, mode: p.relics.slice(3).some(Boolean) ? "deep" : "normal" }]
  }) ?? []
}
