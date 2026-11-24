import { randomUUID } from "node:crypto"
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { type RawRelic, type SaveHeader, type SaveSnapshot } from "@/lib/relics"
import { importSave, InvalidSaveError } from "@/lib/save-import"

const MAX_BYTES = 32 * 1024 * 1024
const response = (data: object, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } })
const snapshotPath = () => join(process.env.NR_OPT_DATA_DIR ?? join(process.cwd(), "..", ".nightreign"), "inventory.json")
let importing = false

function localHost(request: Request) {
  const host = request.headers.get("host")
  if (process.env.NR_OPT_LOCAL_IMPORT !== "1" && process.env.NODE_ENV !== "development") return null
  return host && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) ? host : null
}

async function readOptional<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null
    throw error
  }
}

export async function GET(request: Request) {
  if (!localHost(request)) return response({ error: "localOnly" }, 403)
  try {
    const save = await readOptional<SaveSnapshot>(snapshotPath())
    if (save) return response({ save })
    // Reutiliza a exportação privada de instalações que já usavam scripts/export_site.py.
    const data = join(process.cwd(), "data")
    const [header, inventory] = await Promise.all([
      readOptional<SaveHeader>(join(data, "builds.json")),
      readOptional<RawRelic[]>(join(data, "inventory.json")),
    ])
    return response({ save: header && inventory ? { character: header.character, ownedVessels: header.ownedVessels ?? [], presets: header.presets ?? [], inventory } : null })
  } catch {
    return response({ error: "unavailable" }, 500)
  }
}

async function readUpload(request: Request) {
  if (Number(request.headers.get("content-length")) > MAX_BYTES || !request.body) return null
  const reader = request.body.getReader()
  try {
    let bytes = 0
    const chunks: Buffer[] = []
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return Buffer.concat(chunks, bytes)
      bytes += value.length
      if (bytes > MAX_BYTES) {
        await reader.cancel()
        return null
      }
      chunks.push(Buffer.from(value))
    }
  } finally {
    reader.releaseLock()
  }
}

export async function POST(request: Request) {
  const host = localHost(request)
  if (!host || request.headers.get("origin") !== `http://${host}`) return response({ error: "localOnly" }, 403)
  if (request.headers.get("content-type") !== "application/octet-stream") return response({ error: "invalidSave" }, 415)
  if (importing) return response({ error: "busy" }, 409)
  importing = true
  let temporary: string | undefined
  try {
    const raw = await readUpload(request)
    if (!raw) return response({ error: "tooLarge" }, 413)
    const save = await importSave(raw)
    const file = snapshotPath()
    await mkdir(dirname(file), { recursive: true })
    temporary = `${file}.${randomUUID()}.tmp`
    await writeFile(temporary, JSON.stringify(save), { flag: "wx" })
    await rename(temporary, file)
    temporary = undefined
    return response({ save })
  } catch (error) {
    if (error instanceof InvalidSaveError) return response({ error: "invalidSave" }, 422)
    return response({ error: "unavailable" }, 500)
  } finally {
    importing = false
    if (temporary) await rm(temporary, { force: true }).catch(() => {})
  }
}
