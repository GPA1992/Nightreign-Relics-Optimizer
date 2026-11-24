"""Leitor somente-leitura do save do Elden Ring Nightreign (NR0000.sl2).

Formato (pesquisa da comunidade: metinc/nightreign-relic-browser, chave AES por TKGP):
  .sl2 = container BND4 com 14 entradas, cada uma AES-128-CBC (IV = 16 primeiros bytes)
  entradas 0..9 = slots de personagem, entrada 10 = perfil (nomes dos slots)
  relíquia no inventário = registro de 80 bytes com byte[3] == 0xC0
"""
import json
import struct
import sys

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

KEY = bytes.fromhex("18f6326605bd178a5524523ac0a0c609")
ENTRY_MAGIC = bytes([0x40, 0, 0, 0, 0xFF, 0xFF, 0xFF, 0xFF])
NAME_MARKER = bytes([0x27, 0, 0, 0x46, 0x41, 0x43, 0x45])  # "'\0\0FACE"
VALID_B3 = {0x80, 0x81, 0x82, 0x83, 0x84, 0x85}
REC_SIZE = {0x80: 80, 0x90: 16, 0xC0: 80}
RELIC_TAG = 0xC0


def i32(d, o):
    return struct.unpack_from("<i", d, o)[0]


def decrypt_entries(raw: bytes) -> dict[int, bytes]:
    if raw[:4] != b"BND4":
        raise ValueError("Não é um save do Nightreign (sem cabeçalho BND4)")
    out = {}
    for i in range(i32(raw, 12)):
        pos = 64 + 32 * i
        if raw[pos:pos + 8] != ENTRY_MAGIC:
            continue
        size, off = i32(raw, pos + 8), i32(raw, pos + 16)
        iv, payload = raw[off:off + 16], raw[off + 16:off + size]
        dec = Cipher(algorithms.AES(KEY), modes.CBC(iv)).decryptor()
        out[i] = (dec.update(payload) + dec.finalize())[4:]
    return out


def slot_names(profile: bytes) -> list[bytes]:
    names, frm = [], 0
    for _ in range(10):
        m = profile.find(NAME_MARKER, frm)
        if m < 0:
            break
        frm = m + len(NAME_MARKER)
        start = m - 51
        term = profile.find(b"\0\0", start)
        names.append(profile[start:term + 1])
    return names


def _is_rec(d, p):
    return p + 4 <= len(d) and d[p + 2] in VALID_B3 and d[p + 3] in REC_SIZE and p + REC_SIZE[d[p + 3]] <= len(d)


def _is_empty(d, p):
    return d[p:p + 8] == b"\0\0\0\0\xff\xff\xff\xff"


def relic_records(region: bytes):
    start = next((i for i in range(len(region) - 8)
                  if _is_rec(region, i) and (_is_rec(region, i + REC_SIZE[region[i + 3]])
                                             or _is_empty(region, i + REC_SIZE[region[i + 3]]))), -1)
    if start < 0:
        return []
    recs, i = [], start
    while i < len(region) - 4:
        if _is_rec(region, i):
            if region[i + 3] == RELIC_TAG:
                effects = []
                for k in range(4):
                    e = i32(region, i + 16 + k * 4)
                    if e == -1:
                        continue
                    c = i32(region, i + 56 + k * 4)
                    effects.append([e] if c == -1 else [e, c])
                recs.append({"handle": i32(region, i) & 0xFFFFFFFF,
                             "itemId": int.from_bytes(region[i + 4:i + 7], "little"),
                             "effects": effects})
            i += REC_SIZE[region[i + 3]]
        elif _is_empty(region, i):
            i += 8
        else:
            i += 1
    return recs


def sort_keys(d: bytes, frm: int) -> dict[int, int]:
    first = {}
    p = d.find(b"\x01\0\0\0", frm + 4)
    while p >= 0 and p + 6 <= len(d):
        h = struct.unpack_from("<I", d, p - 4)[0]
        first.setdefault(h, p - 4)
        p = d.find(b"\x01\0\0\0", p + 1)
    return first


def parse_character(name_b: bytes, d: bytes):
    name = name_b.decode("utf-16le", errors="ignore").rstrip("\0")
    anchor = d.find(name_b)
    if anchor < 0:
        return {"name": name, "relics": [], "warning": "nome não achado"}
    table_end = d.find(b"\xff\xff\xff\xff", anchor + 1000)
    offs = sort_keys(d, table_end)
    relics = []
    for r in relic_records(d[32:anchor - 100]):
        o = offs.get(r["handle"])
        if o is None:
            continue  # vendida/descartada
        r["sortKey"] = struct.unpack_from("<H", d, o + 8)[0]
        relics.append(r)
    relics.sort(key=lambda r: -r["sortKey"])
    return {"name": name, "relics": relics}


def parse_save(path: str):
    entries = decrypt_entries(open(path, "rb").read())
    return [{"slot": i, **parse_character(nb, entries[i])}
            for i, nb in enumerate(slot_names(entries[10])) if i in entries]


if __name__ == "__main__":
    slots = parse_save(sys.argv[1])
    json.dump(slots, open(sys.argv[2], "w"), indent=1)
    for s in slots:
        print(s["slot"], s["name"], len(s["relics"]), s.get("warning", ""))
