/**
 * Otimizador de relíquias (roda no navegador).
 *
 * PONTUAÇÃO — cada efeito ativo vale:
 *   foco   : quanto ele serve aos focos escolhidos (build personalizada) ou aos objetivos do build de meta
 *   base   : quanto ele vale para o personagem em geral (lib/value.ts), para que as linhas secundárias
 *            da relíquia também contem (ex.: no Wylder, +2 Força vale; +2 dano de raio quase nada)
 * menos:
 *   maldições    : custo pelo tier da comunidade + o que elas tiram em números (ex.: −3 Força)
 * Cópias de um efeito que não empilha não somam; cópias que empilham valem 60% a partir da 2ª.
 *
 * BUSCA — exaustiva com poda (branch & bound):
 *   percorre os slots de cada cálice, cortando ramos quando o teto da pontuação já está abaixo
 *   da última opção do ranking. O teto ignora mínimos e valores negativos de efeitos repetíveis.
 */
import optimizerRaw from "@/data/optimizer.json"
import { FOCUS_BY_ID, focusPoints, situationalFactor, type FocusId } from "@/lib/focus"
import { SLOT_COLOR, type Relic, type RelicColor, type ScoringInventory } from "@/lib/relics"
import { baseValue, curseBaseValue, profileOf } from "@/lib/value"

export type Mode = "normal" | "deep"
export type PartyMode = "solo" | "trio"
export type EffectOptions = { includeKillBonuses?: boolean; partyMode?: PartyMode }

type EffMeta = { slug: string; name: string; nf: number | null; stacks: boolean; group?: string | null; level?: number | null }
type Goal = { slug: string; min: number; max: number; priority: "high" | "normal" | "low"; alternatives?: string[]; note?: string }

export type MetaBuild = {
  id: string
  name: string
  tagline?: string | null
  description?: string | null
  nightfarers: number[]
  signature: boolean
  researched?: boolean
  modes: Mode[]
  kind: string
  cursePenalty: "none" | "mild" | "strong"
  goals: Goal[]
  characterGoals: Record<string, Goal[]>
  keyRelics?: string[]
  curseExceptions?: string[]
  source?: string
  sources?: { title: string; url: string | null }[]
}

export type Vessel = { name: string; slots: number[]; owned: boolean }
type Hero = { id: number; name: string; vessels: Omit<Vessel, "owned">[] }

type OptimizerFile = {
  effects: Record<string, EffMeta>
  heroes: Hero[]
  curseTiers: Record<string, string>
  builds: MetaBuild[]
  weights: Record<string, Record<string, number>>
  weightMagnitudes?: Record<string, Record<string, number>>
  characterCurseExceptions?: Record<string, string[]>
  deepOnly: string[]
}

const D = optimizerRaw as unknown as OptimizerFile
const EFF = new Map<number, EffMeta>(Object.entries(D.effects).map(([k, v]) => [Number(k), v]))
const SLUG = new Map<string, number>(Object.entries(D.effects).map(([k, v]) => [v.slug, Number(k)]))
const KILL_BONUSES = new Set([
  SLUG.get("attackPowerUpAfterDefeatingANightInvader"),
  SLUG.get("attackPowerPermanentlyIncreasedForEachEvergaolPrisonerDefeated"),
])
const TRIO_EFFECTS = new Set([
  "guardianDamageNegationForAlliesImproved",
  "guardianRestoresAlliesHPWhenCharacterSkillUsed",
  "guardianSlowlyRestoresNearbyAlliesHP",
  "guardianCharacterSkillBoostsDamageNegationOfNearbyAllies",
  "revenantExpendOwnHPToFullyHealNearbyAllies",
  "attackBoostFromNearbyAllies",
  "defeatingEnemiesRestoresHPForAlliesButNotForSelf",
  "flaskAlsoHealsAllies",
  "itemsConferEffectToAllNearbyAllies",
  "raisedStaminaRecoveryForNearbyAlliesButNotForSelf",
  "scholarAlliesTargetedByCharacterSkillGainBoostedAttack",
  "undertakerContactWithAlliesRestoresTheirHpWhileUltimateArtIsActivated",
].map((slug) => SLUG.get(slug)))

export const isKillBonus = (key: number) => KILL_BONUSES.has(key)
export const needsTrio = (key: number) => TRIO_EFFECTS.has(key)

