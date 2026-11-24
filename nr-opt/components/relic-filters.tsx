"use client"

import { useMemo, useState, type Ref } from "react"
import { Combobox } from "@base-ui/react/combobox"
import { ChevronDownIcon, SearchIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useT } from "@/lib/i18n"
import { effectPt } from "@/lib/i18n-effects"
import { HEROES } from "@/lib/optimizer"
import { COLORS, type Relic, type RelicColor, type RelicSize } from "@/lib/relics"
import { cn } from "@/lib/utils"

const SIZES: RelicSize[] = ["large", "medium", "small"]
type CurseFilter = "all" | "clean" | "cursed"
type Filters = { query: string; hero: string; curse: CurseFilter; colors: RelicColor[]; sizes: RelicSize[]; effects: string[] }
const EMPTY: Filters = { query: "", hero: "all", curse: "all", colors: [], sizes: [], effects: [] }

export function useRelicFilters() {
  return useState(EMPTY)
}

const normalize = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
const stem = (name: string) => name.replace(/\s+\+\d+$/, "")

type EffectOption = { value: string; name: string; label: string; everyLevel: boolean }

export function listEffectOptions(relics: Relic[], localize: (name: string) => string): EffectOption[] {
  const options = new Map<string, EffectOption>()
  for (const { effects } of relics) for (const { name } of effects) {
    const base = stem(name)
    if (base !== name) options.set(`levels:${base}`, { value: `levels:${base}`, name: base, label: localize(base), everyLevel: true })
    options.set(name, { value: name, name, label: localize(name), everyLevel: false })
  }
  return [...options.values()].sort((a, b) => a.label.localeCompare(b.label))
}

export function filterRelics<T>(items: T[], filters: Filters, readRelic: (item: T) => Relic): T[] {
  const terms = normalize(filters.query.trim()).split(/\s+/).filter(Boolean)
  return items.filter((item) => {
    const relic = readRelic(item)
    const search = terms.length ? normalize(relic.search) : ""
    return terms.every((term) => search.includes(term)) &&
      (!filters.colors.length || filters.colors.includes(relic.color)) &&
      (!filters.sizes.length || filters.sizes.includes(relic.size)) &&
      filters.effects.every((filter) => relic.effects.some(({ name }) => name === filter || `levels:${stem(name)}` === filter)) &&
      (filters.hero === "all" || relic.effects.some((e) => e.hero === filters.hero)) &&
      (filters.curse === "all" || (filters.curse === "cursed") === relic.categories.includes("curse"))
  })
}

