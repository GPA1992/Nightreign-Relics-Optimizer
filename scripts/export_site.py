"""Exporta os dados do resultado.json para os sites.

site/            -> builds.json e inventario.json no formato antigo (site/index.html)
nr-opt/data/     -> builds.json (cabeçalho), inventory.json e optimizer.json (o otimizador roda no navegador)
"""
import argparse
import json
import sys
from pathlib import Path
from statistics import median

sys.path.insert(0, str(Path(__file__).parent))
from optimizer import Data

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("result", nargs="?", default="resultado.json", type=Path)
parser.add_argument("--optimizer-only", action="store_true", help="exporta apenas o catalogo publico")
args = parser.parse_args()

root = Path(__file__).resolve().parent.parent
data = Data()
gd = data.gd

# ícone de status de cada efeito/maldição (effectId do save -> AttachEffectParam.statusIconId)
status_path = root / "nr-opt" / "public" / "icones_status" / "effect_to_status_icon.json"
STATUS = json.load(open(status_path, encoding="utf-8")) if status_path.exists() else {}


def status_icon(effect_id):
    s = STATUS.get(str(effect_id)) if effect_id is not None else None
    return s["iconId"] if s and s.get("hasImage") else None


def vals(v):
    v = v or {}
    return v.get("values", []), bool(v.get("conditional")), v.get("stats", [])