function isEffectIgnored(key: number, { includeKillBonuses, partyMode }: EffectOptions) {
  return (includeKillBonuses === false && isKillBonus(key)) || (partyMode === "solo" && needsTrio(key))
}

export const HEROES = D.heroes.map((h) => h.name)
export const heroId = (name: string) => D.heroes.find((h) => h.name === name)!.id
export const heroName = (id: number) => D.heroes.find((h) => h.id === id)?.name
export function vesselsFor(hero: string, ownedVessels: string[] = []): Vessel[] {
  const owned = new Set(ownedVessels)
  return D.heroes.find((h) => h.name === hero)?.vessels.map((vessel) => ({ ...vessel, owned: owned.has(vessel.name) })) ?? []
}

/** Builds de meta do personagem (específicos primeiro, genéricos depois). */
export function buildsFor(hero: string): { own: MetaBuild[]; generic: MetaBuild[] } {
  const id = heroId(hero)
  const own = D.builds.filter((b) => b.nightfarers.length === 1 && b.nightfarers[0] === id)
  const generic = D.builds.filter((b) => !own.includes(b) && (b.nightfarers.length === 0 || b.nightfarers.includes(id)))
  own.sort((a, b) => Number(!!b.researched) - Number(!!a.researched) || Number(b.signature) - Number(a.signature))
  return { own, generic }
}

export const buildById = (id: string) => D.builds.find((b) => b.id === id)

/* ---------- constantes ---------- */

const PRIORITY_W = { high: 2, normal: 1, low: 0.5 }
const CURSE_MULT = { none: 0, mild: 0.5, strong: 1 }
// "once": a primeira custa pouco, repetir custa caro. "never": proibida.
const CURSE_COST: Record<string, number> = { free: 0.15, unknown: 0.6, painful: 1, once: 0.5, avoid: 2 }
const EXTRA_STACK = 0.6
const ALT_FACTOR = 0.6
const CONDITIONAL = 0.75
/** o melhor efeito que você tem para um foco vale isto */
const FOCUS_SCALE = 3
/** peso do valor base: build personalizada / build de meta */
const BASE_W_CUSTOM = 0.6
const BASE_W_META = 0.35
/** abaixo disto (em pontos) a linha conta como morta */
export const DEAD_LINE = 0.12

const curseTier = (key: number) => D.curseTiers[String(key)] ?? "unknown"
const stripHero = (s: string) => s.replace(/^\[\w+\]\s*/, "")

function curseExceptions(nf: number, buildExceptions: string[] = []) {
  const slugs = [...(D.characterCurseExceptions?.[String(nf)] ?? []), ...buildExceptions]
  return new Set(slugs.map((slug) => SLUG.get(slug)).filter((key): key is number => key != null))
}

/* ---------- efeitos ativos (usado também pelo resumo) ---------- */

export type ActiveEffect = { relic: Relic; effect: Relic["effects"][number]; meta: EffMeta | undefined }

/** Efeitos que valem para o personagem (efeitos de outro personagem não fazem nada). */
export function activeEffects(relics: Relic[], nf: number, options: EffectOptions = {}): ActiveEffect[] {
  const out: ActiveEffect[] = []
  for (const relic of relics)
    for (const effect of relic.effects) {
      const meta = EFF.get(effect.key)
      if (meta?.nf != null && meta.nf !== nf) continue
      if (isEffectIgnored(effect.key, options)) continue
      out.push({ relic, effect, meta })
    }
  return out
}

/** Cópias de um efeito que não empilha consigo mesmo contam uma vez só. */
export function dedupeStacking(list: ActiveEffect[]): ActiveEffect[] {
  const seen = new Set<number>()
  return list.filter((a) => {
    if (a.meta?.stacks) return true
    if (seen.has(a.effect.key)) return false
    seen.add(a.effect.key)
    return true
  })
}

/* ---------- modelo de pontuação ---------- */

/** Uma linha de efeito já avaliada. */
type Item = {
  id: string
  line: number
  stacks: boolean
  value: number
  curse?: boolean
  /** contribuição por foco (só build personalizada, para o detalhe) */
  parts?: number[]
  /** objetivos do build de meta que esta linha cumpre / cumpre como alternativa */
  goals?: number[]
  alts?: number[]
}

/** Uma relíquia já avaliada para o personagem + build. */
type Prepared = {
  relic: Relic
  items: Item[]
  curses: { key: number; line: number }[]
  /** Limite superior da contribuição isolada para a pontuação. */
  gain: number
  /** valor de cada linha, na ordem de relic.effects (null = linha morta / outro personagem) */
  lineValues: number[]
}

