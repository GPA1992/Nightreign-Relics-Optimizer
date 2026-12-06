/**
 * Focos da build personalizada. O usuário combina quantos quiser (ex.: Sangramento + Força + Tank)
 * e o otimizador procura as relíquias que mais somam pontos para essa combinação.
 *
 * Cada foco pontua um efeito de duas formas:
 *  - stats: números reais do jogo (ex.: "attr.strength" +3 -> 3 × peso). Valem também para maldições,
 *    então "Força −3" numa maldição tira pontos de quem quer Força.
 *  - rules: regex no texto do efeito, usado quando o efeito não tem número (efeitos especiais).
 * Se o efeito tiver números relevantes para o foco, usa os números; senão, usa as regras.
 */

import { isDefaultWeaponEffect, type HeroProfile } from "@/lib/heroes"

export type FocusId =
  | "tank"
  | "damage"
  | "skill"
  | "ult"
  | "sustain"
  | "fp"
  | "bleed"
  | "poison"
  | "rot"
  | "frost"
  | "sleep"
  | "madness"
  | "fire"
  | "lightning"
  | "holy"
  | "magic"
  | "spells"
  | "vigor"
  | "mind"
  | "endurance"
  | "strength"
  | "dexterity"
  | "intelligence"
  | "faith"
  | "arcane"
  | "economy"

export type Focus = {
  id: FocusId
  group: "style" | "ability" | "attributes" | "status" | "element"
  /** peso por unidade de cada stat (prefixo: "taken." casa com "taken.physical" etc.) */
  stats?: Record<string, number>
  rules?: [RegExp, number][]
  /** nunca pontuar efeitos cujo texto casa com isto (ex.: resistência a sangramento não é build de sangramento) */
  exclude?: RegExp
}

const ATTR = (a: string): Focus => ({
  id: a as FocusId,
  group: "attributes",
  stats: { [`attr.${a}`]: 1 },
})

const STATUS = (id: FocusId, re: RegExp, stat: string): Focus => ({
  id,
  group: "status",
  // status escalam com Arcano
  stats: { [`buildup.${stat}`]: 0.02, "attr.arcane": 0.3 },
  rules: [
    [re, 3],
    [/Status Ailment|in Vicinity (Increases|Improves) Attack/i, 1.2],
  ],
  exclude: /Resistance|Taking Damage Causes|Buildup When Below/i,
})

const WYLDER_FIRE: [RegExp, number] = [/fiery follow-ups when using Character Skill|Art activation spreads fire in area/i, 1.05]

const ELEMENT = (id: FocusId, word: string, stat: string): Focus => ({
  id,
  group: "element",
  stats: { [`dmg.${stat}`]: 0.25 },
  rules: [
    [new RegExp(`^Starting armament deals ${word} damage`, "i"), 0.55],
    [new RegExp(`^${word} Attack Power Up`, "i"), 1.25],
    ...(id === "fire" ? [WYLDER_FIRE] : []),
  ],
  exclude: /Negation|Damage Taken/i,
})

