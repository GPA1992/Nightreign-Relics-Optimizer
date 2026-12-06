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
 * BUSCA — exaustiva com poda (branch & bound), roda num Web Worker (lib/optimizer-client.ts):
 *   percorre os slots de cada cálice, cortando ramos quando o teto da pontuação já está abaixo
 *   da última opção do ranking. O teto ignora mínimos e valores negativos de efeitos repetíveis.
 */
import optimizerRaw from "@/data/optimizer.json"
import { appliedStatus, FOCUS_BY_ID, focusPoints, requiredStatus, situationalFactor, type FocusId } from "@/lib/focus"
import { SLOT_COLOR, type Relic, type RelicColor, type ScoringInventory } from "@/lib/relics"
import { baseValue, curseBaseValue, profileOf } from "@/lib/value"

export type Mode = "normal" | "deep"
export type PartyMode = "solo" | "trio"
export type EffectOptions = { includeKillBonuses?: boolean; partyMode?: PartyMode }
/**
 * Ajustes pessoais (editados em /pesos), já resolvidos para o personagem:
 *  notes: nota 0–10 por efeito (slug), no lugar da nota da pesquisa / do valor calculado
 *  baseWeightMeta / baseWeightCustom: quanto o valor base pesa nas builds de meta / personalizadas
 */
export type Tuning = { notes?: Record<string, number>; baseWeightMeta?: number; baseWeightCustom?: number }

export type EffMeta = { slug: string; name: string; nf: number | null; stacks: boolean; group?: string | null; level?: number | null }
export type Goal = { slug: string; min: number; max: number; priority: "high" | "normal" | "low"; alternatives?: string[]; note?: string }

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