type ModelGoal = { label: string; w: number; min: number; max: number }

type Model = {
  nf: number
  mode: Mode
  effectOptions: EffectOptions
  goals: ModelGoal[]
  partLabels: string[]
  curseMult: number
  exceptions: Set<number>
  situationalFoci: FocusId[]
  missing: string[]
  prepare(r: Relic, allowExcluded?: boolean): Prepared | null
}

function matches(goal: EffMeta & { key: number }, key: number) {
  if (goal.key === key) return true
  const e = EFF.get(key)
  return !!(goal.group && e?.group === goal.group && (goal.level ?? 0) <= (e.level ?? -1))
}

const banned = (r: Relic, keys: Set<number>, exceptions: Set<number>) =>
  r.effects.some(
    (e) =>
      keys.has(e.key) ||
      (e.curseKey != null && (keys.has(e.curseKey) || (curseTier(e.curseKey) === "never" && !exceptions.has(e.curseKey))))
  )

/** Avalia as linhas de uma relíquia: valor de cada efeito + o que a maldição tira. */
function prepareLines(
  m: Model,
  r: Relic,
  hero: string,
  foci: FocusId[],
  extra: (e: Relic["effects"][number], meta: EffMeta | undefined) => { value: number; parts?: number[]; goals?: number[]; alts?: number[] },
  baseW: number
): Prepared {
  const items: Item[] = []
  const curses: Prepared["curses"] = []
  const lineValues: number[] = []
  r.effects.forEach((e, i) => {
    const meta = EFF.get(e.key)
    const otherHero = meta?.nf != null && meta.nf !== m.nf
    const deepOnlyInNormal = m.mode === "normal" && !!meta && D.deepOnly.includes(meta.slug)
    const ignored = isEffectIgnored(e.key, m.effectOptions)
    let value = 0
    let useful = 0
    if (!ignored && !otherHero && !deepOnlyInNormal) {
      const x = extra(e, meta)
      const weight = meta && D.weights[String(m.nf)]?.[meta.slug]
      const reference = meta && D.weightMagnitudes?.[meta.slug]
      const magnitude = e.stats.find(([key, amount]) => reference?.[key] && amount !== 0)
      // Um peso de pesquisa 8 equivale a um bom efeito na escala do valor base.
      const factor = magnitude ? Math.abs(magnitude[1]) / (reference?.[magnitude[0]] ?? 1) : 1
      const researchValue = weight === undefined ? undefined : weight / 8 * factor
      value = x.value + baseW * baseValue(e.name, e.stats, e.conditional, hero, !!e.hero, m.situationalFoci, researchValue)
      items.push({ id: meta?.slug ?? `k${e.key}`, line: i, stacks: !!meta?.stacks, value, parts: x.parts, goals: x.goals, alts: x.alts })
      // linha que cumpre um objetivo do build de meta é aproveitada, mesmo com valor base baixo
      useful = x.goals?.length ? 1 : x.alts?.length ? ALT_FACTOR : 0
    }
    lineValues.push(Math.max(value, useful))
    if (e.curseKey != null) {
      curses.push({ key: e.curseKey, line: i })
      // números da maldição (ex.: −3 Força) — nunca deduplica, cada maldição pesa
      const parts = foci.map((f) => focusPoints(FOCUS_BY_ID[f], e.curse ?? "", e.curseStats) * (normOf(m, f) ?? 0))
      const value = parts.reduce((sum, part) => sum + part, baseW * curseBaseValue(e.curseStats, hero))
      if (value !== 0 || parts.some(Boolean)) items.push({ id: `curse${r.handle}:${i}`, line: i, stacks: true, value, parts, curse: true })
    }
  })
  const p: Prepared = { relic: r, items, curses, gain: 0, lineValues }
  p.gain = evaluate(m, [p], false).total
  return p
}

// normalização dos focos (guardada no modelo personalizado)
const NORM = new WeakMap<Model, Map<FocusId, number>>()
const normOf = (m: Model, f: FocusId) => NORM.get(m)?.get(f)

function curseCost(m: Model, ps: Prepared[]): number {
  let cost = 0
  const seenOnce = new Set<number>()
  for (const p of ps)
    for (const { key: k } of p.curses) {
      if (m.exceptions.has(k)) continue
      const tier = curseTier(k)
      if (tier === "once") {
        cost += seenOnce.has(k) ? CURSE_COST.avoid : CURSE_COST.once
        seenOnce.add(k)
      } else cost += CURSE_COST[tier] ?? CURSE_COST.unknown
    }
  return cost * m.curseMult
}

