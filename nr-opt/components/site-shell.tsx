"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { GemIcon, LayoutPanelTopIcon, LibraryBigIcon, SlidersHorizontalIcon } from "lucide-react"
import { LangProvider, makeT } from "@/lib/i18n"
import { updateWorkspace, useWorkspace } from "@/lib/workspace-store"
import { cn } from "@/lib/utils"
import { SaveProvider } from "@/lib/save-store"
import { SaveImportButton } from "@/components/save-import-button"

const LANG = { pt: makeT("pt"), en: makeT("en") }

export function SiteShell({ children }: { children: React.ReactNode }) {
  const { lang } = useWorkspace()
  const t = LANG[lang]
  const pathname = usePathname()
  return (
    <LangProvider value={t}>
      <SaveProvider>
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1450px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-7">
            <Link href="/" className="flex min-w-0 items-center gap-2.5 font-semibold tracking-tight">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-sky-400/20 bg-sky-400/10 text-sky-300"><GemIcon className="size-4" /></span>
              Nightreign Relic Optimizer
            </Link>
            <nav aria-label={lang === "pt" ? "Menu principal" : "Main navigation"} className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
              {[
                { href: "/", label: t.ui.workspace, Icon: LayoutPanelTopIcon },
                { href: "/inventario", label: t.ui.inventory, Icon: LibraryBigIcon },
                { href: "/pesos", label: t.ui.weights, Icon: SlidersHorizontalIcon },
              ].map(({ href, label, Icon }) => (
                <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
                  className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted", pathname === href ? "bg-muted text-foreground" : "text-muted-foreground")}>
                  <Icon className="size-4" />{label}
                </Link>
              ))}
            </nav>
            <SaveImportButton />
            <div role="group" aria-label="Idioma / Language" className="ml-auto flex rounded-full border p-0.5 text-xs font-medium">
              {(["pt", "en"] as const).map((value) => (
                <button key={value} type="button" aria-pressed={lang === value}
                  onClick={() => updateWorkspace((prefs) => ({ ...prefs, lang: value }))}
                  className={cn("rounded-full px-2 py-1", lang === value ? "bg-muted" : "text-muted-foreground hover:bg-muted")}>
                  {value === "pt" ? "PT-BR" : "EN"}
                </button>
              ))}
            </div>
          </div>
        </header>
        {children}
      </SaveProvider>
    </LangProvider>
  )
}
