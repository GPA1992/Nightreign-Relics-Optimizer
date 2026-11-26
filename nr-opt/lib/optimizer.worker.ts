/**
 * Roda a busca do otimizador fora da thread principal.
 * O inventário é enviado uma vez por versão; as tarefas só mandam a versão.
 */
import { optimize, type Mode, type Result, type ScoringOptions, type Selection } from "@/lib/optimizer"
import { type ScoringInventory } from "@/lib/relics"

export type TaskOptions = Omit<ScoringOptions, "inventory">
export type OptimizeTask = { hero: string; mode: Mode; sel: Selection; top: number; options: TaskOptions }
export type WorkerRequest =
  | { type: "inventory"; version: number; inventory: ScoringInventory }
  | { type: "optimize"; id: number; version: number; task: OptimizeTask }
export type WorkerResponse = { id: number; result?: Result[]; error?: string }

const inventories = new Map<number, ScoringInventory>()


self.addEventListener("message", ({ data }: MessageEvent<WorkerRequest>) => {
  if (data.type === "inventory") {
    inventories.clear()
    inventories.set(data.version, data.inventory)
    return
  }
  const inventory = inventories.get(data.version)
  try {
    if (!inventory) throw new Error("inventory missing")
    self.postMessage({ id: data.id, result: optimize(data.task.hero, data.task.mode, data.task.sel, data.task.top, { ...data.task.options, inventory }) } satisfies WorkerResponse)
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error) } satisfies WorkerResponse)
  }
})