/** Pontua uma combinação. Para o teto da poda, ignora mínimos e efeitos de valor negativo. */
function evaluate(m: Model, ps: Prepared[], penalties: boolean) {
  const counts = new Map<string, number>()
  const hits = new Array<number>(m.goals.length).fill(0)
  const alt = new Array<boolean>(m.goals.length).fill(false)
  const parts = new Array<number>(m.partLabels.length).fill(0)
  let total = 0
  // A ordem de encaixe nos slots não altera qual cópia do efeito recebe peso integral.
  for (const p of [...ps].sort((a, b) => a.relic.handle - b.relic.handle)) {
    for (const it of p.items) {
      const n = counts.get(it.id) ?? 0
      counts.set(it.id, n + 1)
      if (n > 0 && !it.stacks) continue
      const mult = n === 0 ? 1 : EXTRA_STACK
      total += (penalties || it.curse ? it.value : Math.max(0, it.value)) * mult
      if (it.parts) it.parts.forEach((v, i) => (parts[i] += v * mult))
      if (it.goals) for (const g of it.goals) hits[g]++
      if (it.alts) for (const g of it.alts) alt[g] = true
    }
  }
  m.goals.forEach((g, i) => {
    const n = Math.min(hits[i], g.max)
    if (n) total += g.w * (1 + EXTRA_STACK * (n - 1))
    else if (alt[i]) total += g.w * ALT_FACTOR
    if (penalties && g.min && n < g.min) total -= g.w
  })
  total -= curseCost(m, ps)
  return { total, hits, parts }
}

function metaModel(build: MetaBuild, hero: string, mode: Mode, pool: Relic[], effectOptions: EffectOptions): Model {
  const nf = heroId(hero)
  const m: Model = {
    nf,
    mode,
    effectOptions,
    goals: [],
    partLabels: [],
    curseMult: CURSE_MULT[build.cursePenalty] ?? 0.5,
    exceptions: curseExceptions(nf, build.curseExceptions),
    situationalFoci: build.id === "raider-dregs-rot" ? ["rot", "poison"] : [],
    missing: [],
    prepare: () => null,
  }
  const withKey = (slug: string) => {
    const key = SLUG.get(slug)
    return key == null || isEffectIgnored(key, effectOptions) ? null : { ...EFF.get(key)!, key }
  }
  const owned = (g: EffMeta & { key: number }) => pool.some((r) => r.effects.some((e) => !isEffectIgnored(e.key, effectOptions) && matches(g, e.key)))
  const resolved: { main: EffMeta & { key: number }; alts: (EffMeta & { key: number })[] }[] = []
  const bannedKeys = new Set<number>()
  for (const g of [...build.goals, ...(build.characterGoals[String(nf)] ?? [])]) {
    const e = withKey(g.slug)
    if (!e) continue
    if (g.max === 0) {
      for (const key of EFF.keys()) if (matches(e, key)) bannedKeys.add(key)
      continue
    }
    if (mode === "normal" && D.deepOnly.includes(g.slug)) continue
    const alts = (g.alternatives ?? []).map(withKey).filter((a): a is NonNullable<typeof a> => !!a && owned(a))
    const main = owned(e) ? e : alts.shift()
    if (!main) {
      m.missing.push(e.name)
      continue
    }
    resolved.push({ main, alts })
    m.goals.push({ label: main.name, w: PRIORITY_W[g.priority] ?? 1, min: g.min, max: g.max })
  }
  if (build.id === "raider-dregs-rot") {
    const combinedResistance = SLUG.get("improvedPoisonRotResistance")
    if (combinedResistance != null) bannedKeys.add(combinedResistance)
  }
  m.prepare = (r, allowExcluded) => {
    if (!allowExcluded && banned(r, bannedKeys, m.exceptions)) return null
    return prepareLines(
      m,
      r,
      hero,
      [],
      (e) => ({
        value: 0,
        goals: resolved.flatMap((g, i) => (matches(g.main, e.key) ? [i] : [])),
        alts: resolved.flatMap((g, i) => (g.alts.some((a) => matches(a, e.key)) ? [i] : [])),
      }),
      BASE_W_META
    )
  }
  return m
}

