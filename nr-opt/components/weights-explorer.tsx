"use client"

/**
 * /pesos — página interna (sem link no menu) para entender os critérios do otimizador:
 * fórmula, constantes, objetivos das builds de meta, pesos de pesquisa, maldições, focos,
 * valor base por personagem e um raio-x da combinação sugerida.
 * Tudo é lido do código e dos dados reais, então reflete exatamente o que a busca usa.
 */
import { useMemo, useState, type ReactNode } from "react"
import { Loader2Icon } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { useT } from "@/lib/i18n"
import { FOCI, SITUATIONAL } from "@/lib/focus"
import { ATTRS } from "@/lib/summary"
import { GRADE_W, attrWeight } from "@/lib/heroes"
import { TEXT_VALUE, profileOf, statValue } from "@/lib/value"
import {
  HEROES, OPTIMIZER_DATA as D, SCORING, buildsFor, effectByKey, effectBySlug, heroId, makeReviewer,
  type Goal, type MetaBuild, type Mode, type PartyMode, type Tuning,
} from "@/lib/optimizer"
import { useOptimize } from "@/lib/optimizer-client"
import { useSave } from "@/lib/save-store"
import { tuningFor, useWorkspace } from "@/lib/workspace-store"
import { WeightsEditor } from "@/components/weights-editor"
import { cn } from "@/lib/utils"

const fmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 })
const n = (value: number | null | undefined) => value == null ? "—" : fmt.format(value)
const PRIORITY_PT = { high: "alta", normal: "normal", low: "baixa" } as const
const PENALTY_PT = { none: "nenhuma", mild: "leve", strong: "forte" } as const
const TIER_INFO: Record<string, { label: string; text: string }> = {
  free: { label: "free", text: "quase sem custo" },
  unknown: { label: "unknown", text: "sem avaliação da comunidade" },
  once: { label: "once", text: "a 1ª custa pouco; repetir a mesma custa como 'avoid'" },
  painful: { label: "painful", text: "atrapalha de verdade" },
  avoid: { label: "avoid", text: "evitar" },
  never: { label: "never", text: "proibida: a relíquia nem entra na busca (exceto exceções)" },
}

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-3 rounded-2xl border bg-card/40 p-4", className)}>
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function Table({ head, rows, className }: { head: ReactNode[]; rows: ReactNode[][]; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-xl border", className)}>
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/40 text-xs text-muted-foreground">
          <tr>{head.map((h, i) => <th key={i} className="px-3 py-2 font-medium whitespace-nowrap">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row, i) => <tr key={i} className="align-top">{row.map((cell, j) => <td key={j} className="px-3 py-1.5">{cell}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  )
}

const Num = ({ children, tone }: { children: ReactNode; tone?: "good" | "bad" }) => (
  <span className={cn("tabular-nums", tone === "good" && "text-emerald-300", tone === "bad" && "text-rose-300")}>{children}</span>
)
const Code = ({ children }: { children: ReactNode }) => <code className="rounded bg-muted/60 px-1 py-0.5 font-mono text-[11px] break-all">{children}</code>
const Hint = ({ children }: { children: ReactNode }) => <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>

function useEffectName() {
  const t = useT()
  return (slug: string) => {
    const e = effectBySlug(slug)
    return e ? t.effect(e.name) : slug
  }
}

/* ---------- abas ---------- */

function HowItWorks() {
  const S = SCORING
  return (
    <div className="space-y-4">
      <Section title="Nota de uma combinação">
        <Hint>Para cada relíquia, cada linha de efeito vira um <b>item</b> com um valor. A nota da combinação é:</Hint>
        <pre className="overflow-x-auto rounded-xl border bg-background/50 p-3 font-mono text-xs leading-relaxed">{`nota = Σ itens  +  Σ objetivos  −  custo das maldições  −  penalidade de mínimos

item (build de meta)     = ${S.BASE_W_META} × valor base
item (build personalizada) = Σ pontos de foco (normalizados)  +  ${S.BASE_W_CUSTOM} × valor base

cópias do mesmo efeito:
  empilha     → 1ª cópia (menor handle) vale 100%, as outras ${S.EXTRA_STACK * 100}%
  não empilha → só a 1ª cópia conta (nem conta para objetivo)

objetivo da build de meta (peso w pela prioridade), com n = min(acertos, max):
  n ≥ 1                → w × (1 + ${S.EXTRA_STACK} × (n − 1))
  só alternativa       → w × ${S.ALT_FACTOR}
  n < min              → −w  (penalidade)

maldições: custo do tier × multiplicador da build (penalidade de maldição)`}</pre>
      </Section>
      <Section title="A mesma conta, em palavras">
        <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p>A nota de uma build é a soma de três partes: os pontos das linhas de efeito, mais os pontos dos objetivos, menos o custo das maldições.</p>
          <p>
            <b className="text-foreground">Linhas de efeito.</b> Cada linha de cada relíquia tem um valor base, que diz o quanto ela ajuda o personagem
            (aba Valor base). Nas builds de meta esse valor entra com {SCORING.BASE_W_META * 100}% do peso, porque o que mais importa são os objetivos.
            Nas builds personalizadas entra com {SCORING.BASE_W_CUSTOM * 100}%, somado aos pontos dos focos escolhidos.
            Efeitos de outro personagem valem zero.
          </p>
          <p>
            <b className="text-foreground">Efeitos repetidos.</b> Se o mesmo efeito aparece em mais de uma relíquia e ele acumula no jogo, a primeira cópia vale
            inteira e as outras valem {SCORING.EXTRA_STACK * 100}%. Se não acumula, só a primeira conta.
          </p>
          <p>
            <b className="text-foreground">Objetivos.</b> Cada build de meta tem uma lista de efeitos desejados, cada um com um peso pela prioridade:
            alta vale {SCORING.PRIORITY_W.high}, normal vale {SCORING.PRIORITY_W.normal} e baixa vale {SCORING.PRIORITY_W.low}.
            Ter o efeito uma vez dá o peso inteiro; cada vez a mais dá mais {SCORING.EXTRA_STACK * 100}% do peso, até o limite &quot;Máx&quot; do objetivo.
            Ter só uma alternativa (um efeito parecido) dá {SCORING.ALT_FACTOR * 100}% do peso.
            Se um objetivo obrigatório (Mín 1) ficar de fora, a build perde o peso dele.
          </p>
          <p>
            <b className="text-foreground">Maldições.</b> Cada maldição tem um custo conforme o quanto atrapalha (tabela ao lado), multiplicado pela tolerância
            da build: nenhuma não desconta, leve desconta metade, forte desconta inteiro. Maldições marcadas como &quot;never&quot; tiram a relíquia da busca.
            Se a maldição reduz atributo (por exemplo, menos 3 de Força), essa perda também é descontada.
          </p>
          <p className="rounded-xl border border-sky-400/25 bg-sky-400/10 p-3 text-foreground">
            Exemplo: um objetivo de prioridade alta (peso {SCORING.PRIORITY_W.high}) presente em duas relíquias vale {n(SCORING.PRIORITY_W.high)} + {n(SCORING.PRIORITY_W.high * SCORING.EXTRA_STACK)} = {n(SCORING.PRIORITY_W.high * (1 + SCORING.EXTRA_STACK))} pontos.
            Uma maldição &quot;painful&quot; numa build de tolerância leve custa {n(SCORING.CURSE_COST.painful)} pela metade = {n(SCORING.CURSE_COST.painful * SCORING.CURSE_MULT.mild)} ponto.
          </p>
        </div>
      </Section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Constantes">
          <Table head={["Nome", "Valor", "O que faz"]} rows={[
            [<Code key="0">PRIORITY_W</Code>, <span key="1">alta {S.PRIORITY_W.high} · normal {S.PRIORITY_W.normal} · baixa {S.PRIORITY_W.low}</span>, "peso w de cada objetivo pela prioridade"],
            [<Code key="0">EXTRA_STACK</Code>, <Num key="1">{S.EXTRA_STACK}</Num>, "quanto vale cada cópia/acerto a partir do 2º"],
            [<Code key="0">ALT_FACTOR</Code>, <Num key="1">{S.ALT_FACTOR}</Num>, "objetivo cumprido só por alternativa"],
            [<Code key="0">BASE_W_META</Code>, <Num key="1">{S.BASE_W_META}</Num>, "peso do valor base nas builds de meta"],
            [<Code key="0">BASE_W_CUSTOM</Code>, <Num key="1">{S.BASE_W_CUSTOM}</Num>, "peso do valor base nas builds personalizadas"],
            [<Code key="0">FOCUS_SCALE</Code>, <Num key="1">{S.FOCUS_SCALE}</Num>, "o melhor efeito que você tem para um foco vale isto"],
            [<Code key="0">GENERAL_DAMAGE_SUPPORT</Code>, <Num key="1">{S.GENERAL_DAMAGE_SUPPORT}</Num>, "peso do foco Dano quando combinado com um elemento ou status"],
            [<Code key="0">CONDITIONAL</Code>, <Num key="1">{S.CONDITIONAL}</Num>, "efeitos condicionais (foco) valem esta fração; no valor base é 0,75"],
            [<Code key="0">UNSUPPORTED_STATUS</Code>, <Num key="1">{S.UNSUPPORTED_STATUS}</Num>, "fração do valor do efeito enquanto a combinação não tem uma fonte reconhecida do status exigido"],
            [<Code key="0">DEAD_LINE</Code>, <Num key="1">{S.DEAD_LINE}</Num>, "abaixo disto a linha aparece como fraca/morta"],
          ]} />
        </Section>
        <Section title="Custo das maldições">
          <Table head={["Tier", "Custo", "Significado"]} rows={Object.entries(TIER_INFO).map(([tier, info]) => [
            <Badge key="0" variant="outline">{info.label}</Badge>,
            <Num key="1">{tier === "never" ? "proibida" : tier === "once" ? `${S.CURSE_COST.once} → ${S.CURSE_COST.avoid}` : S.CURSE_COST[tier]}</Num>,
            info.text,
          ])} />
          <Hint>Multiplicador pela penalidade da build: nenhuma ×{S.CURSE_MULT.none} · leve ×{S.CURSE_MULT.mild} · forte ×{S.CURSE_MULT.strong}. Builds personalizadas usam ×1.</Hint>
        </Section>
      </div>
      <Section title="Valor base de uma linha">
        <Hint>
          Vale para o personagem independente da build (aba <b>Valor base</b>). Se o efeito tem <b>peso de pesquisa</b> para o personagem (aba <b>Pesos</b>),
          ele substitui o cálculo: <Code>peso / 8 × (magnitude / magnitude de referência)</Code>. Depois multiplica pelo fator situacional
          (efeitos de nicho valem menos) e por 0,75 se for condicional. Força e Destreza também valorizam ataque físico nas builds de combate corpo a corpo.
        </Hint>
        <Hint>
          Linhas ignoradas: efeitos de outro personagem, efeitos só de Profundeza no modo normal ({D.deepOnly.length} efeitos),
          bônus por abate se desligado, efeitos de grupo no modo solo ({SCORING.TRIO_EFFECTS.length} efeitos).
        </Hint>
      </Section>
      <Section title="Busca">
        <Hint>
          Exaustiva com poda (branch &amp; bound) por cálice: testa as relíquias de cada slot e corta ramos cujo teto já fica abaixo da pior opção do ranking.
          O resultado é a melhor combinação possível pela nota acima; a poda só acelera.
        </Hint>
      </Section>
    </div>
  )
}

function GoalsTable({ goals, ownedKeys }: { goals: Goal[]; ownedKeys: Set<number> | null }) {
  const name = useEffectName()
  const owned = (slug: string) => {
    const key = effectBySlug(slug)?.key
    return ownedKeys && key != null ? ownedKeys.has(key) : undefined
  }
  const mark = (slug: string) => {
    const has = owned(slug)
    return has === undefined ? null : <span className={has ? "text-emerald-300" : "text-muted-foreground/60"} title={has ? "você tem" : "não tem no save"}>{has ? "●" : "○"}</span>
  }
  return (
    <Table head={["Efeito", "Prioridade", "w", "Mín", "Máx", "Alternativas (valem 60%)"]} rows={goals.map((g) => [
      <div key="0" className="min-w-56 space-y-0.5">
        <div className="flex gap-1.5">{mark(g.slug)}<span className={cn(g.max === 0 && "text-rose-300 line-through")}>{name(g.slug)}</span></div>
        <div className="flex flex-wrap gap-1"><Code>{g.slug}</Code>{D.deepOnly.includes(g.slug) && <Badge variant="outline">só Profundeza</Badge>}</div>
        {g.note && <p className="text-xs text-muted-foreground">{g.note}</p>}
      </div>,
      g.max === 0 ? <Badge key="1" variant="destructive">proibido</Badge> : PRIORITY_PT[g.priority],
      <Num key="2">{g.max === 0 ? "—" : SCORING.PRIORITY_W[g.priority]}</Num>,
      <Num key="3">{g.min || "—"}</Num>,
      <Num key="4">{g.max}</Num>,
      <ul key="5" className="min-w-48 space-y-0.5 text-xs">{(g.alternatives ?? []).map((a) => <li key={a} className="flex gap-1.5">{mark(a)}{name(a)}</li>)}</ul>,
    ])} />
  )
}

function MetaBuilds({ hero }: { hero: string }) {
  const t = useT()
  const { inventory } = useSave()
  const ownedKeys = useMemo(() => inventory.relics.length ? new Set(inventory.relics.flatMap((r) => r.effects.map((e) => e.key))) : null, [inventory])
  const { own, generic } = useMemo(() => buildsFor(hero), [hero])
  const nf = String(heroId(hero))
  const name = useEffectName()
  const render = (b: MetaBuild) => {
    const characterGoals = b.characterGoals[nf] ?? []
    return (
      <details key={b.id} className="group rounded-2xl border bg-card/40">
        <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-4 py-3">
          <span className="font-medium">{t.build(b).name}</span>
          <Code>{b.id}</Code>
          {b.signature && <Badge>assinatura</Badge>}
          {b.researched && <Badge variant="secondary">pesquisada</Badge>}
          <Badge variant="outline">{b.modes.map((m) => m === "deep" ? "Profundeza" : "Normal").join(" + ")}</Badge>
          <Badge variant="outline">maldição: {PENALTY_PT[b.cursePenalty]} ×{SCORING.CURSE_MULT[b.cursePenalty]}</Badge>
          <span className="ml-auto text-xs text-muted-foreground">{b.goals.length + characterGoals.length} objetivos</span>
        </summary>
        <div className="space-y-3 border-t px-4 py-3">
          {t.build(b).description && <Hint>{t.build(b).description}</Hint>}
          <GoalsTable goals={b.goals} ownedKeys={ownedKeys} />
          {characterGoals.length > 0 && <>
            <h4 className="text-sm font-semibold">Objetivos extras para {t.hero(hero)}</h4>
            <GoalsTable goals={characterGoals} ownedKeys={ownedKeys} />
          </>}
          {!!b.curseExceptions?.length && <p className="text-sm"><span className="text-muted-foreground">Maldições sem custo nesta build:</span> {b.curseExceptions.map(name).join(" · ")}</p>}
          {!!b.keyRelics?.length && <p className="text-sm"><span className="text-muted-foreground">Relíquias-chave:</span> {b.keyRelics.map(t.relic).join(" · ")}</p>}
          {b.source && <p className="text-xs text-muted-foreground">Fonte: {b.source}</p>}
        </div>
      </details>
    )
  }
  return (
    <div className="space-y-4">
      <Hint>
        Objetivos com <b>mín 1</b> são obrigatórios: sem eles a nota perde w. <b>Máx 0</b> proíbe o efeito (a relíquia sai da busca).
        Um efeito do mesmo grupo e nível maior também conta (ex.: &quot;+2&quot; cumpre o objetivo do &quot;+1&quot;).
        {ownedKeys ? " ● você tem no save · ○ não tem (aproximado: só o efeito exato)." : " Importe um save para ver quais efeitos você tem."}
      </Hint>
      <h3 className="text-sm font-semibold text-muted-foreground">Do personagem ({own.length})</h3>
      <div className="space-y-2">{own.map(render)}</div>
      <h3 className="text-sm font-semibold text-muted-foreground">Genéricas ({generic.length})</h3>
      <div className="space-y-2">{generic.map(render)}</div>
    </div>
  )
}

function ResearchWeights({ hero }: { hero: string }) {
  const name = useEffectName()
  const [query, setQuery] = useState("")
  const weights = Object.entries(D.weights[String(heroId(hero))] ?? {}).sort((a, b) => b[1] - a[1])
  const q = query.trim().toLowerCase()
  const rows = weights.filter(([slug]) => !q || slug.toLowerCase().includes(q) || name(slug).toLowerCase().includes(q))
  return (
    <div className="space-y-3">
      <Hint>
        Notas de 0–10 da pesquisa de meta para o personagem. Quando um efeito tem nota, ela vira o valor base da linha:
        <Code>nota / 8 × (magnitude / referência)</Code> — nota 8 equivale a um bom efeito (~1 ponto). O valor base entra na nota com peso
        {` ${SCORING.BASE_W_META}`} (meta) ou {SCORING.BASE_W_CUSTOM} (personalizada).
      </Hint>
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filtrar efeito…" className="max-w-sm" />
      <Table head={["Efeito", "Nota", "Valor base", "Magnitude de referência"]} rows={rows.map(([slug, w]) => {
        const reference = D.weightMagnitudes?.[slug]
        return [
          <div key="0" className="space-y-0.5"><div>{name(slug)}</div><Code>{slug}</Code></div>,
          <Num key="1">{w}</Num>,
          <Num key="2">{n(w / 8)}</Num>,
          <span key="3" className="text-xs text-muted-foreground">{reference ? Object.entries(reference).map(([k, v]) => `${k} ${v}`).join(", ") : "—"}</span>,
        ]
      })} />
      <p className="text-xs text-muted-foreground">{rows.length} de {weights.length} efeitos com nota.</p>
    </div>
  )
}

function Curses({ hero }: { hero: string }) {
  const t = useT()
  const [query, setQuery] = useState("")
  const exceptions = D.characterCurseExceptions?.[String(heroId(hero))] ?? []
  const name = useEffectName()
  const q = query.trim().toLowerCase()
  const byTier = new Map<string, { key: number; label: string }[]>()
  for (const [key, tier] of Object.entries(D.curseTiers)) {
    const e = effectByKey(Number(key))
    const label = e ? t.effect(e.name) : `#${key}`
    if (q && !label.toLowerCase().includes(q) && !(e?.slug.toLowerCase().includes(q))) continue
    byTier.set(tier, [...(byTier.get(tier) ?? []), { key: Number(key), label }])
  }
  return (
    <div className="space-y-3">
      <Hint>
        Custo de cada maldição = custo do tier × multiplicador da build. Além do custo, os números da maldição (ex.: −3 Força) entram
        como item negativo pelo valor base. Exceções do personagem não custam nada.
      </Hint>
      {exceptions.length > 0 && <p className="text-sm"><span className="text-muted-foreground">Exceções de {t.hero(hero)}:</span> {exceptions.map(name).join(" · ")}</p>}
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filtrar maldição…" className="max-w-sm" />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {Object.keys(TIER_INFO).map((tier) => {
          const list = (byTier.get(tier) ?? []).sort((a, b) => a.label.localeCompare(b.label))
          return (
            <Section key={tier} title={`${tier} · ${tier === "never" ? "proibida" : tier === "once" ? `${SCORING.CURSE_COST.once} → ${SCORING.CURSE_COST.avoid}` : SCORING.CURSE_COST[tier]} (${list.length})`}>
              <p className="text-xs text-muted-foreground">{TIER_INFO[tier].text}</p>
              <ul className="max-h-72 space-y-1 overflow-y-auto text-sm">{list.map((c) => <li key={c.key}>{c.label}</li>)}</ul>
            </Section>
          )
        })}
      </div>
    </div>
  )
}

