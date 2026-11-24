"use client"

import { useRef, useState } from "react"
import { UploadIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/lib/i18n"
import { useSave } from "@/lib/save-store"
import { type SaveSnapshot } from "@/lib/relics"

type ImportError = "invalidSave" | "tooLarge" | "localOnly" | "unavailable" | "busy"

export function SaveImportButton() {
  const t = useT()
  const { snapshot, setSnapshot } = useSave()
  const pick = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ error: ImportError } | { count: number; skipped: number }>()
  const errors = {
    invalidSave: t.ui.saveFileInvalid, tooLarge: t.ui.saveFileTooLarge, localOnly: t.ui.saveFileLocal,
    unavailable: t.ui.saveFileFailed, busy: t.ui.saveFileBusy,
  }

  async function upload(file: File) {
    if (!/\.sl2(?:\.bak)?$/i.test(file.name)) { setMessage({ error: "invalidSave" }); return }
    if (file.size > 32 * 1024 * 1024) { setMessage({ error: "tooLarge" }); return }
    setMessage(undefined)
    setLoading(true)
    try {
      const response = await fetch("/api/save", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file })
      const result = await response.json() as { save?: SaveSnapshot; error?: ImportError }
      if (!response.ok || !result.save) {
        setMessage({ error: result.error ?? "unavailable" })
        return
      }
      setSnapshot(result.save)
      setMessage({ count: result.save.inventory.length, skipped: result.save.skipped ?? 0 })
    } catch {
      setMessage({ error: "unavailable" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <input ref={pick} type="file" accept=".sl2,.bak" hidden onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ""
        if (file) void upload(file)
      }} />
      <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => pick.current?.click()}>
        <UploadIcon />{loading ? t.ui.importingSave : snapshot ? t.ui.updateSave : t.ui.importSave}
      </Button>
      {message && <p role={"error" in message ? "alert" : "status"} className="max-w-xs text-xs text-muted-foreground">
        {"error" in message ? errors[message.error] : t.ui.saveImported(message.count, message.skipped)}
      </p>}
    </div>
  )
}