export type OptimizerFile = {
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
/** teto do multiplicador que uma nota pessoal pode dar ao peso de um objetivo */
const GOAL_NOTE_MAX = 1.5
const ALT_FACTOR = 0.6
const CONDITIONAL = 0.75
const UNSUPPORTED_STATUS = 0.2
/** Um foco de dano genérico complementa dano elemental ou status quando escolhido junto. */
const GENERAL_DAMAGE_SUPPORT = 0.5
/** o melhor efeito que você tem para um foco vale isto */
const FOCUS_SCALE = 3
/** peso do valor base: build personalizada / build de meta */
const BASE_W_CUSTOM = 0.9
const BASE_W_META = 0.35
/** abaixo disto (em pontos) a linha conta como morta */
export const DEAD_LINE = 0.12

/** Constantes da pontuação (mostradas em /pesos). */
export const SCORING = {
  PRIORITY_W, CURSE_MULT, CURSE_COST, EXTRA_STACK, ALT_FACTOR, CONDITIONAL, UNSUPPORTED_STATUS, GENERAL_DAMAGE_SUPPORT,
  FOCUS_SCALE, BASE_W_CUSTOM, BASE_W_META, DEAD_LINE,
  TRIO_EFFECTS: [...TRIO_EFFECTS].filter((key): key is number => key != null),
  KILL_BONUSES: [...KILL_BONUSES].filter((key): key is number => key != null),
}
/** Dados brutos do otimizador (somente leitura). */
export const OPTIMIZER_DATA: Readonly<OptimizerFile> = D
export const effectByKey = (key: number) => EFF.get(key)
export const effectBySlug = (slug: string) => { const key = SLUG.get(slug); return key == null ? undefined : { ...EFF.get(key)!, key } }

const curseTier = (key: number) => D.curseTiers[String(key)] ?? "unknown"
const stripHero = (s: string) => s.replace(/^\[\w+\]\s*/, "")

function curseExceptions(nf: number, buildExceptions: string[] = []) {
  const slugs = [...(D.characterCurseExceptions?.[String(nf)] ?? []), ...buildExceptions]
  return new Set(slugs.map((slug) => SLUG.get(slug)).filter((key): key is number => key != null))
}

/* ---------- efeitos ativos (usado também pelo resumo) ---------- */

export type ActiveEffect = { relic: Relic; effect: Relic["effects"][number]; meta: EffMeta | undefined }

function isOtherHero(effect: Relic["effects"][number], meta: EffMeta | undefined, nf: number, hero?: string) {
  return meta?.nf != null ? meta.nf !== nf : !!effect.hero && effect.hero !== hero
}

/** Efeitos que valem para o personagem (efeitos de outro personagem não fazem nada). */
export function activeEffects(relics: Relic[], nf: number, options: EffectOptions = {}): ActiveEffect[] {
  const out: ActiveEffect[] = []
  const hero = heroName(nf)
  for (const relic of relics)
    for (const effect of relic.effects) {
      const meta = EFF.get(effect.key)
      if (isOtherHero(effect, meta, nf, hero)) continue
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
  requiresStatus?: number
  appliesStatus?: number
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
}

type ModelGoal = { label: string; w: number; min: number; max: number }

type Model = {
  nf: number
  mode: Mode
  effectOptions: EffectOptions
  tuning: Tuning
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
  r.effects.forEach((e, i) => {
    const meta = EFF.get(e.key)
    const otherHero = isOtherHero(e, meta, m.nf, hero)
    const deepOnlyInNormal = m.mode === "normal" && !!meta && D.deepOnly.includes(meta.slug)
    const ignored = isEffectIgnored(e.key, m.effectOptions)
    if (!ignored && !otherHero && !deepOnlyInNormal) {
      const userNote = meta ? m.tuning.notes?.[meta.slug] : undefined
      // nota 0 ou negativa (/pesos: anular / negativar): o efeito deixa de contar para focos e objetivos
      const off = userNote !== undefined && userNote <= 0
      const x = off ? { value: 0, parts: m.partLabels.map(() => 0) } : extra(e, meta)
      const weight = meta && (userNote ?? D.weights[String(m.nf)]?.[meta.slug])
      const reference = meta && D.weightMagnitudes?.[meta.slug]
      const magnitude = e.stats.find(([key, amount]) => reference?.[key] && amount !== 0)
      // Um peso de pesquisa 8 equivale a um bom efeito na escala do valor base.
      const factor = magnitude ? Math.abs(magnitude[1]) / (reference?.[magnitude[0]] ?? 1) : 1
      const researchValue = weight === undefined ? undefined : weight / 8 * factor
      const value = x.value + baseW * baseValue(e.name, e.stats, e.conditional, hero, !!e.hero, m.situationalFoci, researchValue)
      items.push({
        id: meta?.slug ?? `k${e.key}`, line: i, stacks: !!meta?.stacks, value,
        parts: x.parts, goals: x.goals, alts: x.alts,
        requiresStatus: requiredStatus(e.name), appliesStatus: appliedStatus(e.name),
      })
    }
    if (e.curseKey != null) {
      curses.push({ key: e.curseKey, line: i })
      // números da maldição (ex.: −3 Força) — nunca deduplica, cada maldição pesa
      const parts = foci.map((f) => focusPoints(FOCUS_BY_ID[f], e.curse ?? "", e.curseStats) * (normOf(m, f) ?? 0))
      const value = parts.reduce((sum, part) => sum + part, baseW * curseBaseValue(e.curseStats, hero))
      if (value !== 0 || parts.some(Boolean)) items.push({ id: `curse${r.handle}:${i}`, line: i, stacks: true, value, parts, curse: true })
    }
  })
  const p: Prepared = { relic: r, items, curses, gain: 0 }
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

/** Para o teto da poda, considera todos os gatilhos ativos e ignora mínimos e valores negativos de efeitos. */
function evaluate(m: Model, ps: Prepared[], penalties: boolean, explainLines = false) {
  const counts = new Map<string, number>()
  const hits = new Array<number>(m.goals.length).fill(0)
  const alt = new Array<boolean>(m.goals.length).fill(false)
  const parts = new Array<number>(m.partLabels.length).fill(0)
  const lineValues = new Map<number, number[]>()
  const altLines: ({ values: number[]; line: number } | undefined)[] = []
  let statuses = 0
  if (penalties) for (const p of ps) for (const it of p.items) statuses |= it.appliesStatus ?? 0
  let total = 0
  // A ordem de encaixe nos slots não altera qual cópia do efeito recebe peso integral.
  for (const p of [...ps].sort((a, b) => a.relic.handle - b.relic.handle)) {
    const values = explainLines ? new Array<number>(p.relic.effects.length).fill(0) : undefined
    if (values) lineValues.set(p.relic.handle, values)
    for (const it of p.items) {
      const n = counts.get(it.id) ?? 0
      counts.set(it.id, n + 1)
      if (n > 0 && !it.stacks) continue
      const mult = n === 0 ? 1 : EXTRA_STACK
      const unmet = penalties && !!it.requiresStatus && !(statuses & it.requiresStatus)
      const value = penalties || it.curse ? it.value : Math.max(0, it.value)
      const points = (unmet && value > 0 ? value * UNSUPPORTED_STATUS : value) * mult
      total += points
      if (it.parts) it.parts.forEach((v, i) => (parts[i] += v * mult * (unmet && v > 0 ? UNSUPPORTED_STATUS : 1)))
      if (values && !it.curse) values[it.line] += points
      if (it.goals) for (const g of it.goals) {
        if (values && hits[g] < m.goals[g].max) values[it.line] += m.goals[g].w * (hits[g] ? EXTRA_STACK : 1)
        hits[g]++
      }
      if (it.alts) for (const g of it.alts) {
        if (values && !alt[g]) altLines[g] = { values, line: it.line }
        alt[g] = true
      }
    }
  }
  m.goals.forEach((g, i) => {
    const n = Math.min(hits[i], g.max)
    if (n) total += g.w * (1 + EXTRA_STACK * (n - 1))
    else if (alt[i]) {
      const points = g.w * ALT_FACTOR
      total += points
      const entry = altLines[i]
      if (entry) entry.values[entry.line] += points
    }
    if (penalties && g.min && n < g.min) total -= g.w
  })
  total -= curseCost(m, ps)
  return { total, hits, parts, lineValues }
}

/**
 * Versão compilada de `evaluate(m, ps, penalties).total` para a busca: mesma regra, mas com
 * índices numéricos e buffers reaproveitados (sem Map, sort ou alocações por chamada).
 * A cópia de menor handle de cada efeito vale integral; as demais valem EXTRA_STACK se empilham.
 */
function compileEvaluator(m: Model, prepared: Prepared[]) {
  const ids = new Map<string, number>()
  const stacks: boolean[] = []
  type Compiled = { handle: number; idx: number[]; val: number[]; pos: number[]; requirements: number[]; statuses: number; goals: (number[] | undefined)[]; alts: (number[] | undefined)[]; cost: number; once: number[] }
  const compiled = new Map<Prepared, Compiled>()
  for (const p of prepared) {
    const c: Compiled = { handle: p.relic.handle, idx: [], val: [], pos: [], requirements: [], statuses: 0, goals: [], alts: [], cost: 0, once: [] }
    for (const it of p.items) {
      let k = ids.get(it.id)
      if (k === undefined) {
        k = ids.size
        ids.set(it.id, k)
        stacks[k] = it.stacks
      }
      c.idx.push(k)
      c.val.push(it.value)
      c.pos.push(it.curse ? it.value : Math.max(0, it.value))
      c.requirements.push(it.requiresStatus ?? 0)
      c.statuses |= it.appliesStatus ?? 0
      c.goals.push(it.goals?.length ? it.goals : undefined)
      c.alts.push(it.alts?.length ? it.alts : undefined)
    }
    for (const { key } of p.curses) {
      if (m.exceptions.has(key)) continue
      const tier = curseTier(key)
      if (tier === "once") c.once.push(key)
      else c.cost += CURSE_COST[tier] ?? CURSE_COST.unknown
    }
    compiled.set(p, c)
  }
  const size = ids.size
  const count = new Int32Array(size)
  const minHandle = new Float64Array(size)
  const firstRelic = new Int32Array(size)
  const firstLine = new Int32Array(size)
  const firstValue = new Float64Array(size)
  const others = new Float64Array(size)
  const touched = new Int32Array(size)
  const goalCount = m.goals.length
  const hits = new Int32Array(goalCount)
  const alt = new Uint8Array(goalCount)
  const onceSeen: number[] = []
  const list: Compiled[] = []

  /**
   * goals=false: só efeitos e maldições (sem objetivos).
   * Depois da chamada, `hits`/`alt` guardam o estado dos objetivos de `ps` (usado pelo teto).
   */
  const core = (ps: Prepared[], penalties: boolean, goalsOn = true) => {
    list.length = 0
    let statuses = 0
    for (const p of ps) {
      const c = compiled.get(p)!
      list.push(c)
      statuses |= c.statuses
    }
    let used = 0
    for (let r = 0; r < list.length; r++) {
      const c = list[r]
      const values = penalties ? c.val : c.pos
      for (let j = 0; j < c.idx.length; j++) {
        const k = c.idx[j]
        const requirement = c.requirements[j]
        const value = values[j]
        const v = penalties && requirement && !(requirement & statuses) && value > 0 ? value * UNSUPPORTED_STATUS : value
        if (count[k] === 0) {
          touched[used++] = k
          minHandle[k] = c.handle
          firstRelic[k] = r
          firstLine[k] = j
          firstValue[k] = v
          others[k] = 0
        } else if (c.handle < minHandle[k]) {
          others[k] += firstValue[k]
          minHandle[k] = c.handle
          firstRelic[k] = r
          firstLine[k] = j
          firstValue[k] = v
        } else others[k] += v
        count[k]++
      }
    }
    let total = 0
    for (let t = 0; t < used; t++) {
      const k = touched[t]
      total += firstValue[k] + (stacks[k] ? others[k] * EXTRA_STACK : 0)
    }
    if (goalCount && goalsOn) {
      hits.fill(0)
      alt.fill(0)
      for (let r = 0; r < list.length; r++) {
        const c = list[r]
        for (let j = 0; j < c.idx.length; j++) {
          const goals = c.goals[j]
          const alts = c.alts[j]
          if (!goals && !alts) continue
          const k = c.idx[j]
          if (!stacks[k] && (firstRelic[k] !== r || firstLine[k] !== j)) continue
          if (goals) for (const g of goals) hits[g]++
          if (alts) for (const g of alts) alt[g] = 1
        }
      }
      for (let i = 0; i < goalCount; i++) {
        const g = m.goals[i]
        const n = Math.min(hits[i], g.max)
        if (n) total += g.w * (1 + EXTRA_STACK * (n - 1))
        else if (alt[i]) total += g.w * ALT_FACTOR
        if (penalties && g.min && n < g.min) total -= g.w
      }
    }
    for (let t = 0; t < used; t++) count[touched[t]] = 0
    let cost = 0
    onceSeen.length = 0
    for (const c of list) {
      cost += c.cost
      for (const key of c.once) {
        cost += onceSeen.includes(key) ? CURSE_COST.avoid : CURSE_COST.once
        onceSeen.push(key)
      }
    }
    return total - cost * m.curseMult
  }

  /*
   * Teto justo para a poda, dependente do que já foi escolhido (S). Para T nos slots restantes:
   *   efeitos(S∪T) ≤ efeitos(S) + Σ efeitos(t)        (cópias extras valem menos; valores ≥ 0)
   *   maldições(S∪T) ≥ maldições(S) + Σ maldições(t)   (repetir "once" custa mais)
   *   objetivos: o ganho de t sobre o estado de S só diminui conforme mais relíquias entram
   *   (curva côncava com teto). No estado "só alternativa" a curva não é côncava (0,4·w e depois 0,6·w),
   *   então ali cada acerto conta 0,6·w.
   * Logo f(S∪T) ≤ f(S) + Σ_slots max_t ganho(t | S). Como ganho(t | S) ≤ gain(t) e as opções estão
   * em ordem de gain, a varredura de cada slot para quando gain(t) não supera o melhor achado.
   */
  type GoalTouch = { hits: [number, number][]; alts: number[]; alone: number }
  const touch = new Map<Prepared, GoalTouch>()
  for (const p of prepared) {
    const c = compiled.get(p)!
    const counts = new Map<number, number>()
    const alts = new Set<number>()
    const seen = new Set<number>()
    c.idx.forEach((k, j) => {
      // mesma regra do evaluate: cópia repetida de efeito que não empilha não conta
      if (!stacks[k] && seen.has(k)) return
      seen.add(k)
      c.goals[j]?.forEach((g) => counts.set(g, (counts.get(g) ?? 0) + 1))
      c.alts[j]?.forEach((g) => alts.add(g))
    })
    touch.set(p, { hits: [...counts], alts: [...alts].filter((g) => !counts.has(g)), alone: core([p], false, false) })
  }
  const goalValue = (g: number, n: number, withAlt: boolean) => {
    const goal = m.goals[g]
    const capped = Math.min(n, goal.max)
    return capped ? goal.w * (1 + EXTRA_STACK * (capped - 1)) : withAlt ? goal.w * ALT_FACTOR : 0
  }
  const sHits = new Int32Array(goalCount)
  const sAlt = new Uint8Array(goalCount)
  const gainGiven = (p: Prepared) => {
    const t = touch.get(p)!
    let value = t.alone
    for (const [g, c] of t.hits) {
      const h = sHits[g]
      value += h === 0 && sAlt[g]
        ? EXTRA_STACK * m.goals[g].w * c
        : goalValue(g, h + c, true) - goalValue(g, h, !!sAlt[g])
    }
    for (const g of t.alts) if (sHits[g] === 0 && !sAlt[g]) value += m.goals[g].w * ALT_FACTOR
    return value
  }

  /** Prepara o teto para uma ordem de slots (options[i] = opções do i-ésimo slot, em ordem de gain). */
  const ceiling = (options: (Prepared | null)[][]) => {
    const n = options.length
    // acertos máximos possíveis por objetivo a partir de cada slot (para penalidades já certas)
    const reach = Array.from({ length: n + 1 }, () => new Int32Array(goalCount))
    for (let i = n - 1; i >= 0; i--) {
      const slotMax = new Int32Array(goalCount)
      for (const p of options[i]) if (p) for (const [g, c] of touch.get(p)!.hits) slotMax[g] = Math.max(slotMax[g], c)
      for (let g = 0; g < goalCount; g++) reach[i][g] = reach[i + 1][g] + slotMax[g]
    }
    const required = m.goals.flatMap((goal, g) => goal.min === 1 ? [g] : [])
    // por slot, as opções que acertam cada objetivo obrigatório (mantém a ordem de gain)
    const hitters = options.map((list) => required.map((g) => list.filter((p): p is Prepared => !!p && touch.get(p)!.hits.some(([x]) => x === g))))
    const best = new Float64Array(n)
    const bestOf = (list: (Prepared | null)[]) => {
      let top = 0
      for (const p of list) {
        if (!p) continue
        if (p.gain <= top + 1e-9) break
        const value = gainGiven(p)
        if (value > top) top = value
      }
      return top
    }
    /** teto de qualquer combinação que complete `ps` usando os slots a partir de `from` */
    return (ps: Prepared[], from: number) => {
      let total = core(ps, false)
      sHits.set(hits)
      sAlt.set(alt)
      for (let j = from; j < n; j++) {
        best[j] = bestOf(options[j])
        total += best[j]
      }
      // objetivo obrigatório ainda sem acerto: um slot troca seu melhor por quem acerta, ou paga a penalidade
      let loss = 0
      required.forEach((g, r) => {
        if (sHits[g]) return
        let cheapest = m.goals[g].w
        for (let j = from; j < n && cheapest > 0; j++) {
          if (hitters[j][r].length) cheapest = Math.min(cheapest, best[j] - bestOf(hitters[j][r]))
        }
        loss = Math.max(loss, cheapest)
      })
      total -= loss
      for (let g = 0; g < goalCount; g++) {
        const goal = m.goals[g]
        if (goal.min > 1 && sHits[g] + reach[from][g] < goal.min) total -= goal.w
      }
      return total
    }
  }

  return Object.assign((ps: Prepared[], penalties: boolean) => core(ps, penalties), { ceiling })
}

function metaModel(build: MetaBuild, hero: string, mode: Mode, pool: Relic[], { notes, baseWeightMeta, baseWeightCustom, ...effectOptions }: EffectOptions & Tuning): Model {
  const nf = heroId(hero)
  const m: Model = {
    nf,
    mode,
    effectOptions,
    tuning: { notes, baseWeightMeta, baseWeightCustom },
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
    // nota pessoal (/pesos) no efeito do objetivo: nota 8 = peso normal, 4 = metade, 0 = desligado (até 1,5×)
    const note = notes?.[main.slug]
    const scale = note === undefined ? 1 : Math.min(GOAL_NOTE_MAX, Math.max(0, note) / 8)
    m.goals.push({ label: main.name, w: (PRIORITY_W[g.priority] ?? 1) * scale, min: g.min, max: g.max })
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
      m.tuning.baseWeightMeta ?? BASE_W_META
    )
  }
  return m
}

function focusModel(foci: FocusId[], hero: string, mode: Mode, pool: Relic[], { notes, baseWeightMeta, baseWeightCustom, ...effectOptions }: EffectOptions & Tuning): Model {
  const nf = heroId(hero)
  const profile = profileOf(hero)
  const m: Model = {
    nf,
    mode,
    effectOptions,
    tuning: { notes, baseWeightMeta, baseWeightCustom },
    goals: [],
    partLabels: [...foci],
    curseMult: 1,
    exceptions: curseExceptions(nf),
    situationalFoci: foci,
    missing: [],
    prepare: () => null,
  }
  const mixedDamage = foci.some((f) => ["status", "element"].includes(FOCUS_BY_ID[f].group) && f !== "spells")
  const raw = (f: FocusId, e: Relic["effects"][number]) =>
    focusPoints(FOCUS_BY_ID[f], e.name, e.stats) * situationalFactor(stripHero(e.name), foci, profile) * (e.conditional ? CONDITIONAL : 1)

  // normaliza cada foco pelo melhor efeito ativo no inventário
  // (senão um foco com números grandes, como dano, engoliria outro, como sangramento)
  const norm = new Map<FocusId, number>()
  const effects = activeEffects(pool, nf, effectOptions).filter(({ meta }) =>
    mode !== "normal" || !meta || !D.deepOnly.includes(meta.slug))
  for (const f of foci) {
    let best = 0
    for (const a of effects) best = Math.max(best, raw(f, a.effect))
    const scale = f === "damage" && mixedDamage ? FOCUS_SCALE * GENERAL_DAMAGE_SUPPORT : FOCUS_SCALE
    norm.set(f, best > 0 ? scale / best : 0)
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
      m.tuning.baseWeightCustom ?? BASE_W_CUSTOM
    )
  }
  return m
}

/* ---------- busca ---------- */

/**
 * Nota da k-ésima melhor combinação achada por guloso + trocas de um slot, em todos os cálices
 * (menos uma folga). Serve de piso para a busca exata cortar ramos cedo.
 */
function seedFloor(vessels: (Prepared | null)[][][], score: (ps: Prepared[], penalties: boolean) => number, top: number) {
  const found = new Map<string, number>()
  const ps: Prepared[] = []
  const evaluate = (slots: (Prepared | null)[]) => {
    ps.length = 0
    for (const p of slots) if (p) ps.push(p)
    const value = score(ps, true)
    const key = ps.map((p) => p.relic.handle).sort().join(",")
    if (!found.has(key)) found.set(key, value)
    return value
  }
  for (const options of vessels) {
    const slots = options.map(() => null as Prepared | null)
    let current = evaluate(slots)
    // guloso: cada slot recebe a opção que mais sobe a nota
    for (let i = 0; i < options.length; i++) {
      let best = slots[i]
      for (const p of options[i]) {
        if (p && slots.includes(p)) continue
        slots[i] = p
        const value = evaluate(slots)
        if (value > current + 1e-12) {
          current = value
          best = p
        }
      }
      slots[i] = best
    }
    // trocas: repete enquanto alguma troca de um slot melhorar
    for (let round = 0, improved = true; improved && round < 6; round++) {
      improved = false
      for (let i = 0; i < options.length; i++) {
        let best = slots[i]
        for (const p of options[i]) {
          if (p === best || (p && slots.includes(p))) continue
          slots[i] = p
          const value = evaluate(slots)
          if (value > current + 1e-12) {
            current = value
            best = p
            improved = true
          }
        }
        slots[i] = best
      }
    }
  }
  const scores = [...found.values()].sort((a, b) => b - a)
  return scores.length >= top ? scores[top - 1] - 1e-6 : -Infinity
}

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

export type ScoringOptions = EffectOptions & Tuning & { inventory?: ScoringInventory; ownedVesselsOnly?: boolean }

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
    const ev = evaluate(m, ps, true, true)
    const score = roundedScore(ev.total)
    const target = explainSlot === undefined ? null : modeRelics[explainSlot]
    const index = target ? active.indexOf(target) : -1
    return {
      score,
      slotImpact: index < 0 ? undefined : scoreSlot(m, ps, index, score),
      detail: scoringDetail(m, ev),
      lineValues: ev.lineValues,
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
  const fast = compileEvaluator(m, prepared)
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
  const orders = vessels.sort((a, b) => Number(b.owned) - Number(a.owned)).map((vessel) => {
    const colors = vessel.slots.slice(0, n)
    const order = colors.map((_, i) => i).sort((a, b) => Number(a >= 3) - Number(b >= 3) || colors[a] - colors[b])
    return { vessel, colors, order, options: order.map((i) => optionsFor(colors[i], i >= 3)) }
  })
  // Piso inicial por busca local: só acelera a poda. A busca exata ainda encontra essas mesmas
  // combinações (o piso fica um pouco abaixo da k-ésima), então o resultado não muda.
  const seed = seedFloor(orders.map((o) => o.options), fast, top)
  const floor = () => Math.max(seed, picked.length < top ? -Infinity : picked[picked.length - 1].score)

  for (const { vessel, order, options } of orders) {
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
    const ceiling = fast.ceiling(options)

    const search = (i: number, bound: number, first: number, hits: number) => {
      let loss = 0
      for (let j = 0; j < required.length; j++) {
        if (!(hits & (1 << j))) loss = Math.max(loss, requiredLoss[j][i])
      }
      if (bound + remaining[i] - loss + 1e-9 < floor()) return
      if (i === n) {
        const score = fast(ps, true)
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
        // Teto justo (considera o que já foi escolhido) antes de descer; o último slot é avaliado direto.
        if (i < n - 1 && ceiling(ps, i + 1) + 1e-9 < floor()) {
          if (p) ps.pop()
          continue
        }
        // Recalcula o teto ao fechar o trio normal e antes do último slot profundo.
        const partial = mode === "deep" && (i === 2 || i === 4) ? fast(ps, false) : nextBound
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
    const ev = evaluate(m, ps, true, true)
    const colors = c.vessel.slots.slice(0, n)
    const relics = c.slots.map((p) => p?.relic ?? null)
    const detail = scoringDetail(m, ev)
    return {
      score: Math.round(c.score * 100) / 100,
      vessel: c.vessel.name,
      vesselOwned: c.vessel.owned,
      slotColors: colors.map((x) => SLOT_COLOR[x]),
      relics,
      lineValues: ev.lineValues,
      detail,
      missing: m.missing,
    }
  })
}