function Foci() {
  const t = useT()
  return (
    <div className="space-y-4">
      <Hint>
        Builds personalizadas somam pontos por foco. Se o efeito tem números relevantes para o foco, usa <b>número × peso</b>; senão usa a regra
        de texto de maior valor (×1,25 por nível &quot;+N&quot;). Cada foco é normalizado: o melhor efeito do seu inventário para ele vale {SCORING.FOCUS_SCALE}.
        Exclusões valem só para as regras de texto.
      </Hint>
      <div className="grid gap-3 lg:grid-cols-2">
        {FOCI.map((f) => (
          <Section key={f.id} title={`${t.focus(f.id)} · ${t.focusGroup(f.group)}`}>
            {f.stats && <Table head={["Stat", "Peso por unidade"]} rows={Object.entries(f.stats).map(([k, w]) => [
              <span key="0">{k.endsWith(".") ? <><Code>{k}*</Code> <span className="text-xs text-muted-foreground">(qualquer)</span></> : <>{t.stat(k)} <Code>{k}</Code></>}</span>,
              <Num key="1" tone={w < 0 ? "bad" : undefined}>{w}</Num>,
            ])} />}
            {!!f.rules?.length && <Table head={["Texto (regex)", "Pontos"]} rows={f.rules.map(([re, w]) => [<Code key="0">{re.source}</Code>, <Num key="1">{w}</Num>])} />}
            {f.exclude && <p className="text-xs text-muted-foreground">Ignora: <Code>{f.exclude.source}</Code></p>}
          </Section>
        ))}
      </div>
      <Section title="Fatores situacionais (efeitos de nicho)">
        <Hint>Multiplicam o valor do efeito. Se o foco pedir exatamente aquilo, o fator sobe para pelo menos 0,7. Efeitos da arma padrão do personagem não são nicho.</Hint>
        <Table head={["Texto (regex)", "Fator", "Exceto com foco"]} rows={SITUATIONAL.map((s) => [
          <Code key="0">{s.re.source}</Code>, <Num key="1">{s.factor}</Num>, s.unless?.map(t.focus).join(", ") ?? "—",
        ])} />
      </Section>
    </div>
  )
}

