import type { Metadata } from "next"
import { WeightsExplorer } from "@/components/weights-explorer"

// Página de critérios e pesos (link "Pesos" no menu); fora dos buscadores.
export const metadata: Metadata = {
  title: "Pesos e critérios · Nightreign Relic Optimizer",
  robots: { index: false, follow: false },
}

export default function WeightsPage() {
  return <WeightsExplorer />
}
