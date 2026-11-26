"use client"

/**
 * Fila de cálculos do otimizador: distribui as buscas num pool de Web Workers (a página não trava),
 * dá prioridade ao build aberto e guarda os resultados enquanto o inventário for o mesmo.
 * Sem suporte a workers, roda na própria página, uma tarefa por vez.
 */
import { useEffect, useMemo, useState } from "react"
import { optimize, type Result } from "@/lib/optimizer"
import { type Relic, type ScoringInventory } from "@/lib/relics"
import type { OptimizeTask, WorkerRequest, WorkerResponse } from "@/lib/optimizer.worker"

export type { OptimizeTask }
export type Priority = "high" | "low"

type Job = {
  id: number
  key: string
  task: OptimizeTask
  version: number
  inventory: ScoringInventory
  waiters: Set<AbortSignal | null>
  resolve: ((result: Result[]) => void)[]
  reject: ((error: unknown) => void)[]
  started: boolean
  priority: Priority
}
type Slot = { worker: Worker; version: number | null; job: Job | null }

const MAX_CACHE = 600
const cache = new Map<string, Result[]>()
const pending = new Map<string, Job>()
const queues: Record<Priority, Job[]> = { high: [], low: [] }
const versions = new WeakMap<ScoringInventory, number>()
let nextVersion = 1
let nextJob = 1
let pool: Slot[] | null = null
let inline = false
let inlineBusy = false

function versionOf(inventory: ScoringInventory) {
  let version = versions.get(inventory)
  if (!version) {
    version = nextVersion++
    versions.set(inventory, version)
  }
  return version
}

export function taskKey(task: OptimizeTask, inventory: ScoringInventory) {
  const { includeKillBonuses = true, partyMode = "trio", ownedVesselsOnly = false, notes, baseWeightMeta, baseWeightCustom } = task.options
  // notas personalizadas (/pesos) mudam o resultado; a ordem das chaves não importa
  const tuning = notes ? Object.keys(notes).sort().map((slug) => `${slug}=${notes[slug]}`).join(",") : ""
  return [versionOf(inventory), task.hero, task.mode, JSON.stringify(task.sel), task.top, includeKillBonuses, partyMode, ownedVesselsOnly,
    baseWeightMeta ?? "", baseWeightCustom ?? "", tuning].join("|")
}

function remember(key: string, result: Result[]) {
  cache.delete(key)
  cache.set(key, result)
  if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!)
}

export function peekResult(task: OptimizeTask, inventory: ScoringInventory) {
  return cache.get(taskKey(task, inventory))
}

function createPool(): Slot[] {
  if (typeof Worker === "undefined") return []
  const size = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1))
  const slots: Slot[] = []
  try {
    for (let i = 0; i < size; i++) {
      const worker = new Worker(new URL("./optimizer.worker.ts", import.meta.url), { type: "module" })
      const slot: Slot = { worker, version: null, job: null }
      worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => finish(slot, data)
      worker.onerror = (event) => {
        event.preventDefault()
        fail()
      }
      slots.push(slot)
    }
  } catch {
    slots.forEach((slot) => slot.worker.terminate())
    return []
  }
  return slots
}

/** Um worker quebrou (ex.: falha ao carregar): devolve as tarefas para a fila e passa a rodar na página. */
function fail() {
  if (!pool) return
  for (const slot of pool) {
    if (slot.job) {
      slot.job.started = false
      queues.high.unshift(slot.job)
    }
    slot.worker.terminate()
  }
  pool = []
  inline = true
  pump()
}

function settle(job: Job, result?: Result[], error?: unknown) {
  pending.delete(job.key)
  if (result) {
    remember(job.key, result)
    job.resolve.forEach((resolve) => resolve(result))
  } else job.reject.forEach((reject) => reject(error))
}

function finish(slot: Slot, data: WorkerResponse) {
  const job = slot.job
  slot.job = null
  if (job && job.id === data.id) settle(job, data.result, data.error && new Error(data.error))
  pump()
}

/** Com mais de um worker, um fica sempre livre para o build aberto (as notas da biblioteca não o atrasam). */
function take(lowAllowed = true): Job | undefined {
  return queues.high.shift() ?? (lowAllowed ? queues.low.shift() : undefined)
}