export const FOCI: Focus[] = [
  {
    id: "tank",
    group: "style",
    stats: {
      "attr.vigor": 0.6,
      "rate.maxHpRate": 0.3,
      "taken.physical": -0.12,
      "taken.elemental": -0.1,
      "taken.": -0.05,
      "rate.toughnessDamageCutRate": -0.04,
      "res.all": 0.02,
    },
    rules: [
      [/Maximum HP|Max HP/i, 3],
      [/Damage Negation|Negate Damage|Negation/i, 2],
      [/Poise/i, 1.5],
      [/Partial HP Restoration|HP Recovery from Successful Guarding/i, 1.2],
      [/Draw enemy attention|guard/i, 0.6],
    ],
  },
  {
    id: "damage",
    group: "style",
    stats: { "dmg.all": 0.25, "dmg.physical": 0.2, "dmg.addedAffinity": 0.04, "dmg.": 0.08, "attr.strength": 0.25, "attr.dexterity": 0.25, "rate.saAttackPowerRate": 0.05 },
    rules: [
      [/Physical Attack Up|Attack Power|Attack Up|Improved Critical Hits|Melee|Damage Up/i, 1.5],
      [/Stance-Breaking|Charge Attacks|Jump Attacks|Chain Attack/i, 0.8],
    ],
    exclude: /Negation|Reduce Enemy Attack|Earn Runes/i,
  },
  {
    id: "skill",
    group: "ability",
    stats: { "skill.uses": 3, "skill.cooldown": -0.12 },
    rules: [
      [/Character Skill Cooldown|additional Character Skill/i, 3],
      [/duration for Character Skill|Executing Art readies Character Skill/i, 2],
      [/Character Skill/i, 1],
    ],
  },
  {
    id: "ult",
    group: "ability",
    stats: { "rate.ultimateArtGaugeRate": 0.12, "ult.gauge": 0.05 },
    rules: [
      [/Ultimate Art Auto Charge|Art gauge|fills more of the Art gauge/i, 3],
      [/Ultimate Art|Duration of Ultimate/i, 1.5],
      [/\bArt\b/i, 0.8],
    ],
    exclude: /Charging Impaired/i,
  },
  {
    id: "sustain",
    group: "style",
    stats: { "hp.pct": 0.2, "hp.flat": 0.01, "rate.changeHpEstusFlaskCorrectRate": 0.1, "rate.regainRate": 0.05 },
    rules: [
      [/HP Restoration|Restores HP|restores HP|HP Recovery|Restore HP|restore HP|Continuous HP Recovery|Flask/i, 2],
      [/heal/i, 1],
    ],
  },
  {
    id: "fp",
    group: "style",
    stats: { "attr.mind": 0.5, "rate.maxMpRate": 0.2, "fp.flat": 0.02, "fp.pct": 0.2, "rate.artsConsumptionRate": -0.05 },
    rules: [[/\bFP\b/i, 2]],
  },
  STATUS("bleed", /Blood Loss|blood loss|Hemorrhage|Blood Blade|Seppuku/i, "bleed"),
  STATUS("poison", /Poison|poison/i, "poison"),
  STATUS("rot", /\bRot\b|scarlet rot/i, "rot"),
  STATUS("frost", /Frost|frost|Chilling Mist|Hoarfrost/i, "frost"),
  STATUS("sleep", /Sleep/i, "sleep"),
  STATUS("madness", /Madness/i, "madness"),
  ELEMENT("fire", "Fire", "fire"),
  ELEMENT("lightning", "Lightning", "lightning"),
  ELEMENT("holy", "Holy", "holy"),
  ELEMENT("magic", "Magic", "magic"),
  {
    id: "spells",
    group: "element",
    stats: { "attr.intelligence": 0.3, "attr.faith": 0.3, "rate.magicConsumptionRate": -0.05, "rate.miracleConsumptionRate": -0.05 },
    rules: [[/Sorcer|Incantation|Spell/i, 2]],
  },
  ATTR("vigor"),
  ATTR("mind"),
  ATTR("endurance"),
  ATTR("strength"),
  ATTR("dexterity"),
  ATTR("intelligence"),
  ATTR("faith"),
  ATTR("arcane"),
  {
    id: "economy",
    group: "style",
    stats: { "rate.soulRate": 0.1 },
    rules: [
      [/rune|Rune|Item Discovery|Treasure/i, 1.5],
      [/in possession at start of expedition/i, 0.8],
    ],
  },
]

export const FOCUS_BY_ID = Object.fromEntries(FOCI.map((f) => [f.id, f])) as Record<FocusId, Focus>

export const FOCUS_GROUPS: Focus["group"][] = ["style", "ability", "attributes", "status", "element"]

/**
 * Efeitos que só valem numa situação específica (arma, escola de magia, item…) valem menos,
 * senão "HP com 3+ escudos grandes" ou "+20% com 3+ espadas curvas" dominariam qualquer build.
 * Os focos que pedem exatamente aquilo (ex.: Feitiços para escola de magia) descontam menos.
 */