function focusModel(foci: FocusId[], hero: string, mode: Mode, pool: Relic[], effectOptions: EffectOptions): Model {
  const nf = heroId(hero)
  const profile = profileOf(hero)
  const m: Model = {
    nf,
    mode,
    effectOptions,
    goals: [],
    partLabels: [...foci],
    curseMult: 1,
    exceptions: curseExceptions(nf),
    situationalFoci: foci,
    missing: [],
    prepare: () => null,
  }
  const raw = (f: FocusId, e: Relic["effects"][number]) =>
    focusPoints(FOCUS_BY_ID[f], e.name, e.stats) * situationalFactor(stripHero(e.name), foci, profile) * (e.conditional ? CONDITIONAL : 1)

  // normaliza cada foco: o melhor efeito que você tem para ele vale FOCUS_SCALE
  // (senão um foco com números grandes, como dano, engoliria outro, como sangramento)
  const norm = new Map<FocusId, number>()
  const effects = activeEffects(pool, nf, effectOptions)
  for (const f of foci) {
    let best = 0
    for (const a of effects) best = Math.max(best, raw(f, a.effect))
    norm.set(f, best > 0 ? FOCUS_SCALE / best : 0)
  }
  NORM.set(m, norm)

  const bannedKeys = new Set<number>()
  m.prepare = (r, allowExcluded) => {
    if (!allowExcluded && banned(r, bannedKeys, m.exceptions)) return null
    return prepareLines(
      m,
      r,
      hero,
      foci,
      (e) => {
        const parts = foci.map((f) => raw(f, e) * norm.get(f)!)
        return { value: parts.reduce((a, b) => a + b, 0), parts }
      },
      BASE_W_CUSTOM
    )
  }
  return m
}

/* ---------- busca ---------- */

export type DetailRow = { label: string; have: number; max?: number; points?: number }

export type Result = {
  score: number
  vessel: string
  vesselOwned: boolean
  slotColors: (RelicColor | "Any")[]
  relics: (Relic | null)[]
  /** valor de cada linha de cada relíquia, para mostrar o aproveitamento */
  lineValues: Map<number, number[]>
  detail: DetailRow[]
  missing: string[]
}

export type Selection = { kind: "meta"; buildId: string } | { kind: "custom"; foci: FocusId[] }

function scoringDetail(m: Model, ev: ReturnType<typeof evaluate>): DetailRow[] {
  return m.partLabels.length
    ? m.partLabels.map((label, i) => ({ label, have: 0, points: Math.round(ev.parts[i] * 10) / 10 }))
    : m.goals.map((g, i) => ({ label: g.label, have: Math.min(ev.hits[i], g.max), max: g.max }))
}

export type ScoringOptions = EffectOptions & { inventory?: ScoringInventory; ownedVesselsOnly?: boolean }

function relicPool(mode: Mode, inventory?: ScoringInventory) {
  const relics = inventory?.relics ?? []
  return mode === "deep" ? relics : relics.filter((r) => !r.deep)
}

function modelFor(hero: string, mode: Mode, sel: Selection, { inventory, ...effects }: ScoringOptions = {}): Model | null {
  const pool = relicPool(mode, inventory)
  if (sel.kind === "meta") {
    const b = buildById(sel.buildId)
    return b ? metaModel(b, hero, mode, pool, effects) : null
  }
  return sel.foci.length ? focusModel(sel.foci, hero, mode, pool, effects) : null
}

/** Régua do otimizador para pontuar combinações escolhidas à mão (null = relíquia proibida no build). */
export function makeScorer(hero: string, mode: Mode, sel: Selection, options?: ScoringOptions): ((relics: Relic[]) => number | null) | null {
  const m = modelFor(hero, mode, sel, options)
  if (!m) return null
  const cache = new Map<number, Prepared | null>()
  return (relics) => {
    const ps = relics.map((r) => {
      if (!cache.has(r.handle)) cache.set(r.handle, m.prepare(r))
      return cache.get(r.handle)!
    })
    if (ps.some((p) => !p)) return null
    return Math.round(evaluate(m, ps as Prepared[], true).total * 100) / 100
  }
}

export function scoreRelics(hero: string, mode: Mode, sel: Selection, relics: Relic[], options?: ScoringOptions): number | null {
  return makeScorer(hero, mode, sel, options)?.(relics) ?? null
}

const roundedScore = (score: number) => Math.round(score * 100) / 100

