import { createDecipheriv } from "node:crypto"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { type RawEffect, type RawRelic, type RelicColor, type RelicKind, type SaveSnapshot, type Stat } from "@/lib/relics"

// Layout do save documentado em scripts/nr_save.py e scripts/vessels.py.
const SAVE_KEY = Buffer.from("18f6326605bd178a5524523ac0a0c609", "hex")
const ENTRY_MAGIC = Buffer.from([0x40, 0, 0, 0, 0xff, 0xff, 0xff, 0xff])
const NAME_MARKER = Buffer.from([0x27, 0, 0, 0x46, 0x41, 0x43, 0x45])
const EMPTY_RECORD = Buffer.from([0, 0, 0, 0, 0xff, 0xff, 0xff, 0xff])
const SORT_MARKER = Buffer.from([1, 0, 0, 0])
const TERMINATOR = Buffer.from([0, 0])

type GameData = {
  items: Record<string, { name: string; color: number; type: number }>
  colors: Record<string, RelicColor | "Any">
  itemTypes: Record<string, RelicKind | "Misc">
  effects: Record<string, { key: number; name: string; slug: string }>
  effectIdToKey: Record<string, number>
}
type EffectStats = { values: string[]; conditional: boolean; stats: Stat[] }
type Catalog = {
  game: GameData
  stats: Record<string, EffectStats>
  vessels: Record<string, { name: string }>
  relicIcons: Record<string, number>
  statusIcons: Record<string, { iconId: number; hasImage: boolean }>
}

export class InvalidSaveError extends Error {}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T
}

let catalog: Promise<Catalog> | undefined
function loadCatalog() {
  const data = join(process.cwd(), "..", "data")
  catalog ??= Promise.all([
    readJson<GameData>(join(data, "game-data.json")),
    readJson<Catalog["stats"]>(join(data, "effect-stats.json")),
    readJson<Catalog["vessels"]>(join(data, "vessel_ids.json")),
    readJson<Catalog["relicIcons"]>(join(data, "relic_icons.json")),
    readJson<Catalog["statusIcons"]>(join(process.cwd(), "public", "icones_status", "effect_to_status_icon.json")),
  ]).then(([game, stats, vessels, relicIcons, statusIcons]) => ({ game, stats, vessels, relicIcons, statusIcons }))
    .catch((error: unknown) => { catalog = undefined; throw error })
  return catalog
}

function decryptEntries(raw: Buffer) {
  if (raw.length < 64 || raw.toString("ascii", 0, 4) !== "BND4") throw new InvalidSaveError()
  const count = raw.readUInt32LE(12)
  const tableEnd = 64 + 32 * count
  if (count < 11 || count > 32 || tableEnd > raw.length) throw new InvalidSaveError()
  const entries = new Map<number, Buffer>()
  for (let i = 0; i <= 10; i++) {
    const pos = 64 + 32 * i
    if (!raw.subarray(pos, pos + 8).equals(ENTRY_MAGIC)) continue
    const size = raw.readUInt32LE(pos + 8)
    const offset = raw.readUInt32LE(pos + 16)
    if (size < 32 || size % 16 || offset < tableEnd || offset + size > raw.length) throw new InvalidSaveError()
    const decipher = createDecipheriv("aes-128-cbc", SAVE_KEY, raw.subarray(offset, offset + 16))
    decipher.setAutoPadding(false)
    entries.set(i, Buffer.concat([decipher.update(raw.subarray(offset + 16, offset + size)), decipher.final()]).subarray(4))
  }
  return entries
}

function slotNames(profile: Buffer) {
  const names: Buffer[] = []
  let from = 0
  for (let slot = 0; slot < 10; slot++) {
    const marker = profile.indexOf(NAME_MARKER, from)
    if (marker < 51) break
    from = marker + NAME_MARKER.length
    const start = marker - 51
    const end = profile.indexOf(TERMINATOR, start)
    if (end < 0 || end > marker) throw new InvalidSaveError()
    names.push(profile.subarray(start, end + 1))
  }
  return names
}

function relicRecords(character: Buffer, anchor: number) {
  const region = character.subarray(32, anchor - 100)
  const recordSize = (position: number) => {
    if (position + 4 > region.length || region[position + 2] < 0x80 || region[position + 2] > 0x85) return 0
    const tag = region[position + 3]
    const size = tag === 0x90 ? 16 : tag === 0x80 || tag === 0xc0 ? 80 : 0
    return position + size <= region.length ? size : 0
  }
  const isEmpty = (pos: number) => region.subarray(pos, pos + 8).equals(EMPTY_RECORD)
  let start = 0
  while (start + 8 < region.length) {
    const size = recordSize(start)
    if (size && (recordSize(start + size) || isEmpty(start + size))) break
    start++
  }
  // A tabela de ordem do inventário exclui as relíquias vendidas ou descartadas.
  const order = new Map<number, number>()
  const table = character.indexOf(Buffer.from([0xff, 0xff, 0xff, 0xff]), anchor + 1000)
  for (let i = character.indexOf(SORT_MARKER, table + 4); i >= 4 && i + 6 <= character.length; i = character.indexOf(SORT_MARKER, i + 1)) {
    const handle = character.readUInt32LE(i - 4)
    if (!order.has(handle)) order.set(handle, character.readUInt16LE(i + 4))
  }
  const records: { handle: number; item: number; effects: [number, number][]; order: number }[] = []
  const seen = new Set<number>()
  for (let i = start; i + 4 < region.length;) {
    const size = recordSize(i)
    if (size && region[i + 3] === 0xc0) {
      const handle = region.readUInt32LE(i)
      const rank = order.get(handle)
      if (rank !== undefined && !seen.has(handle)) {
        seen.add(handle)
        const effects: [number, number][] = []
        for (let row = 0; row < 4; row++) {
          const effect = region.readInt32LE(i + 16 + row * 4)
          if (effect !== -1) effects.push([effect, region.readInt32LE(i + 56 + row * 4)])
        }
        records.push({ handle, item: region.readUIntLE(i + 4, 3), effects, order: rank })
      }
    }
    i += size || (isEmpty(i) ? 8 : 1)
  }
  return records.sort((a, b) => b.order - a.order)
}

