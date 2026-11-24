"use client"

import { useMemo } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RelicCard } from "@/components/relic-card"
import { RelicIcon } from "@/components/relic-icon"
import { filterRelics, RelicFilters, useRelicFilters } from "@/components/relic-filters"
import { useT } from "@/lib/i18n"
import { COLORS, type Relic, type RelicSize } from "@/lib/relics"
import { useSave } from "@/lib/save-store"

const SIZE_ORDER: Record<RelicSize, number> = { large: 0, medium: 1, small: 2 }

export function InventoryPanel() {
  const t = useT()
  const [filters, setFilters] = useRelicFilters()
  const { inventory: { relics } } = useSave()
  const filtered = useMemo(() => filterRelics(relics, filters, (relic) => relic), [filters, relics])
  const normal = filtered.filter((r) => !r.deep)
  const deep = filtered.filter((r) => r.deep)
  const hero = filters.hero === "all" ? undefined : filters.hero

  return (
    <section className="flex min-h-0 flex-col rounded-2xl border bg-card/40">
      <div className="space-y-3 border-b p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{t.ui.relicsTitle}</h2>
          <span className="text-sm text-muted-foreground tabular-nums">
            {filtered.length} {t.ui.of} {relics.length}
          </span>
        </div>
        <RelicFilters filters={filters} onChange={setFilters} available={relics} />
      </div>
      <Tabs defaultValue="normal" className="min-h-0 flex-1 gap-0">
        <div className="border-b px-4 py-3">
          <TabsList className="h-10! w-full">
            <TabsTrigger value="normal" className="text-sm">
              {t.ui.normalTab} <span className="text-muted-foreground tabular-nums">{normal.length}</span>
            </TabsTrigger>
            <TabsTrigger value="deep" className="text-sm">
              {t.ui.deepTab} <span className="text-muted-foreground tabular-nums">{deep.length}</span>
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="normal" className="min-h-0 overflow-y-auto p-4">
          <ColorGroups relics={normal} deep={false} hero={hero} />
        </TabsContent>
        <TabsContent value="deep" className="min-h-0 overflow-y-auto p-4">
          <ColorGroups relics={deep} deep hero={hero} />
        </TabsContent>
      </Tabs>
    </section>
  )
}

function ColorGroups({ relics, deep, hero }: { relics: Relic[]; deep: boolean; hero?: string }) {
  const t = useT()
  if (!relics.length)
    return <p className="py-12 text-center text-sm text-muted-foreground">{t.ui.none}</p>
  return (
    <div className="space-y-8">
      {COLORS.map((c) => {
        const list = relics
          .filter((r) => r.color === c)
          .sort((a, b) => SIZE_ORDER[a.size] - SIZE_ORDER[b.size] || t.relic(a.name).localeCompare(t.relic(b.name)))
        if (!list.length) return null
        return (
          <div key={c}>
            <div className="sticky top-0 z-10 -mx-4 mb-3 flex items-center gap-2 bg-background/90 px-4 py-2 backdrop-blur">
              <RelicIcon iconId={list.find((r) => r.size === "large")?.iconId ?? list[0].iconId} color={c} size="large" deep={deep} className="size-8" />
              <h3 className="font-semibold" style={{ color: `var(--relic-${c.toLowerCase()})` }}>
                {t.color(c)}
              </h3>
              <span className="text-sm text-muted-foreground tabular-nums">{list.length}</span>
              <div className="ml-2 h-px flex-1" style={{ background: `var(--relic-${c.toLowerCase()})`, opacity: 0.3 }} />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((r) => (
                <RelicCard
                  key={r.id}
                  name={r.name}
                  iconId={r.iconId}
                  color={r.color}
                  size={r.size}
                  deep={r.deep}
                  unique={r.kind === "UniqueRelic"}
                  effects={r.effects}
                  hero={hero}
                />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
