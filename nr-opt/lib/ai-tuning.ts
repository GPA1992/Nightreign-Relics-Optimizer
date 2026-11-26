/**
 * Perfil "Gerado por IA": notas 0–10 por efeito e personagem, pensadas para builds fortes e práticas.
 *
 * Premissas (a partir dos ajustes manuais do usuário no Selvagem):
 *  1. Zera o que só funciona numa build específica: arma que não é a do personagem, "3+ armas do tipo",
 *     troca de skill da arma, arremessáveis, itens no início, escola de magia para quem não conjura,
 *     status/elemento que o kit não usa, efeitos de troca ("aumenta X, reduz Y"), economia de runas.
 *  2. Bônus condicionais valem pela fração do tempo em que estão ativos (crítico, contra-ataque, HP baixo…).
 *     O cálculo padrão lia "crítico +23%" como +23% de dano sempre, acima de "ataque físico +6%" que vale sempre.
 *     Exceção: efeito que é objetivo (ou alternativa) de uma build de meta própria do personagem nunca é zerado
 *     (as builds genéricas, de status, arremessáveis etc., valem para todos e não protegem).
 *  3. A escala vem da estatística do próprio personagem: o percentil 95 dos efeitos úteis vira nota 10.
 *     Onde a pesquisa de meta tem nota, entra a média entre pesquisa e cálculo.
 * O desconto de nicho do otimizador continua valendo por cima (para o que não foi zerado).
 */
import { OPTIMIZER_DATA as D, HEROES, buildsFor, heroId } from "@/lib/optimizer"
import { SITUATIONAL } from "@/lib/focus"
import { isDefaultWeaponEffect } from "@/lib/heroes"
import { type Effect, type ScoringInventory } from "@/lib/relics"
import { calculatedNote, profileOf } from "@/lib/value"
import type { TuningSettings } from "@/lib/workspace-store"

export const AI_PRESET_NAME = "Gerado por IA"

const STATUS_WORDS: Record<string, RegExp> = {
  bleed: /blood ?loss|hemorrhage/i,
  poison: /poison/i,
  rot: /scarlet rot|\brot\b/i,
  frost: /frost/i,
  sleep: /sleep/i,
  madness: /madness/i,
  death: /death ?blight/i,
}

/** Efeitos que só servem para uma build montada em volta deles. */
const BUILD_SPECIFIC = [
  /with 3\+ .+ Equipped/i,
  /Dormant Power Helps Discover/i,
  /Changes compatible armament's/i,
  /Throwing Knife|Throwing Pot|Glintstone and Gravity Stone|Roar & Breath|Perfuming Arts/i,
  /in possession at start of expedition/i,
  /rune discount|Treasure marked|Earn Runes|Item Discovery|rune acquisition/i,
  /grease/i,
  /Gesture|Conceals Self/i,
  /medicinal boluses/i,
  /Improved .+, Reduced /i,
]

/** Fração do tempo em que o bônus está ativo, para efeitos condicionais comuns. */
const UPTIME: [RegExp, number, string?][] = [
  [/Guard Counter|successful guarding|while guarding/i, 0.2, "Guardian"],
  [/Critical Hit/i, 0.3],
  [/When Knocked Back/i, 0.3],
  [/Skill Attack Power/i, 0.35],
  [/Initial Standard Attack/i, 0.4],
  [/Taking attacks improves/i, 0.4],
  [/Switching Weapons/i, 0.15],
  [/Stance-Breaking/i, 0.5],
  [/at Low HP|when HP is low/i, 0.3],
  [/Thrusting Counterattack/i, 0.15],
  [/Successive Attacks/i, 0.6],
  [/Post-Damage Attacks/i, 0.8],
  [/Landing Attacks/i, 0.8],
]

/** Só ajudam aliados (contam no trio). */
const ALLY_ONLY = /but not for self|Also Heals Allies|confer effect to all nearby allies|for nearby allies/i

const round = (v: number) => Math.round(v * 2) / 2

function percentile(values: number[], p: number) {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))]
}

type Judgement = { zero: true } | { zero: false; fixed?: number; uptime: number }

