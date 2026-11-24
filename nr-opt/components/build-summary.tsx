"use client"

import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n"
import { type DetailRow } from "@/lib/optimizer"
import { ATTRS, isGood, type Summary } from "@/lib/summary"

function StatChip({ k, v, tone }: { k: string; v: number; tone?: "curse" | "muted" }) {
  const t = useT()
  const good = isGood(k, v)
  return (
    <span
      className={cn(
        "inline-flex max-w-full flex-wrap items-baseline gap-x-2 rounded-lg border px-2 py-1",
        tone === "curse" ? "border-curse/30 bg-curse/10" : tone === "muted" ? "border-dashed bg-transparent" : "bg-muted/40"
      )}
    >
      <span className={cn("text-xs", tone === "curse" ? "text-curse" : "text-muted-foreground")}>{t.stat(k)}</span>
      <span
        className={cn(
          "text-sm font-semibold tabular-nums",
          tone === "curse" ? "text-curse" : good ? "text-emerald-400" : "text-curse"
        )}
      >
        {t.statValue(k, v)}
      </span>
    </span>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <h4 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{title}</h4>
      {children}
    </div>
  )
}

const sorted = (m: Map<string, number>) => [...m.entries()].filter(([, v]) => Math.abs(v) >= 0.05).sort((a, b) => a[0].localeCompare(b[0]))

export function BuildSummary({ summary, ratings }: { summary: Summary; ratings: DetailRow[] }) {
  const t = useT()
  const always = sorted(summary.always)
  const situational = sorted(summary.situational)
  const curses = sorted(summary.curses).filter(([k]) => !k.startsWith("attr."))
  const anyAttr = ATTRS.some((a) => summary.attrs[a] !== 0)
  const points = new Intl.NumberFormat(t.lang === "pt" ? "pt-BR" : "en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const labels = t.lang === "pt"
    ? { damage: "Dano", tank: "Defesa", skill: "Recarga e usos", sustain: "Sustentação", ult: "Arte Suprema" }
    : { damage: "Damage", tank: "Defense", skill: "Cooldown & uses", sustain: "Sustain", ult: "Ultimate Art" }

  return (
    <div className="space-y-4 rounded-2xl border border-primary/30 bg-primary/5 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{t.ui.summary}</h3>
        <span className="text-xs text-muted-foreground">
          {summary.effects} {t.lang === "pt" ? "efeitos" : "effects"}
          {summary.curseCount ? ` · ${summary.curseCount} ${t.ui.curses.toLowerCase()}` : ""}
        </span>
      </div>

      {ratings.length > 0 && <Section title={t.ui.ratings}>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5" title={t.ui.ratingHint}>
          {ratings.map(({ label, points: value = 0 }) => (
            <div key={label} className="min-w-0 rounded-lg border bg-background/40 px-2.5 py-2">
              <p className="text-xs text-muted-foreground">{labels[label as keyof typeof labels] ?? t.focus(label)}</p>
              <p className={cn("mt-0.5 font-semibold tabular-nums", value < 0 ? "text-curse" : "text-sky-200")}>{points.format(value)} <span className="text-xs font-normal text-muted-foreground">pts</span></p>
            </div>
          ))}
        </div>
      </Section>}

      {anyAttr && <Section title={t.ui.attributes}>
        <div className="flex flex-wrap gap-1.5">
          {ATTRS.filter((key) => summary.attrs[key]).map((key) => <StatChip key={key} k={`attr.${key}`} v={summary.attrs[key]} />)}
        </div>
      </Section>}

      {always.length > 0 && (
        <Section title={t.ui.always}>
          <div className="flex flex-wrap gap-1.5">
            {always.map(([k, v]) => (
              <StatChip key={k} k={k} v={v} />
            ))}
          </div>
        </Section>
      )}

      {situational.length > 0 && (
        <Section title={t.ui.situational}>
          <div className="flex flex-wrap gap-1.5">
            {situational.map(([k, v]) => (
              <StatChip key={k} k={k} v={v} tone="muted" />
            ))}
          </div>
        </Section>
      )}

      {curses.length > 0 && (
        <Section title={t.ui.curses}>
          <div className="flex flex-wrap gap-1.5">
            {curses.map(([k, v]) => (
              <StatChip key={k} k={k} v={v} tone="curse" />
            ))}
          </div>
        </Section>
      )}

      {summary.special.length > 0 && <Section title={t.ui.specialEffects}>
        <div className="flex flex-wrap gap-1.5">
          {summary.special.map((name) => <span key={name} className="rounded-lg border border-dashed px-2 py-1 text-xs text-muted-foreground">{t.effect(name).replace(/^\[\w+\]\s*/, "")}</span>)}
        </div>
      </Section>}
      {!always.length && !situational.length && !anyAttr && !summary.special.length && <p className="text-sm text-muted-foreground">{t.ui.noNumbers}</p>}
    </div>
  )
}
