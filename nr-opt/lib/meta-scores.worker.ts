import { scoreMetaBuild, type ScoringOptions } from "@/lib/optimizer"

export type MetaScoreRequest = { hero: string; buildIds: string[]; scoring: ScoringOptions }
export type MetaScoreRow = { id: string; scores: ReturnType<typeof scoreMetaBuild> }

self.addEventListener("message", ({ data }: MessageEvent<MetaScoreRequest>) => {
  for (const id of data.buildIds) {
    self.postMessage({ id, scores: scoreMetaBuild(data.hero, id, data.scoring) } satisfies MetaScoreRow)
  }
})
