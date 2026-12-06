/**
 * Valor BASE de um efeito para um personagem, independente do foco escolhido.
 *
 * É o que faz as linhas "secundárias" de uma relíquia contarem: no Selvagem, "+2 Força" ou
 * "+4% de ataque físico" sempre valem algo; "+2 dano de raio" quase nada (ele não usa raio);
 * um efeito de outro personagem vale zero (linha morta).
 *
 * Atributos são pesados pela nota real do personagem + a escala da arma padrão (lib/heroes.ts).
 * Escala: um efeito bom e comum (~"Força +3" num personagem de Força) vale ~1.
 */
import type { Stat } from "@/lib/relics"
import { situationalFactor, type FocusId } from "@/lib/focus"
import { DEFAULT_PROFILE, PROFILES, attrWeight, isDefaultWeaponEffect, type AttrKey, type HeroProfile } from "@/lib/heroes"

export const profileOf = (hero: string): HeroProfile => PROFILES[hero] ?? DEFAULT_PROFILE

export function statValue(key: string, v: number, p: HeroProfile): number {
  const [kind, sub] = key.split(".")
  switch (kind) {
    case "attr":
      return attrWeight(p, sub as AttrKey) * v
    case "dmg":
      if (sub === "all") return 0.09 * v
      if (sub === "physical") return (p.caster ? 0.03 : 0.08) * v
      if (sub === "addedAffinity") return 0.025 * v
      return (p.elements.includes(sub) ? 0.07 : 0.008) * v
    case "taken":
      if (sub === "physical") return -0.05 * v
      if (sub === "elemental") return -0.04 * v
      return -0.012 * v
    case "rate":
      switch (sub) {
        case "maxHpRate":
          return 0.08 * v
        case "ultimateArtGaugeRate":
          return 0.04 * v
        case "maxMpRate":
          return (p.caster ? 0.04 : 0.01) * v
        case "maxStaminaRate":
        case "saAttackPowerRate":
        case "changeHpEstusFlaskCorrectRate":
          return 0.02 * v
        case "regainRate":
          // "Recupera parte do HP ao revidar": +25% / +35% do HP perdido, efeito forte
          return 0.03 * v
        case "soulRate":
          return 0.01 * v
        default:
          // consumos e dano de postura recebido: menor é melhor
          return -0.01 * v
      }
    case "res":
      return (sub === "all" ? 0.004 : 0.0015) * v
    case "buildup":
      return (p.statuses.includes(sub) ? 0.004 : 0) * v
    case "skill":
      return sub === "uses" ? 1.2 * v : -0.06 * v
    case "ult":
      return 0.08 * v
    case "hp":
      return (sub === "pct" ? 0.05 : 0.002) * v
    case "fp":
      return (sub === "pct" ? 0.02 : 0.001) * v * (p.caster ? 2 : 1)
  }
  return 0
}

/** Valor de efeitos sem número (gatilhos e afins), pelo texto. */
export const TEXT_VALUE: [RegExp, number][] = [
  [/Partial HP Restoration|Successive Attacks Negate|Damage Negation|Negate Damage/i, 0.7],
  [/Art gauge|Ultimate Art|Character Skill/i, 0.6],
  [/Critical|Guard Counter|Attack Power|attack power|Attack Up/i, 0.45],
  [/Poise|Stance/i, 0.35],
  [/Starting armament (deals|inflicts)/i, 0.4],
  [/restor|Recover|heal/i, 0.35],
  [/in possession at start of expedition/i, 0.15],
  [/Treasure marked|Rune|rune|Item Discovery/i, 0.1],
]

/** Valor calculado do efeito, antes do fator de nicho e do desconto de condicional. */
function rawValue(clean: string, stats: Stat[], p: HeroProfile, ownHeroEffect: boolean): number {
  let v = 0
  for (const [k, x] of stats) v += statValue(k, x, p)
  // Quando o número é de um tipo que sei pesar (atributo, % de dano, dano recebido, taxas,
  // resistência, habilidade), confio nele: "+6,5% de dano de raio" no Selvagem vale quase nada.
  // Quando não há número, ou ele está numa unidade que não sei pesar bem (pontos de medidor
  // da Arte, HP/FP por gatilho, acúmulo de status), o texto serve de piso.
  const trusted = stats.some(([k]) => /^(attr|dmg|taken|rate|res|skill)\./.test(k))
  if (!trusted) {
    const text = TEXT_VALUE.find(([re]) => re.test(clean))?.[1] ?? 0
    if (v >= 0) v = Math.max(v, text)
  }
  // efeitos exclusivos do próprio personagem costumam ser fortes
  if (ownHeroEffect && v >= 0) v = Math.max(v, 1.2)
  return v
}

export function baseValue(
  name: string,
  stats: Stat[],
  conditional: boolean,
  hero: string,
  ownHeroEffect: boolean,
  foci: FocusId[],
  researchValue?: number
): number {
  const p = profileOf(hero)
  const clean = name.replace(/^\[\w+\]\s*/, "")
  const physicalSupport = !p.caster && /^Physical Attack Up\b/i.test(clean)
    && (foci.includes("strength") || foci.includes("dexterity"))
  return (researchValue ?? rawValue(clean, stats, p, ownHeroEffect))
    * (physicalSupport ? 2.5 : 1) * situationalFactor(clean, foci, p) * (conditional ? 0.75 : 1)
}

/** Nota 0–10 equivalente ao valor calculado (nota 8 = 1 ponto), para efeitos sem nota da pesquisa. */
export function calculatedNote(name: string, stats: Stat[], hero: string, ownHeroEffect: boolean): number {
  return rawValue(name.replace(/^\[\w+\]\s*/, ""), stats, profileOf(hero), ownHeroEffect) * 8
}

/** Valor base de uma maldição (só a parte numérica: −3 Força no Corsário pesa; −3 Inteligência quase não). */
export function curseBaseValue(stats: Stat[], hero: string): number {
  const p = profileOf(hero)
  let v = 0
  for (const [k, x] of stats) v += statValue(k, x, p)
  return v
}

export { isDefaultWeaponEffect }