export const SITUATIONAL: { re: RegExp; factor: number; unless?: FocusId[] }[] = [
  { re: /with 3\+ .+ Equipped/i, factor: 0.1 },
  { re: /Dormant Power Helps Discover|Changes compatible armament's/i, factor: 0.15 },
  {
    re: /^Improved (Dagger|Straight Sword|Greatsword|Colossal Sword|Curved Sword|Curved Greatsword|Katana|Twinblade|Thrusting Sword|Heavy Thrusting Sword|Axe|Greataxe|Hammer|Great Hammer|Flail|Spear|Great Spear|Halberd|Reaper|Whip|Fist|Claw|Colossal Weapon|Bow|Crossbow|Ballista|Torch) Attack Power/i,
    factor: 0.35,
  },
  { re: /(FP|HP) Restoration upon (?!Successive|Thrusting Counter|Post-Damage).+ Attacks/i, factor: 0.35 },
  { re: /Improved .+ (Sorcery|Sorceries|Incantations)$/i, factor: 0.3, unless: ["spells"] },
  { re: /Throwing Knife|Throwing Pot|Glintstone and Gravity Stone|Roar & Breath|Perfuming Arts/i, factor: 0.3 },
  { re: /Art gauge charged from successful guarding/i, factor: 0.35, unless: ["tank"] },
  { re: /Art gauge fills .*upon critical hit|Improved Critical Hits/i, factor: 0.5 },
  { re: /Improved Guard Counters/i, factor: 0.4, unless: ["tank"] },
  { re: /Taking attacks improves attack power/i, factor: 0.35, unless: ["tank"] },
  { re: /Poise & Damage Negation When Knocked Back/i, factor: 0.25, unless: ["tank"] },
  { re: /facing .+-afflicted enemy|in Vicinity/i, factor: 0.5, unless: ["bleed", "poison", "rot", "frost", "sleep", "madness"] },
  { re: /Night Invader|evergaol|great enemy defeated|Sorcerer's Rise/i, factor: 0.6 },
]

export function situationalFactor(name: string, foci: FocusId[], profile?: HeroProfile): number {
  // efeitos do tipo da arma padrão do personagem não são nicho: a arma está sempre na mão
  if (profile && isDefaultWeaponEffect(profile, name)) {
    if (/with 3\+ .+ Equipped/i.test(name)) return 0.35 // precisa de 3 armas do tipo, não só a padrão
    if (/Dormant Power Helps Discover/i.test(name)) return 0.15 // você já tem a arma
    return 1
  }
  for (const s of SITUATIONAL) if (s.re.test(name)) return s.unless?.some((f) => foci.includes(f)) ? Math.max(s.factor, 0.7) : s.factor
  return 1
}

const STATUS_BITS: [RegExp, number][] = [
  [/Blood Loss|bleed/i, 1 << 0],
  [/\bpoison\b/i, 1 << 1],
  [/\brot\b/i, 1 << 2],
  [/frost|frostbite/i, 1 << 3],
  [/\bsleep\b/i, 1 << 4],
  [/\bmadness\b/i, 1 << 5],
]

function statusMask(name: string): number {
  return STATUS_BITS.reduce((mask, [pattern, bit]) => pattern.test(name) ? mask | bit : mask, 0)
}

export function requiredStatus(name: string): number {
  return /facing .+-afflicted enemy|in Vicinity (?:Increases|Improves) Attack Power/i.test(name) ? statusMask(name) : 0
}

export function appliedStatus(name: string): number {
  // Fontes explícitas e independentes. Acúmulo no próprio jogador e bônus
  // contra alvos já afetados não habilitam o gatilho.
  return /(?:Starting armament|Character Skill|Ultimate Art) inflicts?\b/i.test(name) && !/\bon .*enemies\b/i.test(name)
    ? statusMask(name)
    : 0
}

/** Pontos de UM efeito (ou maldição) para UM foco. */
export function focusPoints(f: Focus, name: string, stats: [string, number][]): number {
  if (f.exclude?.test(name)) {
    // a exclusão vale só para as regras de texto; números negativos (ex.: maldição de atributo) ainda contam
    return statPoints(f, stats, true)
  }
  const fromStats = statPoints(f, stats, false)
  if (fromStats !== 0) return fromStats
  let best = 0
  for (const [re, w] of f.rules ?? []) if (re.test(name)) best = Math.max(best, w)
  // o nível "+N" no nome aumenta o valor de efeitos sem número
  const lvl = Number(/\+(\d+)$/.exec(name)?.[1] ?? 0)
  return best * (1 + 0.25 * lvl)
}

function statPoints(f: Focus, stats: [string, number][], onlyNegative: boolean): number {
  if (!f.stats) return 0
  let total = 0
  for (const [key, value] of stats) {
    // a chave mais específica vence: "taken.physical" antes de "taken."
    let w: number | undefined = f.stats[key]
    if (w === undefined) {
      const prefix = Object.keys(f.stats).find((p) => p.endsWith(".") && key.startsWith(p))
      if (prefix) w = f.stats[prefix]
    }
    if (w === undefined) continue
    const pts = w * value
    if (!onlyNegative || pts < 0) total += pts
  }
  return total
}