const BASE_KEYS = [
  "dmg.all", "dmg.physical", "dmg.addedAffinity", "dmg.fire", "dmg.magic", "dmg.lightning", "dmg.holy",
  "taken.physical", "taken.elemental", "taken.fire",
  "rate.maxHpRate", "rate.ultimateArtGaugeRate", "rate.maxMpRate", "rate.maxStaminaRate", "rate.regainRate", "rate.soulRate", "rate.artsConsumptionRate",
  "res.all", "res.poison", "buildup.bleed", "buildup.poison", "skill.uses", "skill.cooldown", "ult.gauge", "hp.pct", "hp.flat", "fp.pct", "fp.flat",
]

function BaseValue({ hero }: { hero: string }) {
  const t = useT()
  const p = profileOf(hero)
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={`Perfil de ${t.hero(hero)}`}>
          <Table head={["Atributo", "Nota", "Escala da arma", "Valor por +1"]} rows={ATTRS.map((a) => [
            t.attr(a)?.[0] ?? a, p.grades[a], (p.weapon.scaling as Record<string, string>)[a] ?? "—", <Num key="3">{n(attrWeight(p, a))}</Num>,
          ])} />
          <p className="text-sm text-muted-foreground">
            Arma padrão: {p.weapon.name} ({p.weapon.type[0]}){p.weapon.confirmed ? "" : " · escala estimada"} · Elementos: {p.elements.join(", ") || "—"} ·
            Status: {p.statuses.join(", ") || "—"}{p.caster ? " · conjurador" : ""}
          </p>
          <p className="text-xs text-muted-foreground">
            Nota → número: {Object.entries(GRADE_W).map(([g, w]) => `${g} ${w}`).join(" · ")}. Força/Destreza/etc.: 0,4 × nota × (0,25 + 0,75 × escala da arma).
          </p>
        </Section>
        <Section title="Efeitos sem número (pelo texto)">
          <Hint>Usado quando o efeito não tem número confiável. Sem regra e sem número: 0,3 (neutro).</Hint>
          <Table head={["Texto (regex)", "Valor"]} rows={TEXT_VALUE.map(([re, v]) => [<Code key="0">{re.source}</Code>, <Num key="1">{v}</Num>])} />
        </Section>
      </div>
      <Section title="Valor base por unidade de stat">
        <Hint>Ex.: &quot;+10% de dano físico&quot; vale 10 × o número da tabela. Negativo em dano recebido/consumo é bom (o sinal já está no número).</Hint>
        <Table head={["Stat", "Chave", "Valor por unidade"]} rows={BASE_KEYS.map((k) => {
          const v = statValue(k, 1, p)
          return [t.stat(k), <Code key="1">{k}</Code>, <Num key="2" tone={v > 0 ? "good" : v < 0 ? "bad" : undefined}>{n(v)}</Num>]
        })} />
      </Section>
    </div>
  )
}