/** Atribui a variação da nota aos efeitos e maldições, na ordem em que aparecem na relíquia. */
function scoreSlot(m: Model, prepared: Prepared[], index: number, filledScore: number) {
  const relic = prepared[index]
  const emptyScore = roundedScore(evaluate(m, prepared.filter((_, i) => i !== index), true).total)
  const partial: Prepared = { ...relic, items: [], curses: [] }
  const combination = [...prepared]
  combination[index] = partial
  let previous = emptyScore
  const difference = () => {
    const next = roundedScore(evaluate(m, combination, true).total)
    const points = roundedScore(next - previous)
    previous = next
    return points
  }
  const lines = relic.relic.effects.map((_, line) => {
    const items = relic.items.filter((item) => item.line === line)
    const effects = items.filter((item) => !item.curse)
    partial.items.push(...effects)
    const effect = effects.length ? difference() : 0
    const curses = relic.curses.filter((entry) => entry.line === line)
    if (!curses.length) return { effect }
    partial.items.push(...items.filter((item) => item.curse))
    partial.curses.push(...curses)
    return { effect, curse: difference() }
  })
  return { points: roundedScore(filledScore - emptyScore), lines }
}

/** A bancada pontua também combinações fora das regras da busca e sinaliza as relíquias excluídas. */
export function makeReviewer(hero: string, mode: Mode, sel: Selection, options?: ScoringOptions) {
  const m = modelFor(hero, mode, sel, options)
  if (!m) return null
  const cache = new Map<number, { prepared: Prepared; excluded: boolean }>()
  return (relics: (Relic | null)[], explainSlot?: number) => {
    const modeRelics = relics.slice(0, mode === "deep" ? 6 : 3)
    const active = modeRelics.filter((r): r is Relic => r !== null)
    const entries = active.map((relic) => {
      const cached = cache.get(relic.handle)
      if (cached) return cached
      const strict = m.prepare(relic)
      const entry = { prepared: strict ?? m.prepare(relic, true)!, excluded: strict === null }
      cache.set(relic.handle, entry)
      return entry
    })
    const ps = entries.map((entry) => entry.prepared)
    const ev = evaluate(m, ps, true)
    const score = roundedScore(ev.total)
    const target = explainSlot === undefined ? null : modeRelics[explainSlot]
    const index = target ? active.indexOf(target) : -1
    return {
      score,
      slotImpact: index < 0 ? undefined : scoreSlot(m, ps, index, score),
      detail: scoringDetail(m, ev),
      lineValues: new Map(ps.map((p) => [p.relic.handle, p.lineValues])),
      excluded: entries.filter((entry) => entry.excluded).map((entry) => entry.prepared.relic.handle),
      missing: m.missing,
    }
  }
}

export const RATING_FOCI: FocusId[] = ["damage", "tank", "skill", "sustain", "ult"]

/**
 * Melhores builds para o personagem: devolve até `top` opções diferentes (a 1ª é a melhor),
 * olhando os cálices do personagem e os universais, inclusive os que faltam no save.
 */
