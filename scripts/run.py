"""Pipeline completo: save -> inventário -> cálices -> melhores builds (normal e profundeza)."""
import json, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import nr_save, vessels
from optimizer import Data, Build, best_for_vessel

ROOT = Path(__file__).parent.parent
DEFAULT_SAVE = ROOT / "save" / "NR0000.sl2"

save_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SAVE
out_path = sys.argv[2] if len(sys.argv) > 2 else str(ROOT / "resultado.json")
STEAM_REG = Path(r"C:\Program Files (x86)\Steam\steamapps\common\ELDEN RING NIGHTREIGN\Game\regulation.bin")
# opcional: regulation.bin para os valores reais dos efeitos (usa o da Steam se existir)
reg_path = sys.argv[3] if len(sys.argv) > 3 else (str(STEAM_REG) if STEAM_REG.exists() else None)
if not reg_path:
    print("aviso: regulation.bin não encontrado; o resumo de status do site vai ficar sem números")

if not save_path.exists():
    raise FileNotFoundError(f"Save não encontrado em: {save_path}\nColoque o NR0000.sl2 na pasta: {DEFAULT_SAVE.parent}")
data = Data()
gd = data.gd
COLOR = {v: int(k) for k, v in gd["colors"].items()}

ent = nr_save.decrypt_entries(open(save_path, "rb").read())
names = nr_save.slot_names(ent[10])
char = nr_save.parse_character(names[0], ent[0])
load = vessels.read_loadout(ent[0], names[0])

def eff(eid):
    k = gd["effectIdToKey"].get(str(eid)); return data.eff[int(k)]
# ícone de cada relíquia (gerado por scripts/export_icons.py a partir do regulation.bin)
icons_path = ROOT / "data" / "relic_icons.json"
ICONS = json.load(open(icons_path)) if icons_path.exists() else {}
inv = []
for r in char["relics"]:
    it = gd["items"][str(r["itemId"])]
    inv.append({"handle": r["handle"], "itemId": r["itemId"], "iconId": ICONS.get(str(r["itemId"])),
                "name": it["name"], "color": gd["colors"][str(it["color"])],
                "color_id": it["color"], "type": gd["itemTypes"][str(it["type"])],
                "effects": [{"id": e[0], "curseId": e[1] if len(e) > 1 else None,
                             "key": eff(e[0])["key"], "name": eff(e[0])["name"],
                             "curseKey": eff(e[1])["key"] if len(e) > 1 else None,
                             "curse": eff(e[1])["name"] if len(e) > 1 else None} for e in r["effects"]]})
if reg_path:
    import regulation
    from effect_values import Describer
    P = regulation.load(reg_path, Path(__file__).parent.parent / "data" / "paramdefs",
                        ["AttachEffectParam", "SpEffectParam"], version=10340000)
    desc = Describer(P["AttachEffectParam"], P["SpEffectParam"])
    for r_raw, r in zip(char["relics"], inv):
        for e_raw, e in zip(r_raw["effects"], r["effects"]):
            e["values"] = desc.describe(e_raw[0])
            if len(e_raw) > 1:
                e["curseValues"] = desc.describe(e_raw[1])
normal = [r for r in inv if r["type"] != "DeepRelic"]
deep = [r for r in inv if r["type"] == "DeepRelic"]
owned_names = {data.vessel_ids[str(v)]["name"] for v in load["ownedVesselIds"] if str(v) in data.vessel_ids}

presets = data.meta["presets"]
results = []
t0 = time.time()
for nf in gd["nightfarers"]:
    sig = next(p for p in presets if p.get("signature") and p["nightfarers"] == [nf["id"]])
    vs = [v for v in nf["vessels"] if v["name"] in owned_names]
    row = {"nightfarer": nf["name"], "build": sig["name"], "tagline": sig.get("tagline"), "modes": {}}
    for mode in ("normal", "deep"):
        b = Build(data, sig, nf["id"], inv, mode)
        best = None
        for v in vs:
            r = best_for_vessel(b, v["slots"], normal, deep)
            if r and (best is None or r[0] > best[0]):
                best = (r[0], v["name"], v["slots"], r[1], r[2])
        s, vname, slots, relics, det = best
        row["modes"][mode] = {"score": round(s, 2), "vessel": vname, "slotColors": [gd["colors"][str(c)] for c in slots],
            "relics": [None if r is None else {k: r[k] for k in ("name", "iconId", "color", "type", "effects")} for r in relics[:3 if mode == "normal" else 6]],
            "checklist": [{"goal": g, "have": n, "max": m} for g, n, m in det],
            "missingGoals": [x["goal"] for x in b.report if not x["using"]]}
    results.append(row)
    print(f"{nf['name']:<11} normal={row['modes']['normal']['vessel']:<28} deep={row['modes']['deep']['vessel']}", flush=True)
json.dump({"character": char["name"], "relicCount": len(inv), "ownedVessels": sorted(owned_names),
           "presetsInGame": load["presets"], "metaSource": data.meta["source"], "results": results,
           "inventory": inv}, open(out_path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print(f"{time.time()-t0:.1f}s")