function XRay({ hero, mode, onMode, partyMode, includeKillBonuses, tuning }: { hero: string; mode: Mode; onMode: (m: Mode) => void; partyMode: PartyMode; includeKillBonuses: boolean; tuning: Tuning }) {
  const t = useT()
  const { inventory, byHandle, loading } = useSave()
  const builds = useMemo(() => { const { own, generic } = buildsFor(hero); return [...own, ...generic] }, [hero])
  const [picked, setPicked] = useState<{ hero: string; id: string } | null>(null)
  const buildId = picked?.hero === hero ? picked.id : builds[0]?.id
  const [option, setOption] = useState(0)
  const sel = useMemo(() => ({ kind: "meta" as const, buildId }), [buildId])
  const task = useMemo(() => buildId ? { hero, mode, sel, top: 3, options: { includeKillBonuses, partyMode, ownedVesselsOnly: false, ...tuning } } : null,
    [hero, mode, sel, buildId, includeKillBonuses, partyMode, tuning])
  const { result, loading: searching } = useOptimize(task, inventory, byHandle)
  const reviewer = useMemo(() => makeReviewer(hero, mode, sel, { inventory, includeKillBonuses, partyMode, ...tuning }), [hero, mode, sel, inventory, includeKillBonuses, partyMode, tuning])
  const suggestion = result?.[option] ?? result?.[0]
  const review = suggestion && reviewer ? reviewer(suggestion.relics) : null

  if (!inventory.relics.length) return <Hint>{loading ? "Carregando o save…" : "Importe um save para ver o raio-x."}</Hint>
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select value={buildId} onChange={(e) => { setPicked({ hero, id: e.target.value }); setOption(0) }} className="rounded-lg border bg-background px-2.5 py-1.5 text-sm">
          {builds.map((b) => <option key={b.id} value={b.id}>{t.build(b).name}</option>)}
        </select>
        <Tabs value={mode} onValueChange={(value) => { onMode(value as Mode); setOption(0) }}>
          <TabsList><TabsTrigger value="normal">Normal</TabsTrigger><TabsTrigger value="deep">Profundeza</TabsTrigger></TabsList>
        </Tabs>
        {result && result.length > 1 && <div className="flex gap-1">{result.map((r, i) => (
          <button key={i} type="button" aria-pressed={i === option} onClick={() => setOption(i)}
            className={cn("rounded-lg border px-2.5 py-1 text-xs", i === option ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
            Opção {i + 1} · {n(r.score)}
          </button>
        ))}</div>}
      </div>
      {searching && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2Icon className="size-4 animate-spin" />Calculando…</p>}
      {result && !suggestion && <Hint>Nenhuma combinação encontrada.</Hint>}
      {suggestion && review && <>
        <Hint>
          Nota <b className="text-foreground">{n(suggestion.score)}</b> · {t.vessel(suggestion.vessel)}.
          O <b>crédito na build</b> mostra os pontos atribuídos a cada efeito depois de considerar cópias repetidas, gatilhos e objetivos.
          A <b>variação da nota</b> mostra o impacto de adicionar cada linha e sua maldição ao slot.
        </Hint>
        <div className="grid gap-3 xl:grid-cols-2">
          {suggestion.relics.map((relic, slot) => {
            if (!relic) return <Section key={slot} title={`Slot ${slot + 1} · vazio`}><Hint>Nenhuma relíquia compensa aqui.</Hint></Section>
            const impact = reviewer!(suggestion.relics, slot).slotImpact
            const values = suggestion.lineValues.get(relic.handle)
            return (
              <Section key={slot} title={`Slot ${slot + 1} · ${t.relic(relic.name)}`}>
                <p className="text-sm">Contribuição da relíquia: <Num tone={(impact?.points ?? 0) >= 0 ? "good" : "bad"}>{n(impact?.points)}</Num></p>
                <Table head={["Linha", "Crédito na build", "Variação da nota"]} rows={relic.effects.flatMap((e, i) => {
                  const meta = effectByKey(e.key)
                  const rows: ReactNode[][] = [[
                    <div key="0" className="space-y-0.5"><div>{t.effect(e.name)}</div>{meta && <Code>{meta.slug}{meta.stacks ? " · empilha" : ""}</Code>}</div>,
                    <Num key="1">{n(values?.[i])}</Num>,
                    <Num key="2" tone={(impact?.lines[i]?.effect ?? 0) > 0 ? "good" : undefined}>{n(impact?.lines[i]?.effect)}</Num>,
                  ]]
                  if (e.curse) rows.push([
                    <div key="0" className="pl-3 text-rose-200">↳ {t.effect(e.curse)} <span className="text-xs text-muted-foreground">({D.curseTiers[String(e.curseKey)] ?? "unknown"})</span></div>,
                    "",
                    <Num key="2" tone="bad">{n(impact?.lines[i]?.curse)}</Num>,
                  ])
                  return rows
                })} />
              </Section>
            )
          })}
        </div>
        <Section title="Objetivos nesta combinação">
          <Table head={["Objetivo", "Acertos", "Máx"]} rows={review.detail.map((row) => [
            t.effect(row.label), <Num key="1" tone={row.have ? "good" : undefined}>{row.have}</Num>, <Num key="2">{row.max}</Num>,
          ])} />
          {review.missing.length > 0 && <p className="text-sm text-rose-300">Você não tem: {review.missing.map(t.effect).join(" · ")}</p>}
        </Section>
      </>}
    </div>
  )
}

export function WeightsExplorer() {
  const t = useT()
  const prefs = useWorkspace()
  const [heroPick, setHero] = useState<string | null>(null)
  const [modePick, setMode] = useState<Mode | null>(null)
  const hero = heroPick ?? prefs.hero
  const mode = modePick ?? prefs.mode
  const tuningKey = JSON.stringify(tuningFor(prefs.tuning, hero))
  const tuning = useMemo(() => JSON.parse(tuningKey) as Tuning, [tuningKey])
  return (
    <main className="mx-auto w-full max-w-[1450px] space-y-5 px-4 py-6 sm:px-7">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Pesos e critérios</h1>
        <p className="text-sm text-muted-foreground">Como o otimizador decide as combinações. Tudo aqui vem direto do código e dos dados usados na busca.</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {HEROES.map((h) => (
          <button key={h} type="button" aria-pressed={h === hero} onClick={() => setHero(h)}
            className={cn("rounded-lg border px-2.5 py-1.5 text-sm", h === hero ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
            {t.hero(h)}
          </button>
        ))}
      </div>
      <Tabs defaultValue="how" className="gap-4">
        <TabsList className="h-auto! flex-wrap">
          <TabsTrigger value="how">Como funciona</TabsTrigger>
          <TabsTrigger value="xray">Raio-x</TabsTrigger>
          <TabsTrigger value="edit">Editar</TabsTrigger>
          <TabsTrigger value="builds">Builds de meta</TabsTrigger>
          <TabsTrigger value="weights">Pesos de pesquisa</TabsTrigger>
          <TabsTrigger value="base">Valor base</TabsTrigger>
          <TabsTrigger value="curses">Maldições</TabsTrigger>
          <TabsTrigger value="foci">Focos</TabsTrigger>
        </TabsList>
        <TabsContent value="how"><HowItWorks /></TabsContent>
        <TabsContent value="xray"><XRay hero={hero} mode={mode} onMode={setMode} partyMode={prefs.partyMode} includeKillBonuses={prefs.includeKillBonuses} tuning={tuning} /></TabsContent>
        <TabsContent value="edit"><WeightsEditor hero={hero} /></TabsContent>
        <TabsContent value="builds"><MetaBuilds hero={hero} /></TabsContent>
        <TabsContent value="weights"><ResearchWeights hero={hero} /></TabsContent>
        <TabsContent value="base"><BaseValue hero={hero} /></TabsContent>
        <TabsContent value="curses"><Curses hero={hero} /></TabsContent>
        <TabsContent value="foci"><Foci /></TabsContent>
      </Tabs>
    </main>
  )
}
