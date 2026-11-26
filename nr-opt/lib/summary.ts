/**
 * Junta os números de todas as relíquias equipadas num resumo:
 *  - atributos, resistências, usos de skill etc. somam (+3 e +3 = +6)
 *  - porcentagens de dano, dano recebido e taxas multiplicam, como no jogo
 *    (+10% e +10% = +21%; −10% de dano recebido duas vezes = −19%)
 * Efeitos condicionais (só ativos em certa situação) ficam numa linha separada.
 */
import { activeEffects, dedupeStacking, type EffectOptions } from "@/lib/optimizer"
import type { Relic, Stat } from "@/lib/relics"

export const ATTRS = ["vigor", "mind", "endurance", "strength", "dexterity", "intelligence", "faith", "arcane"] as const
export type Attr = (typeof ATTRS)[number]

const MULTIPLICATIVE = /^(dmg|taken|rate|skill\.cooldown)/

/** Para estas chaves, número menor é melhor (menos dano recebido, menos custo, recarga menor). */
const LOWER_IS_BETTER = /^(taken\.|rate\.(toughnessDamageCutRate|artsConsumptionRate|magicConsumptionRate|miracleConsumptionRate|goodsConsumptionRate)|skill\.cooldown)/

export const isGood = (key: string, value: number) => (LOWER_IS_BETTER.test(key) ? value < 0 : value > 0)

export type Summary = {
  attrs: Record<Attr, number>
  always: Map<string, number>
  situational: Map<string, number>
  curses: Map<string, number>
  /** efeitos sem número (gatilhos, troca de skill, efeitos de personagem…) */
  special: string[]
  effects: number
  curseCount: number
}

function add(map: Map<string, number>, [key, value]: Stat) {
  const cur = map.get(key)
  if (cur === undefined) map.set(key, value)
  else if (MULTIPLICATIVE.test(key)) map.set(key, ((1 + cur / 100) * (1 + value / 100) - 1) * 100)
  else map.set(key, cur + value)
}

export function summarize(relics: (Relic | null)[], nf: number, options?: EffectOptions): Summary {
  const list = dedupeStacking(activeEffects(relics.filter((r): r is Relic => !!r), nf, options))
  const attrs = Object.fromEntries(ATTRS.map((a) => [a, 0])) as Record<Attr, number>
  const always = new Map<string, number>()
  const situational = new Map<string, number>()
  const curses = new Map<string, number>()
  const special = new Set<string>()
  let curseCount = 0

  for (const { effect: e } of list) {
    if (!e.stats.length) special.add(e.name)
    for (const s of e.stats) {
      if (s[0].startsWith("attr.") && !e.conditional) attrs[s[0].slice(5) as Attr] += s[1]
      else add(e.conditional ? situational : always, s)
    }
  }
  for (const relic of relics) {
    for (const e of relic?.effects ?? []) {
      if (!e.curse) continue
      curseCount++
      for (const s of e.curseStats) {
        if (s[0].startsWith("attr.") && !e.curseConditional) attrs[s[0].slice(5) as Attr] += s[1]
        add(curses, s)
      }
    }
  }
  return { attrs, always, situational, curses, special: [...special], effects: list.length, curseCount }
}
