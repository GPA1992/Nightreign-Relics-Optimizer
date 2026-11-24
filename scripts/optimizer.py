"""Otimizador de relíquias: melhor cálice + relíquias por Nightfarer, modo Normal e Profundeza.

Pontuação (por build/preset de meta):
  - cada objetivo tem peso (high 2, normal 1, low 0.5) e um teto de stacks
  - 1º stack vale o peso inteiro, os seguintes valem 60% (retorno decrescente)
  - efeito que não stacka consigo mesmo só conta uma vez por cálice
  - "Physical Attack Up" com nível N conta níveis >= N do mesmo grupo
  - objetivo não possuído -> usa a primeira alternativa possuída
  - objetivo com max 0 = efeito/maldição proibido no build
  - maldições: tier da comunidade (never = proibido; painful/unknown/free = custo)
  - efeitos de outro Nightfarer valem 0
Modo Normal: só os 3 slots normais. Profundeza: 3 normais + 3 profundos.
"""
import itertools
import json
from pathlib import Path

D = Path(__file__).resolve().parent.parent / "data"
W = {"high": 2.0, "normal": 1.0, "low": 0.5}
CURSE_COST = {"never": None, "painful": 1.0, "unknown": 0.6, "free": 0.15}
CURSE_MULT = {"none": 0.0, "mild": 0.5, "strong": 1.0}
# SUPOSIÇÃO (não confirmada): Night Invaders só aparecem na Profundeza, então esse efeito vale 0 no modo normal
DEEP_ONLY = {"attackPowerUpAfterDefeatingANightInvader"}
EXTRA_STACK = 0.6
ALT_FACTOR = 0.6


class Data:
    def __init__(self):
        self.gd = json.load(open(D / "game-data.json", encoding="utf-8"))
        st = json.load(open(D / "stacking.json", encoding="utf-8"))["effects"]
        self.meta = json.load(open(D / "meta.json", encoding="utf-8"))
        self.vessel_ids = json.load(open(D / "vessel_ids.json", encoding="utf-8"))
        self.eff = {int(e["key"]): e for e in self.gd["effects"].values()}
        self.slug = {e["slug"]: e for e in self.eff.values()}
        for e in self.eff.values():
            if e["slug"] in st:
                e["stacks"] = st[e["slug"]]
        self.curse_tier = {self.slug[s]["key"]: v["tier"] for s, v in self.meta["curseTiers"].items() if s in self.slug}
        self.vessel_slots = {}
        for nf in self.gd["nightfarers"]:
            for v in nf["vessels"]:
                self.vessel_slots[(nf["id"], v["name"])] = v["slots"]


def matches(goal_e, e):
    if goal_e["key"] == e["key"]:
        return True
    return ("group" in goal_e and goal_e.get("group") == e.get("group")
            and goal_e.get("level", 0) <= e.get("level", -1))


class Build:
    """Um preset de meta resolvido contra o inventário de um Nightfarer."""

    def __init__(self, data, preset, nf, inv, mode):
        self.data, self.nf, self.mode = data, nf, mode
        self.name, self.id = preset["name"], preset["id"]
        self.curse_mult = CURSE_MULT[preset.get("cursePenalty", "mild")]
        pools = [r for r in inv if r["type"] != "DeepRelic" or mode == "deep"]
        owned = lambda e: sum(1 for r in pools for x in r["effects"] if matches(e, data.eff[x["key"]]))
        goals = preset["goals"] + (preset.get("characterGoals") or {}).get(str(nf), [])
        self.goals, self.banned, self.report = [], set(), []
        for g in goals:
            e = data.slug[g["slug"]]
            if g["max"] == 0:
                self.banned.add(e["key"])
                continue
            if mode == "normal" and g["slug"] in DEEP_ONLY:
                continue
            alts = [data.slug[a] for a in g.get("alternatives", []) if owned(data.slug[a])]
            use = e if owned(e) else (alts.pop(0) if alts else None)
            self.report.append({"goal": e["name"], "using": use and use["name"], "priority": g["priority"]})
            if use:
                self.goals.append({"e": use, "alts": alts, "w": W[g["priority"]], "min": g["min"], "max": g["max"]})

    def relic_ok(self, r):
        for x in r["effects"]:
            if x["key"] in self.banned or x.get("curseKey") in self.banned:
                return False
            if x.get("curseKey") is not None and self.data.curse_tier.get(x["curseKey"]) == "never":
                return False
        return True

    def score(self, relics):
        effs, cost = [], 0.0
        for r in relics:
            for x in r["effects"]:
                e = self.data.eff[x["key"]]
                if e.get("nightfarer") is not None and e["nightfarer"] != self.nf:
                    continue
                effs.append(e)
                if x.get("curseKey") is not None:
                    c = CURSE_COST.get(self.data.curse_tier.get(x["curseKey"], "unknown"), 0.6)
                    cost += c * self.curse_mult
        total, detail = 0.0, []
        for g in self.goals:
            hits = [e for e in effs if matches(g["e"], e)]
            if not g["e"].get("stacks"):
                hits = list({e["key"]: e for e in hits}.values())  # cópias iguais não somam
            n = min(len(hits), g["max"])
            if n:
                total += g["w"] * (1 + EXTRA_STACK * (n - 1))
            elif any(matches(a, e) for a in g["alts"] for e in effs):
                total += g["w"] * ALT_FACTOR  # substituto vale menos que o efeito principal
            if g["min"] and n < g["min"]:
                total -= g["w"]
            detail.append((g["e"]["name"], n, g["max"]))
        return total - cost, detail


def best_for_vessel(build, slots, normal, deep, k=10, top=40):
    """Busca: poda por pontuação individual, enumera trios por bloco, combina os blocos."""
    def block(colors, pool):
        cands = []
        for c in colors:
            ok = [r for r in pool if (c == 0 or r["color_id"] == c) and build.relic_ok(r)]
            ok.sort(key=lambda r: -build.score([r])[0])
            cands.append([None] + ok[:k])
        res = {}
        for combo in itertools.product(*cands):
            rs = [r for r in combo if r]
            if len({r["handle"] for r in rs}) != len(rs):
                continue
            key = tuple(sorted(r["handle"] for r in rs))
            if key not in res:
                res[key] = (build.score(rs)[0], combo)
        return [c for _, c in sorted(res.values(), key=lambda t: -t[0])[:top]]

    nb = block(slots[:3], normal)
    db = block(slots[3:], deep) if build.mode == "deep" else [(None, None, None)]
    best = None
    for a in nb:
        for b in db:
            rs = [r for r in (*a, *b) if r]
            s, det = build.score(rs)
            if best is None or s > best[0]:
                best = (s, list(a) + list(b), det)
    return best
