"""Detecta cálices (vessels) que você possui, lendo o bloco de loadout do save.

O bloco (chunk 0x00C2) fica em entries_end + 0x21A no slot do personagem e guarda:
  - por herói: vessel equipado + relíquias nos 4 grails universais
  - 70 vessels de herói com as relíquias montadas em cada um
  - 100 presets salvos (nome, herói, vessel, relíquias)
Layout documentado por Hapfel1/er-save-manager (MIT).

"Possui" = é o urn inicial, está equipado, tem relíquia montada, ou aparece num preset.
É um limite inferior: um cálice comprado e nunca usado não aparece. O app deixa marcar à mão.
"""
import struct

ITEM_ENTRIES = 3065


def read_loadout(slot: bytes, name_bytes: bytes):
    name_off = slot.find(name_bytes)
    entries_end = name_off + 0x5B8 + 4 + ITEM_ENTRIES * 14
    lo = entries_end + 0x21A
    chunk_id, _, _, _, hero_count, uni_count, hero_vessel_count, preset_count, _ = \
        struct.unpack_from("<HHIHHHHHH", slot, lo)
    if chunk_id != 0xC2:
        raise ValueError("bloco de loadout não encontrado (formato mudou?)")
    p = lo + 0x14
    heroes, used = [], set()
    for _ in range(hero_count):
        hero, cur_preset, _, _, cur_vessel = struct.unpack_from("<BBBBI", slot, p)
        uni = []
        for u in range(uni_count):
            vid, *rel = struct.unpack_from("<7I", slot, p + 8 + u * 28)
            uni.append({"vessel": vid, "relics": rel})
            if any(rel):
                used.add(vid)
        heroes.append({"hero": hero - 1, "curVessel": cur_vessel, "universal": uni})
        used.add(cur_vessel)
        p += 8 + uni_count * 28
    hero_vessels = []
    for _ in range(hero_vessel_count):
        vid, *rel = struct.unpack_from("<7I", slot, p)
        hero_vessels.append({"vessel": vid, "relics": rel})
        if any(rel) or vid % 1000 == 0:  # x000 = urn inicial
            used.add(vid)
        p += 28
    p += (-(p - lo - 8)) % 8  # alinhamento de 8 bytes do payload
    presets = []
    for i in range(preset_count):
        b = slot[p + i * 80:p + (i + 1) * 80]
        if b[0] != 1:
            continue
        vid = struct.unpack_from("<I", b, 44)[0]
        presets.append({"hero": b[1] - 1, "name": b[4:40].decode("utf-16le").split("\0")[0],
                        "vessel": vid, "relics": list(struct.unpack_from("<6I", b, 48))})
        used.add(vid)
    return {"heroes": heroes, "heroVessels": hero_vessels, "presets": presets, "ownedVesselIds": sorted(used)}
