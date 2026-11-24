import { scoreMetaBuild } from "@/lib/optimizer"
import { type ScoringInventory } from "@/lib/relics"

export type MetaScoreRequest = { hero: string; buildIds: string[]; includeKillBonuses: boolean; inventory: ScoringInventory }
export type MetaScoreRow = { id: string; scores: ReturnType<typeof scoreMetaBuild> }

self.addEventListener("message", ({ data }: MessageEvent<MetaScoreRequest>) => {
  for (const id of data.buildIds) {
    self.postMessage({ id, scores: scoreMetaBuild(data.hero, id, data.includeKillBonuses, data.inventory) } satisfies MetaScoreRow)
  }
})