function judge(name: string, hero: string, caster: boolean): Judgement {
  const p = profileOf(hero)
  const clean = name.replace(/^\[\w+\]\s*/, "")
  if (BUILD_SPECIFIC.some((re) => re.test(clean))) return { zero: true }
  // arma/escola de magia específica: só vale se for a do personagem (ou se ele conjura)
  const niche = SITUATIONAL.find((s) => s.re.test(clean))
  if (niche && niche.factor <= 0.35) {
    if (isDefaultWeaponEffect(p, clean)) return { zero: false, uptime: 1 }
    if (caster && /Sorcer|Incantation/i.test(clean)) return { zero: false, uptime: 0.6 }
    return { zero: true }
  }
  if (/^Improved (Sorceries|Incantations)/i.test(clean) && !caster) return { zero: true }
  // status: só os que o kit aplica (inclui "em volta" e "contra inimigo com…" e "arma inicial causa…")
  for (const [status, re] of Object.entries(STATUS_WORDS)) {
    if (!re.test(clean) || /Resistance/i.test(clean)) continue
    if (/in Vicinity|afflicted enemy|inflicts|Builds Up|Continually|Causes/i.test(clean) && !p.statuses.includes(status)) return { zero: true }
  }
  // arma inicial com elemento que o personagem não usa
  const element = /Starting armament deals (fire|magic|lightning|holy) damage/i.exec(clean)?.[1]?.toLowerCase()
  if (element && !p.elements.includes(element)) return { zero: true }
  if (ALLY_ONLY.test(clean)) return { zero: false, fixed: 1, uptime: 1 }
  // afinidade só soma na parte elemental do dano: pouco para quem bate com arma física
  if (/Affinity Attack Power/i.test(clean) && !caster) return { zero: false, uptime: 0.45 }
  for (const [re, uptime, strongFor] of UPTIME) if (re.test(clean)) return { zero: false, uptime: strongFor === hero ? 0.8 : uptime }
  return { zero: false, uptime: 1 }
}

/** Gera as notas para todos os personagens. Os números dos efeitos vêm das relíquias do save, quando houver. */
export function generateAiTuning(inventory: ScoringInventory): TuningSettings {
  const curses = new Set(Object.keys(D.curseTiers).map(Number))
  const instances = new Map<number, Effect>()
  for (const relic of inventory.relics) for (const effect of relic.effects) if (!instances.has(effect.key)) instances.set(effect.key, effect)

  const notes: TuningSettings["notes"] = {}
  for (const hero of HEROES) {
    const nf = heroId(hero)
    const profile = profileOf(hero)
    const research = D.weights[String(nf)] ?? {}
    const caster = !!profile.caster
    const scaled: { slug: string; value: number }[] = []
    // objetivos das builds de meta próprias do personagem: a build depende deles, então não zera
    const goals = new Set(buildsFor(hero).own.flatMap((b) => [...b.goals, ...(b.characterGoals[String(nf)] ?? [])])
      .filter((g) => g.max > 0).flatMap((g) => [g.slug, ...(g.alternatives ?? [])]))
    const out: Record<string, number> = {}
    for (const [k, meta] of Object.entries(D.effects)) {
      const key = Number(k)
      if (curses.has(key) || (meta.nf != null && meta.nf !== nf)) continue
      const judged = judge(meta.name, hero, caster)
      const verdict: Judgement = judged.zero && goals.has(meta.slug) ? { zero: false, uptime: 1 } : judged
      if (verdict.zero) {
        out[meta.slug] = 0
        continue
      }
      if (verdict.fixed !== undefined) {
        out[meta.slug] = verdict.fixed
        continue
      }
      const own = meta.nf === nf
      const stats = instances.get(key)?.stats ?? []
      const known = research[meta.slug]
      // exclusivo sem número: o cálculo só dá o piso 1,2 (nota 9,6), que não diz nada; usa a pesquisa ou fica baixo (3)
      const value = own && !stats.length ? (known ?? 3)
        : known !== undefined ? (known + calculatedNote(meta.name, stats, hero, own) * verdict.uptime) / 2
        : calculatedNote(meta.name, stats, hero, own) * verdict.uptime
      scaled.push({ slug: meta.slug, value: Math.max(0, value) })
    }
    // escala do personagem: o percentil 95 dos efeitos úteis vira 10
    const top = Math.max(8, percentile(scaled.map((s) => s.value).filter((v) => v > 0), 0.95))
    for (const { slug, value } of scaled) out[slug] = Math.min(10, round(value * 10 / top))
    notes[hero] = out
  }
  return { notes }
}
