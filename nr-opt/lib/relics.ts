import { effectPt, relicNamePt } from "@/lib/i18n-effects"

export type RelicColor = "Red" | "Blue" | "Yellow" | "Green"
export type RelicSize = "large" | "medium" | "small"
export type RelicKind = "Relic" | "DeepRelic" | "UniqueRelic"

/** Número estruturado lido do jogo, ex.: ["attr.strength", 3] ou ["dmg.all", 7] */
export type Stat = [string, number]

export type Effect = {
  key: number
  name: string
  hero: string | null
  /** id do ícone de status em /public/icones_status/icons/<id>.png */
  icon: number | null
  values: string[]
  conditional: boolean
  stats: Stat[]
  curseKey: number | null
  curse: string | null
  curseIcon: number | null
  curseValues: string[]
  curseConditional: boolean
  curseStats: Stat[]
}

export type Relic = {
  id: number
  handle: number
  name: string
  iconId: number | null
  color: RelicColor
  /** 1 vermelho, 2 azul, 3 amarelo, 4 verde (mesmo id dos slots dos cálices) */
  colorId: number
  kind: RelicKind
  deep: boolean
  size: RelicSize
  effects: Effect[]
  categories: Category[]
  search: string
}

export const COLORS: RelicColor[] = ["Red", "Blue", "Yellow", "Green"]
export const COLOR_ID: Record<RelicColor, number> = { Red: 1, Blue: 2, Yellow: 3, Green: 4 }
export const SLOT_COLOR: Record<number, RelicColor | "Any"> = { 0: "Any", 1: "Red", 2: "Blue", 3: "Yellow", 4: "Green" }

/* ---------- categorias de efeito (para filtros) ---------- */

export type Category =
  | "hero"
  | "attributes"
  | "attack"
  | "elemental"
  | "weapons"
  | "spells"
  | "status"
  | "defense"
  | "healing"
  | "skill"
  | "resources"
  | "start"
  | "curse"

export const CATEGORIES: Category[] = [
  "hero",
  "attributes",
  "attack",
  "elemental",
  "weapons",
  "spells",
  "status",
  "defense",
  "healing",
  "skill",
  "resources",
  "start",
  "curse",
]

const RULES: [Category, RegExp][] = [
  ["attributes", /\b(vigor|mind|endurance|strength|dexterity|intelligence|faith|arcane)\b/i],
  ["attack", /attack (power|up)|damage (up|increase)|critical|counterattack|chain attack|guard counter|charge attack|jump attack/i],
  ["elemental", /\b(fire|magic|lightning|holy)\b/i],
  ["weapons", /\b(katana|dagger|sword|greatsword|axe|hammer|spear|halberd|reaper|whip|fist|claw|bow|crossbow|ballista|staff|seal|torch|shield|twinblade|curved|thrusting|flail|colossal)/i],
  ["spells", /sorcer|incantation|spell/i],
  ["status", /poison|blood ?loss|hemorrhage|frost|scarlet rot|\brot\b|sleep|madness|death ?blight/i],
  ["defense", /negation|guard|poise|damage taken|resistance|immunity|robustness|focus|vitality/i],
  ["healing", /\bhp\b|restor|heal|flask|recover/i],
  ["skill", /skill|\bart\b|ultimate/i],
  ["resources", /\bfp\b|stamina|rune|item discovery|equip load/i],
  ["start", /start of expedition|in possession|starting armament/i],
]

export const effectCategories = (effect: Effect) => categorize([effect])

function categorize(effects: Effect[]): Category[] {
  const set = new Set<Category>()
  for (const e of effects) {
    if (e.hero) set.add("hero")
    if (e.curse) set.add("curse")
    for (const [cat, re] of RULES) if (re.test(e.name)) set.add(cat)
  }
  return CATEGORIES.filter((c) => set.has(c))
}

/* ---------- normalização ---------- */

export type RawEffect = {
  k: number
  n: string
  ic: number | null
  v: string[]
  cond: boolean
  s: Stat[]
  ck: number | null
  c: string | null
  cic: number | null
  cv: string[]
  ccond: boolean
  cs: Stat[]
}
export type RawRelic = { h: number; n: string; c: RelicColor; t: RelicKind; i?: number | null; e: RawEffect[] }

const HERO_RE = /^\[(\w+)\]\s*/

function sizeOf(name: string, count: number): RelicSize {
  if (/\bGrand\b/.test(name)) return "large"
  if (/\bPolished\b/.test(name)) return "medium"
  if (/\bDelicate\b/.test(name)) return "small"
  return count >= 3 ? "large" : count === 2 ? "medium" : "small"
}

export const readRelics = (inventory: RawRelic[]): Relic[] => inventory.map((r, id) => {
  const effects: Effect[] = r.e.map((e) => ({
    key: e.k,
    name: e.n,
    hero: HERO_RE.exec(e.n)?.[1] ?? null,
    icon: e.ic,
    values: e.v,
    conditional: e.cond,
    stats: e.s,
    curseKey: e.ck,
    curse: e.c,
    curseIcon: e.cic,
    curseValues: e.cv,
    curseConditional: e.ccond,
    curseStats: e.cs,
  }))
  return {
    id,
    handle: r.h,
    name: r.n,
    iconId: r.i ?? null,
    color: r.c,
    colorId: COLOR_ID[r.c],
    kind: r.t,
    deep: r.t === "DeepRelic",
    size: sizeOf(r.n, effects.length),
    effects,
    categories: categorize(effects),
    // a busca funciona em inglês e em português ao mesmo tempo
    search: [
      r.n,
      relicNamePt(r.n),
      ...effects.flatMap((e) => [e.name, e.curse ?? "", effectPt(e.name), e.curse ? effectPt(e.curse) : "", ...e.values, ...e.curseValues]),
    ]
      .join(" ")
      .toLowerCase(),
  }
})

/* ---------- cabeçalho do save ---------- */

export type SaveHeader = {
  character: string
  ownedVessels: string[]
  presets: { hero: number; name: string; vessel?: string | null; relics?: number[] }[]
}

export type SaveSnapshot = SaveHeader & { inventory: RawRelic[]; skipped?: number }
export type ScoringInventory = { relics: Relic[]; ownedVessels: string[] }
