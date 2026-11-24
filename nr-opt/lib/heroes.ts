/**
 * Perfil de cada personagem: notas de atributo, arma padrão e o que o kit usa.
 *
 * Notas (S–D): eldenring.wiki.gg/wiki/Nightreign:Attributes (editado em 16/12/2025).
 * Armas padrão: páginas de cada arma no wiki.gg ("Automatically equipped when playing as X").
 *   confirmed: false = só o TIPO de arma está documentado; a escala foi estimada pela nota do personagem.
 * O cálculo usa sempre a arma padrão: é o que fica consistente entre partidas.
 */

export type Grade = "S" | "A" | "B" | "C" | "D" | "E" | "-"
export type AttrKey = "vigor" | "mind" | "endurance" | "strength" | "dexterity" | "intelligence" | "faith" | "arcane"
export type DamageAttr = "strength" | "dexterity" | "intelligence" | "faith" | "arcane"

export type HeroProfile = {
  grades: Record<AttrKey, Grade>
  weapon: {
    /** nome em inglês, como no jogo */
    name: string
    /** tipo como aparece no texto dos efeitos (singular / plural), ex.: "Greatsword" / "Greatswords" */
    type: [string, string]
    scaling: Partial<Record<DamageAttr, Grade>>
    confirmed: boolean
  }
  /** elementos que o kit usa de verdade (arma, habilidade, Arte, feitiços) */
  elements: string[]
  /** status que o kit aplica */
  statuses: string[]
  /** conjura feitiços/encantamentos como forma principal de dano */
  caster?: boolean
}

const g = (vig: Grade, min: Grade, end: Grade, str: Grade, dex: Grade, int: Grade, fai: Grade, arc: Grade) => ({
  vigor: vig,
  mind: min,
  endurance: end,
  strength: str,
  dexterity: dex,
  intelligence: int,
  faith: fai,
  arcane: arc,
})

export const PROFILES: Record<string, HeroProfile> = {
  Wylder: {
    grades: g("A", "C", "B", "A", "B", "C", "C", "C"),
    weapon: { name: "Wylder's Greatsword", type: ["Greatsword", "Greatswords"], scaling: { strength: "B", dexterity: "D" }, confirmed: true },
    elements: ["fire"],
    statuses: ["bleed"],
  },
  Guardian: {
    grades: g("S", "C", "A", "B", "C", "D", "C", "C"),
    weapon: { name: "Guardian's Halberd", type: ["Halberd", "Halberds"], scaling: { strength: "B", dexterity: "C" }, confirmed: false },
    elements: ["holy"],
    statuses: [],
  },
  Ironeye: {
    grades: g("C", "C", "B", "C", "A", "D", "D", "B"),
    weapon: { name: "Ironeye's Bow", type: ["Bow", "Bows"], scaling: { strength: "E", dexterity: "S" }, confirmed: true },
    elements: [],
    statuses: ["poison", "bleed"],
  },
  Duchess: {
    grades: g("C", "B", "D", "D", "B", "A", "B", "C"),
    weapon: { name: "Duchess' Dagger", type: ["Dagger", "Daggers"], scaling: { strength: "E", dexterity: "S" }, confirmed: true },
    elements: ["magic"],
    statuses: ["frost", "bleed"],
  },
  Raider: {
    grades: g("A", "D", "A", "S", "C", "D", "D", "C"),
    weapon: { name: "Raider's Greataxe", type: ["Greataxe", "Greataxes"], scaling: { strength: "S", dexterity: "D" }, confirmed: false },
    elements: [],
    statuses: [],
  },
  Revenant: {
    grades: g("D", "A", "D", "C", "C", "B", "S", "B"),
    weapon: { name: "Revenant's Cursed Claws", type: ["Fist", "Fists"], scaling: { strength: "E", faith: "S" }, confirmed: true },
    elements: ["holy", "magic"],
    statuses: ["frost"],
    caster: true,
  },
  Recluse: {
    grades: g("D", "A", "C", "D", "C", "S", "S", "C"),
    weapon: { name: "Recluse's Staff", type: ["Staff", "Staves"], scaling: { intelligence: "S", faith: "A" }, confirmed: false },
    elements: ["magic", "fire", "lightning", "holy"],
    statuses: [],
    caster: true,
  },
  Executor: {
    grades: g("B", "D", "B", "C", "S", "D", "D", "S"),
    weapon: { name: "Executor's Blade", type: ["Katana", "Katana"], scaling: { strength: "E", dexterity: "S" }, confirmed: true },
    elements: [],
    statuses: ["bleed", "poison", "rot"],
  },
  Scholar: {
    grades: g("B", "B", "B", "D", "C", "C", "C", "S"),
    weapon: { name: "Rapier", type: ["Thrusting Sword", "Thrusting Swords"], scaling: { strength: "E", dexterity: "S" }, confirmed: false },
    elements: [],
    statuses: ["bleed", "poison"],
  },
  Undertaker: {
    grades: g("B", "C", "C", "A", "D", "D", "A", "C"),
    weapon: { name: "Undertaker's Hammer", type: ["Hammer", "Hammers"], scaling: { strength: "A", faith: "B" }, confirmed: false },
    elements: ["holy"],
    statuses: [],
  },
}

/** Nota -> peso (0–1). */
export const GRADE_W: Record<Grade, number> = { S: 1, A: 0.8, B: 0.55, C: 0.3, D: 0.1, E: 0.05, "-": 0 }

export const DEFAULT_PROFILE = PROFILES.Wylder

/**
 * Quanto vale +1 ponto de cada atributo para o personagem (escala ~0–0,4 por ponto).
 *  - Vitalidade, Mente e Fortitude: base para todos + extra pela nota do personagem
 *  - atributos de dano: nota do personagem × quanto a arma padrão escala nele
 *    (conjuradores escalam Inteligência/Fé pelos feitiços, mesmo que a arma não escale)
 */
export function attrWeight(p: HeroProfile, attr: AttrKey): number {
  const grade = GRADE_W[p.grades[attr]]
  switch (attr) {
    case "vigor":
      return 0.2 + 0.12 * grade
    case "endurance":
      return 0.1 + 0.12 * grade
    case "mind":
      return (p.caster ? 0.12 : 0.03) + 0.15 * grade
    default: {
      let weapon = GRADE_W[p.weapon.scaling[attr] ?? "-"]
      if (p.caster && (attr === "intelligence" || attr === "faith")) weapon = Math.max(weapon, grade)
      return 0.4 * grade * (0.25 + 0.75 * weapon)
    }
  }
}

/** O efeito fala do tipo da arma padrão do personagem? (ex.: "Improved Greatsword Attack Power" no Selvagem) */
export function isDefaultWeaponEffect(p: HeroProfile, name: string): boolean {
  const [one, many] = p.weapon.type
  return new RegExp(`\\b(${one}|${many})\\b`).test(name)
}
