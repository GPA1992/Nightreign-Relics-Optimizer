"""Leitor somente-leitura do regulation.bin do Nightreign (tabelas de parâmetros do jogo).

regulation.bin = AES-256-CBC (IV = 16 primeiros bytes) -> DCX/ZSTD -> BND4 com 252 arquivos .param
Layouts dos campos: paramdefs XML do Smithbox (vawser/Smithbox, Assets/PARAM/NR/Defs).
Chave AES do regulation: SoulsFormats (Keys.NR_REGULATION_KEY).
"""
import re
import struct
import xml.etree.ElementTree as ET
from pathlib import Path

import zstandard
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

KEY = bytes.fromhex("9a8ee90c4c01a43168a17d9d75e4a7d02107ebcf43d5acb0554f941601b57918")
SIZES = {"s8": ("b", 1), "u8": ("B", 1), "dummy8": ("B", 1), "s16": ("h", 2), "u16": ("H", 2),
         "s32": ("i", 4), "u32": ("I", 4), "f32": ("f", 4), "f64": ("d", 8),
         "fixstr": ("s", 1), "fixstrW": ("s", 2), "angle32": ("f", 4), "b32": ("i", 4)}


def unpack_regulation(path) -> dict[str, bytes]:
    d = open(path, "rb").read()
    iv, ct = d[:16], d[16:]
    ct += b"\0" * ((-len(ct)) % 16)
    dec = Cipher(algorithms.AES(KEY), modes.CBC(iv)).decryptor()
    pt = dec.update(ct) + dec.finalize()
    if pt[:4] != b"DCX\0" or pt[0x28:0x2C] != b"ZSTD":
        raise ValueError("regulation.bin com formato inesperado")
    usize, csize = struct.unpack_from(">II", pt, 0x1C)
    raw = zstandard.ZstdDecompressor().decompress(pt[0x4C:0x4C + csize], max_output_size=usize)
    n, esz = struct.unpack_from("<I", raw, 0xC)[0], struct.unpack_from("<Q", raw, 0x20)[0]
    files = {}
    for i in range(n):
        o = 0x40 + i * esz
        size = struct.unpack_from("<q", raw, o + 8)[0]
        off, _, name_off = struct.unpack_from("<III", raw, o + 24)
        end = name_off
        while raw[end:end + 2] != b"\0\0":
            end += 2
        files[raw[name_off:end].decode("utf-16le").split("\\")[-1]] = raw[off:off + size]
    return files


def load_paramdef(xml_path, version=None):
    """Lista de campos: (nome, tipo, contagem, bits). Respeita Version/RemovedVersion."""
    fields = []
    for f in ET.parse(xml_path).getroot().iter("Field"):
        if version is not None:
            v = f.get("Version") or f.get("FirstVersion")
            rv = f.get("RemovedVersion") or f.get("FirstRemovedVersion")
            if v and int(v) > version:
                continue
            if rv and int(rv) <= version:
                continue
        m = re.match(r"(\w+)\s+(\w+)(?:\[(\d+)\])?(?::\s*(\d+))?", f.get("Def"))
        typ, name, cnt, bits = m.group(1), m.group(2), int(m.group(3) or 1), int(m.group(4) or 0)
        fields.append((name, typ, cnt, bits))
    return fields


def row_size(fields):
    size, bit_used, bit_type = 0, 0, None
    for _, typ, cnt, bits in fields:
        fmt, sz = SIZES[typ]
        if bits:
            cap = sz * 8
            if bit_type != sz or bit_used + bits > cap:
                size += sz
                bit_used, bit_type = 0, sz
            bit_used += bits
            continue
        bit_used, bit_type = 0, None
        size += sz * cnt
    return size


def decode_row(buf, fields):
    out, pos, bit_used, bit_type, bit_base = {}, 0, 0, None, 0
    for name, typ, cnt, bits in fields:
        fmt, sz = SIZES[typ]
        if bits:
            cap = sz * 8
            if bit_type != sz or bit_used + bits > cap:
                bit_base, bit_used, bit_type = pos, 0, sz
                pos += sz
            word = int.from_bytes(buf[bit_base:bit_base + sz], "little")
            out[name] = (word >> bit_used) & ((1 << bits) - 1)
            bit_used += bits
            continue
        bit_used, bit_type = 0, None
        if typ.startswith("fixstr") or typ == "dummy8":
            pos += sz * cnt
            continue
        out[name] = struct.unpack_from("<" + fmt, buf, pos)[0] if cnt == 1 else \
            list(struct.unpack_from(f"<{cnt}{fmt}", buf, pos))
        pos += sz * cnt
    return out


def read_param(data: bytes, fields) -> dict[int, dict]:
    count = struct.unpack_from("<H", data, 0xA)[0]
    rows, offs = [], []
    for i in range(count):
        rid, _, doff, _ = struct.unpack_from("<iiqq", data, 0x40 + i * 24)
        rows.append(rid)
        offs.append(doff)
    size = row_size(fields)
    if count > 1:
        stride = offs[1] - offs[0]
        if stride != size:
            raise ValueError(f"layout não bate: paramdef={size} bytes, arquivo={stride} bytes")
    return {rid: decode_row(data[o:o + size], fields) for rid, o in zip(rows, offs)}


def load(path, defs_dir, names, version=None):
    files = unpack_regulation(path)
    return {n: read_param(files[n + ".param"], load_paramdef(Path(defs_dir) / f"{n}.xml", version)) for n in names}