function loadout(character: Buffer, anchor: number, catalog: Catalog) {
  const start = anchor + 0x5b8 + 4 + 3065 * 14 + 0x21a
  if (start + 20 > character.length || character.readUInt16LE(start) !== 0xc2) throw new InvalidSaveError()
  const heroes = character.readUInt16LE(start + 10)
  const universals = character.readUInt16LE(start + 12)
  const vesselCount = character.readUInt16LE(start + 14)
  const presetCount = character.readUInt16LE(start + 16)
  const recordsEnd = 20 + heroes * (8 + universals * 28) + vesselCount * 28
  const presetStart = start + recordsEnd + ((8 - (recordsEnd - 8) % 8) % 8)
  if (presetStart + presetCount * 80 > character.length) throw new InvalidSaveError()
  const owned = new Set<number>()
  const hasRelics = (at: number) => [4, 8, 12, 16, 20, 24].some((offset) => character.readUInt32LE(at + offset) !== 0)
  let pos = start + 20
  for (let hero = 0; hero < heroes; hero++) {
    owned.add(character.readUInt32LE(pos + 4))
    pos += 8
    for (let u = 0; u < universals; u++, pos += 28) {
      if (hasRelics(pos)) owned.add(character.readUInt32LE(pos))
    }
  }
  for (let i = 0; i < vesselCount; i++, pos += 28) {
    const id = character.readUInt32LE(pos)
    if (id % 1000 === 0 || hasRelics(pos)) owned.add(id)
  }
  const presets: SaveSnapshot["presets"] = []
  for (let i = 0; i < presetCount; i++) {
    const row = presetStart + i * 80
    if (character[row] !== 1) continue
    const vessel = character.readUInt32LE(row + 44)
    owned.add(vessel)
    presets.push({ hero: character[row + 1] - 1, name: character.toString("utf16le", row + 4, row + 40).split("\0", 1)[0],
      vessel: catalog.vessels[vessel]?.name ?? null,
      relics: Array.from({ length: 6 }, (_, index) => character.readUInt32LE(row + 48 + index * 4)) })
  }
  const ownedVessels = [...new Set([...owned].flatMap((id) => catalog.vessels[id]?.name ?? []))].sort()
  return { ownedVessels, presets }
}

function resolveEffect(id: number, curseId: number, catalog: Catalog): RawEffect | null {
  const effect = catalog.game.effects[catalog.game.effectIdToKey[id]]
  const curse = catalog.game.effects[catalog.game.effectIdToKey[curseId]]
  if (!effect) return null
  const detail = catalog.stats[id]
  const negative = catalog.stats[curseId]
  const icon = (id: number) => catalog.statusIcons[id]?.hasImage ? catalog.statusIcons[id].iconId : null
  let v = detail?.values ?? []
  let s = detail?.stats ?? []
  const addedAffinity = effect.slug === "boostsAttackPowerOfAddedAffinityAttacks"
  if (addedAffinity) {
    const rates = new Set(s.flatMap(([key, amount]) => ["dmg.magic", "dmg.fire", "dmg.lightning", "dmg.holy"].includes(key) ? [amount] : []))
    const rate = [...rates][0]
    if (rates.size === 1) {
      s = [["dmg.addedAffinity", rate]]
      v = [`+${String(rate).replace(".", ",")}% de dano de afinidade adicionada`]
    }
  }
  return { k: effect.key, n: effect.name, ic: icon(id), v, cond: addedAffinity || !!detail?.conditional, s,
    ck: curse?.key ?? null, c: curse?.name ?? null, cic: icon(curseId), cv: negative?.values ?? [], ccond: !!negative?.conditional, cs: negative?.stats ?? [] }
}

export async function importSave(raw: Buffer): Promise<SaveSnapshot> {
  const entries = decryptEntries(raw)
  const profile = entries.get(10)
  if (!profile) throw new InvalidSaveError()
  const names = slotNames(profile)
  const slot = names.findIndex((name, i) => name.length > 0 && (entries.get(i)?.indexOf(name) ?? -1) >= 132)
  if (slot < 0) throw new InvalidSaveError()
  const character = entries.get(slot)!
  const name = names[slot]
  const anchor = character.indexOf(name)
  const data = await loadCatalog()
  const equipment = loadout(character, anchor, data)
  let skipped = 0
  const inventory: RawRelic[] = []
  for (const record of relicRecords(character, anchor)) {
    const item = data.game.items[record.item]
    const color = item && data.game.colors[item.color]
    const kind = item && data.game.itemTypes[item.type]
    const effects = record.effects.map(([id, curse]) => resolveEffect(id, curse, data))
    const unknownCurse = record.effects.some(([, curse]) => curse !== -1 && data.game.effectIdToKey[curse] === undefined)
    if (!color || color === "Any" || !kind || kind === "Misc" || effects.some((effect) => effect === null) || unknownCurse) {
      skipped++
      continue
    }
    inventory.push({ h: record.handle, n: item.name, c: color, t: kind, i: data.relicIcons[record.item] ?? null,
      e: effects.filter((effect): effect is RawEffect => effect !== null) })
  }
  return { character: name.toString("utf16le").replace(/\0+$/, ""), ...equipment, inventory, skipped }
}
