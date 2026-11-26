"use client"

/**
 * Aba "Editar" de /pesos: nota 0–10 de cada efeito por personagem, pesos do valor base
 * e predefinições salvas. As mudanças valem na hora para a bancada e a biblioteca (ficam no navegador).
 */
import { useMemo, useState } from "react"
import { BanIcon, DownloadIcon, MinusIcon, SparklesIcon, UploadIcon, PlusIcon, RotateCcwIcon, SaveIcon, ThumbsDownIcon, Trash2Icon } from "lucide-react"
import { StatusIcon } from "@/components/relic-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useT } from "@/lib/i18n"
import { situationalFactor } from "@/lib/focus"
import { OPTIMIZER_DATA as D, SCORING, heroId, isKillBonus, needsTrio } from "@/lib/optimizer"
import { CATEGORIES, effectCategories, type Category, type Effect } from "@/lib/relics"
import { useSave } from "@/lib/save-store"
import { calculatedNote, profileOf } from "@/lib/value"
import { AI_PRESET_NAME, generateAiTuning } from "@/lib/ai-tuning"
import { BASE_WEIGHT_RANGE, NOTE_PRESETS, NOTE_RANGE, sameTuning, tuningSize, validTuning, updateWorkspace, useWorkspace, type TuningSettings } from "@/lib/workspace-store"
import { cn } from "@/lib/utils"

const fmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 })
const STEP = 0.5
const round2 = (v: number) => Math.round(v * 100) / 100
const clampNote = (v: number) => round2(Math.min(NOTE_RANGE[1], Math.max(NOTE_RANGE[0], v)))
const same = (a: number, b: number) => Math.abs(a - b) < 1e-6

type Row = {
  key: number
  slug: string
  name: string
  label: string
  effect?: Effect
  copies: number
  stacks: boolean
  research?: number
  defaultNote: number
  note: number
  edited: boolean
  factor: number
  magnitude: number
  categories: Category[]
  flags: string[]
}

function setNote(hero: string, slug: string, note: number | undefined) {
  updateWorkspace((prefs) => {
    const heroNotes = { ...(prefs.tuning.notes[hero] ?? {}) }
    if (note === undefined) delete heroNotes[slug]
    else heroNotes[slug] = note
    const notes = { ...prefs.tuning.notes, [hero]: heroNotes }
    if (!Object.keys(heroNotes).length) delete notes[hero]
    return { ...prefs, tuning: { ...prefs.tuning, notes } }
  })
}

const setTuning = (tuning: TuningSettings) => updateWorkspace((prefs) => ({ ...prefs, tuning }))

function BaseWeight({ label, value, fallback, onChange }: { label: string; value?: number; fallback: number; onChange: (v?: number) => void }) {
  const current = value ?? fallback
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <Input type="number" min={BASE_WEIGHT_RANGE[0] * 100} max={BASE_WEIGHT_RANGE[1] * 100} step={5} value={Math.round(current * 100)}
        onChange={(e) => {
          const v = Number(e.target.value) / 100
          if (Number.isFinite(v)) onChange(same(v, fallback) ? undefined : Math.min(BASE_WEIGHT_RANGE[1], Math.max(BASE_WEIGHT_RANGE[0], v)))
        }}
        className={cn("h-8 w-20 text-right tabular-nums", value !== undefined && "border-amber-300/50 text-amber-200")} />
      <span className="text-muted-foreground">%</span>
      {value !== undefined && <button type="button" onClick={() => onChange(undefined)} className="text-xs text-muted-foreground underline">padrão {fallback * 100}%</button>}
    </label>
  )
}

const newId = () => crypto.randomUUID?.() ?? `w-${Date.now()}-${Math.random().toString(36).slice(2)}`