def dump(obj, path):
    json.dump(obj, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


dest = root / "nr-opt" / "data"


def effect_out(e):
    v, cond, s = vals(e.get("values"))
    cv, ccond, cs = vals(e.get("curseValues"))
    if data.eff.get(e["key"], {}).get("slug") == "boostsAttackPowerOfAddedAffinityAttacks":
        # As quatro taxas descrevem o mesmo bônus sobre a afinidade adicionada.
        elements = {"dmg.magic", "dmg.fire", "dmg.lightning", "dmg.holy"}
        rates = {amount for key, amount in s if key in elements}
        if len(rates) == 1:
            rate = rates.pop()
            s = [(key, amount) for key, amount in s if key not in elements] + [("dmg.addedAffinity", rate)]
            v = [f"{rate:+g}% de dano de afinidade adicionada".replace(".", ",")]
        cond = True
    return {"k": e["key"], "n": e["name"], "ic": e["icon"], "v": v, "cond": cond, "s": s,
            "ck": e.get("curseKey"), "c": e.get("curse"), "cic": e["curseIcon"], "cv": cv, "ccond": ccond, "cs": cs}


def export_inventory(result):
    for r in result["inventory"]:
        for e in r["effects"]:
            e["icon"] = status_icon(e.get("id"))
            e["curseIcon"] = status_icon(e.get("curseId"))

    header = {k: result[k] for k in ("character", "relicCount", "ownedVessels", "metaSource")}
    header["presets"] = [{"hero": p["hero"], "name": p["name"]} for p in result["presetsInGame"]]

    # ---------- site antigo ----------
    old_inv = [{"n": r["name"], "c": r["color"], "t": r["type"], "e": [[e["name"], e["curse"], vals(e.get("values"))[0], vals(e.get("curseValues"))[0], vals(e.get("values"))[1]] for e in r["effects"]]} for r in result["inventory"]]
    if (root / "site").exists():
        dump(old_inv, root / "site" / "inventario.json")
        dump({**header, "results": result["results"]}, root / "site" / "builds.json")
        print(f"atualizado: {root / 'site'}")

    inventory = [{"h": r["handle"], "n": r["name"], "c": r["color"], "t": r["type"], "i": r.get("iconId"),
                  "e": [effect_out(e) for e in r["effects"]]} for r in result["inventory"]]
    dump(inventory, dest / "inventory.json")
    presets = [{**p, "vessel": data.vessel_ids.get(str(p.get("vessel")), {}).get("name")}
               for p in result["presetsInGame"]]
    dump({**header, "presets": presets, "results": result["results"]}, dest / "builds.json")


# catálogo de efeitos (com regras de empilhamento)
effects = {str(k): {"slug": e["slug"], "name": e["name"], "nf": e.get("nightfarer"), "stacks": bool(e.get("stacks")),
                    "group": e.get("group"), "level": e.get("level")} for k, e in data.eff.items()}

# Catálogo público de cálices. A posse fica no inventário privado.
slots_of = lambda s: [int(x) for x in s.split()] if isinstance(s, str) else list(s)
anyone = [{"name": v["name"], "slots": slots_of(v["slots"])} for v in gd["anyoneVessels"]]
def hero_vessels(nf):
    own = [{"name": v["name"], "slots": slots_of(v["slots"])} for v in nf["vessels"]]
    names = {v["name"] for v in own}
    return own + [v for v in anyone if v["name"] not in names]


heroes = [{"id": nf["id"], "name": nf["name"], "vessels": hero_vessels(nf)} for nf in gd["nightfarers"]]

# maldições: tiers do meta antigo, sobrescritos pela pesquisa nova
curse_tiers = {}
for slug, v in data.meta["curseTiers"].items():
    if slug in data.slug:
        curse_tiers[str(data.slug[slug]["key"])] = v["tier"]

builds, weights, weight_magnitudes, character_curse_exceptions = [], {}, {}, {}
for p in data.meta["presets"]:
    builds.append({"id": p["id"], "name": p["name"], "tagline": p.get("tagline"), "description": p.get("description"),
                   "nightfarers": p.get("nightfarers") or [], "signature": bool(p.get("signature")),
                   "modes": ["normal", "deep"], "kind": "meta" if p.get("signature") else "generic",
                   "cursePenalty": p.get("cursePenalty", "mild"), "goals": p["goals"],
                   "characterGoals": p.get("characterGoals") or {}, "source": data.meta.get("source")})

TIER_NEW = {"ok_varias": "free", "ok_uma": "once", "evitar": "avoid"}
MAGNITUDE_STATS = {"danoPct": "dmg.all", "hpMaxPct": "rate.maxHpRate", "vigor": "attr.vigor",
                   "danoRecebidoPct_físico": "taken.physical", "danoRecebidoPct_elemental": "taken.elemental"}
for research in sorted((root / "meta").glob("meta_*.json")):
    M = json.load(open(research, encoding="utf-8"))
    weighted_slugs = {s for hero in M["personagens"].values() for s in hero.get("pesosStatus", {})}
    for slug, effect in M.get("efeitos", {}).items():
        if slug not in weighted_slugs:
            continue
        reference = {}
        for field, stat in MAGNITUDE_STATS.items():
            values = [abs(v[field]) for v in effect["variantes"] if v.get(field)]
            if values:
                reference[stat] = median(values)
        if reference:
            weight_magnitudes[slug] = reference
    for group, tier in TIER_NEW.items():
        for slug in (M.get("maldicoes", {}).get(group) or {}):
            if slug in data.slug:
                curse_tiers[str(data.slug[slug]["key"])] = tier
    exceptions = M.get("maldicoes", {}).get("excecoesPorBuild") or {}
    for hero in M["personagens"].values():
        nf = hero["nightfarerId"]
        weights.setdefault(str(nf), {}).update({s: w for s, w in hero.get("pesosStatus", {}).items() if not s.startswith("_") and s in data.slug})
        if accepted := hero.get("maldicoesAceitasPersonagem"):
            slugs = character_curse_exceptions.setdefault(str(nf), set())
            slugs.update(accepted)
        for b in hero["builds"]:
            sources = [M["fontes"][key] for key in b.get("fontes", [])]
            builds.append({"id": b["id"], "name": b["name"], "tagline": b.get("tagline"), "description": b.get("description"),
                           "nightfarers": b.get("nightfarers") or [nf], "signature": bool(b.get("signature")), "researched": True,
                           "modes": b.get("modos") or ["normal", "deep"], "kind": b.get("tipo", "meta"),
                           "cursePenalty": b.get("cursePenalty", "mild"), "goals": b["goals"], "characterGoals": {},
                           "keyRelics": b.get("relicsChave") or [], "curseExceptions": exceptions.get(b["id"], []),
                           "sources": [{"title": source["title"], "url": source.get("url")} for source in sources],
                           "source": f"{research.name} ({M.get('geradoEm', '')})"})

dump({"effects": effects, "heroes": heroes, "curseTiers": curse_tiers, "builds": builds, "weights": weights,
      "weightMagnitudes": weight_magnitudes,
      "characterCurseExceptions": {nf: sorted(slugs) for nf, slugs in character_curse_exceptions.items()},
      "deepOnly": ["attackPowerUpAfterDefeatingANightInvader", "physicalAttackUpPlus3", "physicalAttackUpPlus4",
                   "raiderHitWithCharacterSkillToReduceEnemyAttackPower"]}, dest / "optimizer.json")
print(f"atualizado: {dest} ({len(builds)} builds, {len(curse_tiers)} maldições com tier)")

if not args.optimizer_only:
    with args.result.open(encoding="utf-8") as file:
        export_inventory(json.load(file))