export function optimize(hero: string, mode: Mode, sel: Selection, top = 3, options?: ScoringOptions): Result[] {
  if (top <= 0) return []
  const pool = relicPool(mode, options?.inventory)
  if (!pool.length) return []
  const vessels = vesselsFor(hero, options?.inventory?.ownedVessels)
    .filter((vessel) => !options?.ownedVesselsOnly || vessel.owned)
  if (!vessels.length) return []
  const m = modelFor(hero, mode, sel, options)
  if (!m) return []

  const prepared = pool.map((r) => m.prepare(r)).filter((p): p is Prepared =>
    !!p && ((m.effectOptions.includeKillBonuses !== false && m.effectOptions.partyMode !== "solo") || p.items.length > 0 || p.curses.length > 0))
  const n = mode === "normal" ? 3 : 6
  const required = m.goals.flatMap((g, i) => g.min === 1 ? [{ index: i, weight: g.w }] : []).slice(0, 31)
  const requiredHits = new Map(prepared.map((p) => [p, required.reduce((mask, goal, i) =>
    p.items.some((it) => it.goals?.includes(goal.index)) ? mask | (1 << i) : mask, 0)]))
  const slotCache = new Map<string, (Prepared | null)[]>()
  const optionsFor = (color: number, isDeep: boolean) => {
    const key = `${color}:${isDeep}`
    let options = slotCache.get(key)
    if (!options) {
      options = [
        ...prepared.filter((p) => p.relic.deep === isDeep && (color === 0 || p.relic.colorId === color)),
        null,
      ].sort((a, b) => (b?.gain ?? 0) - (a?.gain ?? 0))
      slotCache.set(key, options)
    }
    return options
  }

  type Candidate = { score: number; vessel: Vessel; slots: (Prepared | null)[]; key: string }
  const picked: Candidate[] = []
  const floor = () => picked.length < top ? -Infinity : picked[picked.length - 1].score

  for (const vessel of vessels.sort((a, b) => Number(b.owned) - Number(a.owned))) {
    const colors = vessel.slots.slice(0, n)
    const order = colors.map((_, i) => i).sort((a, b) => Number(a >= 3) - Number(b >= 3) || colors[a] - colors[b])
    const options = order.map((i) => optionsFor(colors[i], i >= 3))
    const remaining = new Array<number>(n + 1).fill(0)
    for (let i = n - 1; i >= 0; i--) remaining[i] = remaining[i + 1] + (options[i][0]?.gain ?? 0)
    // Um objetivo ainda pendente exige trocar pelo menos uma escolha ou pagar a penalidade.
    const requiredLoss = required.map((goal, k) => {
      const loss = new Array<number>(n + 1).fill(goal.weight)
      for (let i = n - 1; i >= 0; i--) {
        const hit = options[i].find((p) => p && (requiredHits.get(p)! & (1 << k)))
        loss[i] = hit ? Math.min(loss[i + 1], (options[i][0]?.gain ?? 0) - hit.gain) : loss[i + 1]
      }
      return loss
    })
    const slots = new Array<Prepared | null>(n).fill(null)
    const ps: Prepared[] = []

    const search = (i: number, bound: number, first: number, hits: number) => {
      let loss = 0
      for (let j = 0; j < required.length; j++) {
        if (!(hits & (1 << j))) loss = Math.max(loss, requiredLoss[j][i])
      }
      if (bound + remaining[i] - loss + 1e-9 < floor()) return
      if (i === n) {
        const score = evaluate(m, ps, true).total
        if (score <= floor()) return
        const key = ps.map((p) => p.relic.handle).sort().join(",")
        if (picked.some((c) => c.key === key)) return
        picked.push({ score, vessel, slots: [...slots], key })
        picked.sort((a, b) => b.score - a.score)
        if (picked.length > top) picked.pop()
        return
      }

      const slot = order[i]
      const sameNext = options[i] === options[i + 1]
      for (let j = first; j < options[i].length; j++) {
        const p = options[i][j]
        const nextBound = bound + (p?.gain ?? 0)
        if (nextBound + remaining[i + 1] + 1e-9 < floor()) break
        if (p && ps.includes(p)) continue
        slots[slot] = p
        if (p) ps.push(p)
        // Recalcula o teto ao fechar o trio normal e antes do último slot profundo.
        const partial = mode === "deep" && (i === 2 || i === 4) ? evaluate(m, ps, false).total : nextBound
        if (partial + remaining[i + 1] + 1e-9 >= floor()) {
          // Slots iguais só precisam de uma permutação das mesmas relíquias.
          search(i + 1, partial, sameNext ? j + Number(p !== null) : 0, hits | (p ? requiredHits.get(p)! : 0))
        }
        if (p) ps.pop()
      }
    }
    search(0, 0, 0, 0)
  }

  return picked.map((c) => {
    const ps = c.slots.filter((p): p is Prepared => p !== null)
    const ev = evaluate(m, ps, true)
    const colors = c.vessel.slots.slice(0, n)
    const relics = c.slots.map((p) => p?.relic ?? null)
    const detail = scoringDetail(m, ev)
    return {
      score: Math.round(c.score * 100) / 100,
      vessel: c.vessel.name,
      vesselOwned: c.vessel.owned,
      slotColors: colors.map((x) => SLOT_COLOR[x]),
      relics,
      lineValues: new Map(ps.map((p) => [p.relic.handle, p.lineValues])),
      detail,
      missing: m.missing,
    }
  })
}

export function scoreMetaBuild(hero: string, buildId: string, options: ScoringOptions): Record<Mode, number | null> {
  const selection = { kind: "meta", buildId } as const
  const score = (mode: Mode) => optimize(hero, mode, selection, 1, options)[0]?.score ?? null
  return { normal: score("normal"), deep: score("deep") }
}