/** Baixa a predefinição como arquivo .json (para guardar ou compartilhar). */
function download(preset: { name: string; tuning: TuningSettings; savedAt: number }) {
  const blob = new Blob([JSON.stringify({ kind: "nr-opt-tuning", version: 1, ...preset }, null, 2)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `${preset.name.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "predefinicao"}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Presets({ tuning }: { tuning: TuningSettings }) {
  const { tuningPresets, activeTuningPreset } = useWorkspace()
  const { inventory } = useSave()
  const [importError, setImportError] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [confirmReset, setConfirmReset] = useState(false)
  const active = tuningPresets.find((p) => p.id === activeTuningPreset)
  const dirty = active ? !sameTuning(active.tuning, tuning) : false

  const saveNew = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    const existing = tuningPresets.find((p) => p.name === trimmed)
    const id = existing?.id ?? crypto.randomUUID?.() ?? `w-${Date.now()}`
    updateWorkspace((prefs) => ({
      ...prefs,
      activeTuningPreset: id,
      tuningPresets: [{ id, name: trimmed, tuning: prefs.tuning, savedAt: Date.now() }, ...prefs.tuningPresets.filter((p) => p.id !== id)],
    }))
    setName("")
  }
  /** salva (ou substitui) uma predefinição com este nome e passa a usá-la */
  const store = (presetName: string, next: TuningSettings) => updateWorkspace((prefs) => {
    const id = prefs.tuningPresets.find((p) => p.name === presetName)?.id ?? newId()
    return {
      ...prefs, tuning: next, activeTuningPreset: id,
      tuningPresets: [{ id, name: presetName, tuning: next, savedAt: Date.now() }, ...prefs.tuningPresets.filter((p) => p.id !== id)],
    }
  })
  const importFile = async (file: File) => {
    setImportError(null)
    try {
      const data = JSON.parse(await file.text())
      const list = Array.isArray(data) ? data : [data]
      const valid = list.filter((p) => p && typeof p.name === "string" && p.tuning)
      if (!valid.length) throw new Error()
      for (const p of valid) store(`${p.name}`.slice(0, 80), validTuning(p.tuning))
    } catch {
      setImportError("Arquivo inválido: use um .json exportado por esta página.")
    }
  }
  const saveInto = (id: string) => updateWorkspace((prefs) => ({
    ...prefs,
    activeTuningPreset: id,
    tuningPresets: prefs.tuningPresets.map((x) => x.id === id ? { ...x, tuning: prefs.tuning, savedAt: Date.now() } : x),
  }))
  const apply = (id: string) => updateWorkspace((prefs) => {
    const preset = prefs.tuningPresets.find((x) => x.id === id)
    return preset ? { ...prefs, tuning: preset.tuning, activeTuningPreset: id } : prefs
  })
  const remove = (id: string) => updateWorkspace((prefs) => ({
    ...prefs,
    activeTuningPreset: prefs.activeTuningPreset === id ? undefined : prefs.activeTuningPreset,
    tuningPresets: prefs.tuningPresets.filter((x) => x.id !== id),
  }))

  return (
    <div className="space-y-3 rounded-2xl border bg-card/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Predefinições</h3>
        <Button variant="outline" size="sm" onClick={() => {
          if (!confirmReset) { setConfirmReset(true); return }
          updateWorkspace((prefs) => ({ ...prefs, tuning: { notes: {} }, activeTuningPreset: undefined }))
          setConfirmReset(false)
        }} onBlur={() => setConfirmReset(false)} disabled={!tuningSize(tuning) && !active}>
          <RotateCcwIcon />{confirmReset ? "Clique de novo para confirmar" : "Resetar tudo para o padrão"}
        </Button>
      </div>
      <div className={cn("flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-sm", dirty ? "border-amber-300/40 bg-amber-300/10" : "bg-background/40")}>
        <span className="text-muted-foreground">Em uso:</span>
        <b>{active ? active.name : tuningSize(tuning) ? "ajustes sem predefinição" : "padrão do site"}</b>
        {dirty && <span className="text-amber-200">· alterações não salvas</span>}
        {active && dirty && <Button size="sm" className="ml-auto" onClick={() => saveInto(active.id)}><SaveIcon />Salvar em &quot;{active.name}&quot;</Button>}
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-violet-400/25 bg-violet-400/5 px-3 py-2 text-sm">
        <SparklesIcon className="size-4 text-violet-300" />
        <span className="text-muted-foreground">
          Perfil <b className="text-foreground">{AI_PRESET_NAME}</b>: zera efeitos que só servem numa build específica e distribui o resto pela estatística de cada personagem.
        </span>
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => store(AI_PRESET_NAME, generateAiTuning(inventory))}>
          {tuningPresets.some((p) => p.name === AI_PRESET_NAME) ? "Gerar de novo e usar" : "Gerar e usar"}
        </Button>
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); saveNew() }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Nome da nova predefinição (ex.: Recluse agressiva)" className="h-8 max-w-sm" />
        <Button type="submit" size="sm" variant="outline" disabled={!name.trim()}><SaveIcon />Salvar como nova</Button>
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-sm hover:bg-muted">
          <UploadIcon className="size-4" />Importar .json
          <input type="file" accept="application/json,.json" className="sr-only"
            onChange={(e) => { const file = e.target.files?.[0]; if (file) void importFile(file); e.target.value = "" }} />
        </label>
      </form>
      {importError && <p role="alert" className="text-sm text-rose-300">{importError}</p>}
      <p className="text-xs text-muted-foreground">
        As notas que você edita valem na hora para o site, mas só entram numa predefinição quando você salva. Cada predefinição guarda as notas de todos os
        personagens e os pesos do valor base. &quot;Aplicar&quot; troca os ajustes atuais pelos dela.
      </p>
      {tuningPresets.length > 0 ? (
        <ul className="divide-y rounded-xl border">
          {tuningPresets.map((p) => {
            const isActive = p.id === activeTuningPreset
            return (
              <li key={p.id} className={cn("flex flex-wrap items-center gap-2 px-3 py-2 text-sm", isActive && "bg-sky-400/5")}>
                <span className="font-medium">{p.name}</span>
                <span className="text-xs text-muted-foreground">{tuningSize(p.tuning)} ajustes · salva em {new Date(p.savedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
                {isActive && <Badge variant="secondary">{dirty ? "em uso · alterada" : "em uso"}</Badge>}
                <div className="ml-auto flex gap-1">
                  <Button size="sm" variant="outline" disabled={isActive && !dirty} onClick={() => apply(p.id)}
                    title={isActive && dirty ? "Descarta as alterações não salvas" : undefined}>
                    {isActive && dirty ? "Desfazer alterações" : "Aplicar"}
                  </Button>
                  <Button size="sm" variant="ghost" title="Substitui o conteúdo desta predefinição pelos ajustes atuais" disabled={isActive && !dirty}
                    onClick={() => saveInto(p.id)}>
                    Salvar aqui
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Exportar ${p.name}`} title="Exportar como .json" onClick={() => download(p)}><DownloadIcon /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Excluir ${p.name}`} onClick={() => remove(p.id)}><Trash2Icon /></Button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : <p className="text-sm text-muted-foreground">Nenhuma predefinição salva ainda.</p>}
    </div>
  )
}

export function WeightsEditor({ hero }: { hero: string }) {
  const t = useT()
  const { tuning } = useWorkspace()
  const { inventory, loading } = useSave()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<Category | "all">("all")
  const [onlyOwned, setOnlyOwned] = useState(true)
  const [onlyEdited, setOnlyEdited] = useState(false)
  const [sort, setSort] = useState<"note" | "name" | "copies">("note")
  const nf = heroId(hero)
  const heroNotes = tuning.notes[hero]
  const hasSave = inventory.relics.length > 0

  const rows = useMemo(() => {
    const profile = profileOf(hero)
    const research = D.weights[String(nf)] ?? {}
    const curses = new Set(Object.keys(D.curseTiers).map(Number))
    // uma instância de cada efeito no save (dá ícone e números)
    const owned = new Map<number, { effect: Effect; copies: number }>()
    for (const relic of inventory.relics) for (const effect of relic.effects) {
      const entry = owned.get(effect.key)
      if (entry) entry.copies++
      else owned.set(effect.key, { effect, copies: 1 })
    }
    const list: Row[] = []
    for (const [k, meta] of Object.entries(D.effects)) {
      const key = Number(k)
      if (curses.has(key) || (meta.nf != null && meta.nf !== nf)) continue
      const instance = owned.get(key)
      const effect = instance?.effect
      const researchNote = research[meta.slug]
      const defaultNote = researchNote ?? calculatedNote(meta.name, effect?.stats ?? [], hero, meta.nf === nf)
      const custom = heroNotes?.[meta.slug]
      const clean = meta.name.replace(/^\[\w+\]\s*/, "")
      const reference = D.weightMagnitudes?.[meta.slug]
      const mag = effect?.stats.find(([stat, amount]) => reference?.[stat] && amount !== 0)
      const flags: string[] = []
      if (meta.nf === nf) flags.push("exclusivo")
      if (effect?.conditional) flags.push("condicional")
      if (D.deepOnly.includes(meta.slug)) flags.push("só Profundeza")
      if (needsTrio(key)) flags.push("só em grupo")
      if (isKillBonus(key)) flags.push("bônus de abate")
      list.push({
        key, slug: meta.slug, name: meta.name, label: t.effect(meta.name), effect, copies: instance?.copies ?? 0, stacks: meta.stacks,
        research: researchNote, defaultNote, note: custom ?? defaultNote, edited: custom !== undefined,
        factor: situationalFactor(clean, [], profile), magnitude: mag && reference ? Math.abs(mag[1]) / reference[mag[0]] : 1,
        categories: effect ? effectCategories(effect) : effectCategories({ name: meta.name, hero: meta.nf != null ? hero : null, curse: null } as Effect),
        flags,
      })
    }
    return list
  }, [hero, nf, inventory, heroNotes, t])

  const search = query.trim().toLocaleLowerCase()
  const visible = rows
    .filter((r) => (!onlyOwned || !hasSave || r.copies > 0) && (!onlyEdited || r.edited) && (category === "all" || r.categories.includes(category)))
    .filter((r) => !search || r.label.toLocaleLowerCase().includes(search) || r.name.toLowerCase().includes(search) || r.slug.toLowerCase().includes(search))
    .sort((a, b) => sort === "name" ? a.label.localeCompare(b.label) : sort === "copies" ? b.copies - a.copies || b.note - a.note : b.note - a.note || a.label.localeCompare(b.label))
  const baseMeta = tuning.baseWeightMeta ?? SCORING.BASE_W_META
  const baseCustom = tuning.baseWeightCustom ?? SCORING.BASE_W_CUSTOM
  const editedCount = Object.keys(heroNotes ?? {}).length

  const change = (row: Row, note: number) => {
    const v = clampNote(note)
    // voltar ao valor padrão remove o ajuste
    setNote(hero, row.slug, same(v, round2(row.defaultNote)) ? undefined : v)
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-2xl border border-sky-400/20 bg-sky-400/5 p-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          Aqui você muda a <b className="text-foreground">nota (0 a 10)</b> de cada efeito para o personagem. A nota vira o valor da linha:
          nota 8 vale 1 ponto, nota 4 vale 0,5, nota 0 não vale nada. Ela substitui a nota da pesquisa ou o valor calculado.
          Descontos de efeito de nicho e de efeito condicional continuam valendo por cima.
        </p>
        <p>
          Para efeitos que você não quer: <b className="text-foreground">Anular</b> (nota 0) faz a linha não contar.
          <b className="text-foreground"> Negativar</b> (nota {NOTE_PRESETS.negative}) tira meio efeito bom, então uma relíquia com um efeito bom e esse ainda sai no positivo.
          <b className="text-foreground"> Negativar muito</b> (nota {NOTE_PRESETS.veryNegative}) cancela um efeito bom inteiro. Com nota 0 ou negativa o efeito também deixa de contar
          para os focos da build personalizada e para os objetivos das builds de meta.
        </p>
        <p>
          As mudanças valem na hora para a bancada e para as notas da biblioteca, e ficam salvas no navegador. Quando há ajustes ativos, a bancada mostra o aviso
          &quot;Pesos personalizados ativos&quot;.
        </p>
        <p>
          Nas builds de meta a nota também muda o peso do <b className="text-foreground">objetivo</b> daquele efeito: nota 8 = peso normal da pesquisa, nota 4 = metade,
          nota 12 = 1,5× (máximo), nota 0 = objetivo desligado. Além disso o valor das linhas entra com {fmt.format(baseMeta * 100)}% (ajustável abaixo).
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1">
          <BaseWeight label="Valor das linhas nas builds de meta" value={tuning.baseWeightMeta} fallback={SCORING.BASE_W_META}
            onChange={(v) => setTuning({ ...tuning, baseWeightMeta: v })} />
          <BaseWeight label="nas builds personalizadas" value={tuning.baseWeightCustom} fallback={SCORING.BASE_W_CUSTOM}
            onChange={(v) => setTuning({ ...tuning, baseWeightCustom: v })} />
        </div>
      </div>

      <Presets tuning={tuning} />

      <div className="space-y-3 rounded-2xl border bg-card/40 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">Efeitos de {t.hero(hero)}</h3>
          <span className="text-sm text-muted-foreground">{editedCount} alterado(s)</span>
          <Button variant="outline" size="sm" className="ml-auto" disabled={!editedCount}
            onClick={() => updateWorkspace((prefs) => {
              const notes = { ...prefs.tuning.notes }
              delete notes[hero]
              return { ...prefs, tuning: { ...prefs.tuning, notes } }
            })}>
            <RotateCcwIcon />Resetar {t.hero(hero)}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar efeito…" className="h-8 max-w-xs" />
          <select value={category} onChange={(e) => setCategory(e.target.value as Category | "all")} className="h-8 rounded-lg border bg-background px-2">
            <option value="all">Todas as categorias</option>
            {CATEGORIES.filter((c) => c !== "curse").map((c) => <option key={c} value={c}>{t.category(c)}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-8 rounded-lg border bg-background px-2">
            <option value="note">Maior nota</option>
            <option value="copies">Mais cópias no save</option>
            <option value="name">Nome</option>
          </select>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={onlyOwned} disabled={!hasSave} onChange={(e) => setOnlyOwned(e.target.checked)} className="size-4 accent-sky-500" />Só os que tenho no save</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={onlyEdited} onChange={(e) => setOnlyEdited(e.target.checked)} className="size-4 accent-sky-500" />Só alterados</label>
          <span className="text-xs text-muted-foreground">{visible.length} de {rows.length}</span>
        </div>
        {!hasSave && <p className="text-sm text-muted-foreground">{loading ? "Carregando o save…" : "Sem save: mostrando o catálogo inteiro, sem ícones e números (valores calculados são estimados)."}</p>}

        <ul className="divide-y rounded-xl border">
          {visible.map((r) => {
            const points = r.note / 8 * r.magnitude * r.factor * (r.effect?.conditional ? 0.75 : 1)
            return (
              <li key={r.key} className={cn("grid gap-3 px-3 py-2.5 md:grid-cols-[minmax(0,1fr)_auto]", r.edited && "bg-amber-300/5", r.note < 0 && "bg-rose-400/5")}>
                <div className="flex min-w-0 gap-2.5">
                  <div className="mt-0.5 size-6 shrink-0">{r.effect?.icon != null ? <StatusIcon id={r.effect.icon} className="size-6" /> : <span className="block size-6 rounded-md bg-muted/60" />}</div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm leading-snug font-medium">{r.label}</p>
                    {r.effect?.stats.length ? (
                      <p className="text-xs text-muted-foreground">{r.effect.stats.map(([k, v]) => `${t.stat(k)} ${t.statValue(k, v)}`).join(" · ")}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge variant="outline" className={r.stacks ? "border-emerald-400/40 text-emerald-300" : "text-muted-foreground"}>{r.stacks ? "acumula" : "não acumula"}</Badge>
                      {r.flags.map((f) => <Badge key={f} variant="outline">{f}</Badge>)}
                      {r.factor < 1 && <Badge variant="outline" className="text-amber-200" title="efeito de nicho: o valor é multiplicado por este fator">nicho ×{fmt.format(r.factor)}</Badge>}
                      {r.copies > 0 && <span className="text-[11px] text-muted-foreground">{r.copies}× no save</span>}
                      <code className="font-mono text-[10px] text-muted-foreground/70">{r.slug}</code>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 md:justify-end">
                  <div className="min-w-44 text-right">
                    <div className="flex items-baseline justify-end gap-1.5">
                      <span className={cn("text-lg font-semibold tabular-nums", points > 0 ? "text-sky-200" : points < 0 ? "text-rose-300" : "text-muted-foreground")}>
                        {points > 0 ? "+" : ""}{fmt.format(points * baseMeta)}
                      </span>
                      <span className="text-xs text-muted-foreground">pt na meta</span>
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      {points > 0 ? "+" : ""}{fmt.format(points * baseCustom)} na personalizada · padrão {fmt.format(r.defaultNote)} ({r.research !== undefined ? "pesquisa" : "calculado"})
                    </div>
                  </div>
                  <div className="flex items-center gap-1" role="group" aria-label="Atalhos">
                    {([
                      ["cancel", "Anular", BanIcon],
                      ["negative", "Negativar", ThumbsDownIcon],
                      ["veryNegative", "Negativar muito", ThumbsDownIcon],
                    ] as const).map(([id, label, Icon]) => {
                      const value = NOTE_PRESETS[id]
                      const on = r.edited && same(r.note, value)
                      return (
                        <Button key={id} size="sm" variant="outline" aria-pressed={on} title={`${label} (nota ${value})`}
                          onClick={() => on ? setNote(hero, r.slug, undefined) : setNote(hero, r.slug, value)}
                          className={cn("h-8 gap-1 px-2 text-xs", on && (value < 0 ? "border-rose-400/60 bg-rose-400/15 text-rose-200" : "border-zinc-400/60 bg-zinc-400/15"))}>
                          <Icon className={cn(id === "veryNegative" && "fill-current")} />{label}
                        </Button>
                      )
                    })}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="icon-sm" variant="outline" aria-label="Diminuir nota" onClick={() => change(r, r.note - 1)} disabled={r.note <= NOTE_RANGE[0]}><MinusIcon /></Button>
                    <Input type="number" min={NOTE_RANGE[0]} max={NOTE_RANGE[1]} step={STEP} value={round2(r.note)} aria-label={`Nota de ${r.label}`}
                      onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) change(r, v) }}
                      className={cn("h-8 w-24 px-2 text-center tabular-nums", r.edited && "border-amber-300/60 text-amber-200", r.note < 0 && "border-rose-400/60 text-rose-200")} />
                    <Button size="icon-sm" variant="outline" aria-label="Aumentar nota" onClick={() => change(r, r.note + 1)} disabled={r.note >= NOTE_RANGE[1]}><PlusIcon /></Button>
                    <Button size="icon-sm" variant="ghost" aria-label="Voltar ao padrão" title="Voltar ao padrão" disabled={!r.edited} onClick={() => setNote(hero, r.slug, undefined)}><RotateCcwIcon /></Button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