export function RelicFilters({ filters, onChange, searchRef, slotColor = "Any", children, onClear, available }: {
  filters: Filters; onChange: (filters: Filters) => void; searchRef?: Ref<HTMLInputElement>
  slotColor?: RelicColor | "Any"; children?: React.ReactNode; onClear?: () => void; available: Relic[]
}) {
  const t = useT()
  const [effectQuery, setEffectQuery] = useState("")
  const heroItems = [{ value: "all", label: t.ui.anyHero }, ...HEROES.map((hero) => ({ value: hero, label: t.hero(hero) }))]
  const curseOptions: { value: CurseFilter; label: string }[] = [
    { value: "all", label: t.ui.curseAll }, { value: "clean", label: t.ui.curseClean }, { value: "cursed", label: t.ui.curseOnly },
  ]
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => onChange({ ...filters, [key]: value })
  return (
    <div className="space-y-3">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input ref={searchRef} value={filters.query} onChange={(e) => set("query", e.target.value)} placeholder={t.ui.search}
          aria-label={t.ui.searchRelicFilter} className="w-full pl-9" />
      </div>
      <EffectFilters relics={available} selected={filters.effects} query={effectQuery} onQuery={setEffectQuery} onChange={(effects) => set("effects", effects)} />
      <div className="flex flex-wrap items-center gap-2">
        <Select items={heroItems} value={filters.hero} onValueChange={(value) => set("hero", value ?? "all")}>
          <SelectTrigger className="min-w-36 flex-1" aria-label={t.ui.character}><SelectValue /></SelectTrigger>
          <SelectContent>{heroItems.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
        </Select>
        <Select items={curseOptions} value={filters.curse} onValueChange={(value) => set("curse", value ?? "all")}>
          <SelectTrigger className="min-w-36 flex-1" aria-label={t.ui.curse}><SelectValue /></SelectTrigger>
          <SelectContent>{curseOptions.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
        </Select>
        {children}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div role="group" aria-label={t.ui.filterColor} className="flex flex-wrap gap-1">
          {COLORS.map((color) => (
            <Chip key={color} disabled={slotColor !== "Any"} on={slotColor === color || filters.colors.includes(color)} onClick={() => set("colors", toggle(filters.colors, color))}>
              <span className="size-2 rounded-full bg-[var(--chip-color)]" style={{ "--chip-color": `var(--relic-${color.toLowerCase()})` } as React.CSSProperties} />{t.color(color)}
            </Chip>
          ))}
        </div>
        <div role="group" aria-label={t.ui.filterSize} className="flex flex-wrap gap-1">
          {SIZES.map((size) => <Chip key={size} on={filters.sizes.includes(size)} onClick={() => set("sizes", toggle(filters.sizes, size))}>{t.size(size)}</Chip>)}
        </div>
      </div>
      <div className="flex justify-end">
        <Button variant="ghost" size="xs" className="ml-auto" onClick={() => { onChange(EMPTY); setEffectQuery(""); onClear?.() }}><XIcon />{t.ui.clear}</Button>
      </div>
    </div>
  )
}

function EffectFilters({ relics, selected, query, onQuery, onChange }: {
  relics: Relic[]; selected: string[]; query: string; onQuery: (query: string) => void; onChange: (values: string[]) => void
}) {
  const t = useT()
  const options = useMemo(() => listEffectOptions(relics, t.effect), [relics, t])
  const searchable = options.filter((option) => !selected.includes(option.value))
  return (
    <div className="space-y-2">
      <Combobox.Root<EffectOption> items={searchable} value={null} inputValue={query} onInputValueChange={onQuery} openOnInputClick autoHighlight
        itemToStringLabel={(option) => option.label}
        filter={(option, input) => {
          const text = normalize(`${option.name} ${effectPt(option.name)}`)
          return normalize(input.trim()).split(/\s+/).every((term) => text.includes(term))
        }}
        onValueChange={(option) => { if (option) { onChange([...selected, option.value]); onQuery("") } }}>
        <div className="relative">
          <Combobox.Input render={<Input />} className="w-full pr-9" placeholder={t.ui.filterEffect} aria-label={t.ui.filterEffect} />
          <Combobox.Trigger className="absolute inset-y-0 right-0 grid w-9 place-items-center text-muted-foreground" aria-label={t.ui.showEffects}>
            <ChevronDownIcon className="size-4" />
          </Combobox.Trigger>
        </div>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={5} align="start" className="z-50">
            <Combobox.Popup className="w-(--anchor-width) rounded-lg border bg-popover p-1 shadow-xl">
              <Combobox.Empty className="p-2 text-sm text-muted-foreground empty:p-0">{t.ui.noEffects}</Combobox.Empty>
              <Combobox.List className="max-h-56 overflow-auto overscroll-contain">
                {(option: EffectOption) => <Combobox.Item key={option.value} value={option}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm data-highlighted:bg-muted">
                  <span>{option.label}</span>
                  {option.everyLevel && <span className="shrink-0 text-xs text-muted-foreground">{t.ui.anyEffectLevel}</span>}
                </Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {selected.length > 0 && <div className="flex flex-wrap items-center gap-1.5">
        {selected.map((value) => {
          const label = options.find((option) => option.value === value)?.label ?? t.effect(value.replace(/^levels:/, ""))
          return <button type="button" key={value} onClick={() => onChange(selected.filter((item) => item !== value))}
            aria-label={`${t.ui.removeEffectFilter} ${label}`} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-400/15 px-2 py-1 text-xs text-sky-100 hover:bg-sky-400/25">
            <span className="min-w-0 truncate">{label}</span><XIcon className="size-3 shrink-0" />
          </button>
        })}
        {selected.length > 1 && <span className="text-xs text-muted-foreground">{t.ui.matchAllEffects}</span>}
      </div>}
    </div>
  )
}

function Chip({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={cn(
    "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors",
    on ? "border-sky-400/35 bg-sky-400/15 text-sky-100" : "enabled:hover:bg-muted disabled:opacity-40"
  )}>{children}</button>
}

function toggle<T>(items: T[], value: T): T[] {
  return items.includes(value) ? items.filter((item) => item !== value) : [...items, value]
}