function pump() {
  pool ??= createPool()
  if (!pool.length) inline = true
  if (inline) {
    if (inlineBusy) return
    const job = take()
    if (!job) return
    inlineBusy = true
    job.started = true
    setTimeout(() => {
      try {
        settle(job, optimize(job.task.hero, job.task.mode, job.task.sel, job.task.top, { ...job.task.options, inventory: job.inventory }))
      } catch (error) {
        settle(job, undefined, error)
      }
      inlineBusy = false
      pump()
    }, 0)
    return
  }
  for (const slot of pool) {
    if (slot.job) continue
    const busyLow = pool.filter((other) => other.job?.priority === "low").length
    const job = take(pool.length === 1 || busyLow < pool.length - 1)
    if (!job) return
    job.started = true
    slot.job = job
    if (slot.version !== job.version) {
      slot.worker.postMessage({ type: "inventory", version: job.version, inventory: job.inventory } satisfies WorkerRequest)
      slot.version = job.version
    }
    slot.worker.postMessage({ type: "optimize", id: job.id, version: job.version, task: job.task } satisfies WorkerRequest)
  }
}

/** Pede um cálculo. Pedidos iguais em andamento são reaproveitados. */
export function requestResult(task: OptimizeTask, inventory: ScoringInventory, priority: Priority = "high", signal?: AbortSignal): Promise<Result[]> {
  const key = taskKey(task, inventory)
  const cached = cache.get(key)
  if (cached) return Promise.resolve(cached)
  return new Promise((resolve, reject) => {
    let job = pending.get(key)
    if (!job) {
      job = { id: nextJob++, key, task, version: versionOf(inventory), inventory, waiters: new Set(), resolve: [], reject: [], started: false, priority }
      pending.set(key, job)
      queues[priority].push(job)
    } else if (priority === "high" && !job.started) {
      // promovida: o build aberto passa na frente das notas da biblioteca
      const index = queues.low.indexOf(job)
      if (index >= 0) {
        queues.low.splice(index, 1)
        queues.high.push(job)
        job.priority = "high"
      }
    }
    const current = job
    const waiter = signal ?? null
    current.waiters.add(waiter)
    current.resolve.push(resolve)
    current.reject.push(reject)
    signal?.addEventListener("abort", () => {
      current.waiters.delete(waiter)
      reject(signal.reason)
      if (current.waiters.size || current.started) return
      // ninguém mais espera e ainda não começou: sai da fila
      for (const queue of Object.values(queues)) {
        const index = queue.indexOf(current)
        if (index >= 0) queue.splice(index, 1)
      }
      pending.delete(current.key)
    }, { once: true })
    pump()
  })
}

/** Resultados vêm de outra thread: troca as relíquias pelas do save carregado (mesma identidade). */
function adopt(results: Result[], byHandle?: ReadonlyMap<number, Relic>) {
  if (!byHandle) return results
  let changed = false
  const out = results.map((result) => {
    const relics = result.relics.map((relic) => relic ? byHandle.get(relic.handle) ?? relic : null)
    if (relics.some((relic, i) => relic !== result.relics[i])) changed = true
    return { ...result, relics }
  })
  return changed ? out : results
}

const adopted = new WeakMap<Result[], Result[]>()
function adoptCached(results: Result[] | undefined, byHandle?: ReadonlyMap<number, Relic>) {
  if (!results || !byHandle) return results
  let out = adopted.get(results)
  if (!out) {
    out = adopt(results, byHandle)
    adopted.set(results, out)
  }
  return out
}

/** Vários cálculos de uma vez; devolve um resultado por tarefa (undefined enquanto calcula). */
export function useOptimizeMany(tasks: OptimizeTask[], inventory: ScoringInventory, priority: Priority = "low", byHandle?: ReadonlyMap<number, Relic>) {
  const [, setTick] = useState(0)
  const enabled = inventory.relics.length > 0
  const keys = useMemo(() => tasks.map((task) => taskKey(task, inventory)), [tasks, inventory])

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    let frame = 0
    // agrupa as atualizações num quadro, para a lista não piscar
    const refresh = () => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; setTick((tick) => tick + 1) })
    }
    tasks.forEach((task, i) => {
      if (!cache.has(keys[i])) requestResult(task, inventory, priority, controller.signal).then(refresh, () => {})
    })
    return () => {
      controller.abort()
      cancelAnimationFrame(frame)
    }
  }, [enabled, tasks, keys, inventory, priority])

  return enabled ? keys.map((key) => adoptCached(cache.get(key), byHandle)) : tasks.map(() => undefined)
}

/** Um cálculo; `loading` fica verdadeiro enquanto a busca roda. */
export function useOptimize(task: OptimizeTask | null, inventory: ScoringInventory, byHandle?: ReadonlyMap<number, Relic>) {
  const tasks = useMemo(() => task ? [task] : [], [task])
  const [result] = useOptimizeMany(tasks, inventory, "high", byHandle)
  const loading = !!task && inventory.relics.length > 0 && !result
  return { result, loading }
}
