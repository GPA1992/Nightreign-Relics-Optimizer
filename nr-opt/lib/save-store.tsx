"use client"

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { readRelics, type SaveSnapshot } from "@/lib/relics"
import { gamePresetsFor } from "@/lib/workspace"

const SaveContext = createContext<ReturnType<typeof saveState> | null>(null)

function saveState(snapshot: SaveSnapshot | null, setSnapshot: (save: SaveSnapshot) => void) {
  const relics = readRelics(snapshot?.inventory ?? [])
  return {
    snapshot,
    setSnapshot,
    inventory: { relics, ownedVessels: snapshot?.ownedVessels ?? [] },
    byHandle: new Map(relics.map((relic) => [relic.handle, relic])),
    gamePresets: gamePresetsFor(snapshot),
  }
}

export function SaveProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<SaveSnapshot | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    void fetch("/api/save", { signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<{ save: SaveSnapshot | null }> : null)
      .then((result) => { if (result?.save) setSnapshot((current) => current ?? result.save) })
      .catch(() => {})
    return () => controller.abort()
  }, [])
  const state = useMemo(() => saveState(snapshot, setSnapshot), [snapshot])
  return <SaveContext.Provider value={state}>{children}</SaveContext.Provider>
}

export function useSave() {
  const state = useContext(SaveContext)
  if (!state) throw new Error("SaveProvider is missing")
  return state
}
