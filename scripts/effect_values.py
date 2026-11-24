"""Traduz efeitos de relíquia (AttachEffectParam) em valores numéricos legíveis.

Cada efeito aponta para SpEffects (passivos, permanentes, ao acertar). Seguimos a cadeia
(substituição, ciclo, ao atacar, ao matar...) e traduzimos os campos que fogem do padrão.
"Padrão" = valor mais comum do campo em todo o SpEffectParam.
"""
import collections

ROOTS = ("passiveSpEffectId_1", "passiveSpEffectId_2", "passiveSpEffectId_3", "permanentSpEffectId", "onHitSpEffect")
LINKS = ("replaceSpEffectId", "cycleOccurrenceSpEffectId", "atkOccurrenceSpEffectId", "applyIdOnKillSp",
         "applyIdOnGetSoul", "accumuOverFireId", "accumuUnderFireId")
COND = ("stateInfo", "invocationConditionsStateChange1", "invocationConditionsStateChange2",
        "enemyStateInfoTrigger", "triggerOnWepType", "wepTypeTrigger", "conditionHp",
        "magicSubCategoryChange1", "wepParamChange", "throwAttackParamChange")

ELEM = {"physics": "físico", "magic": "mágico", "fire": "de fogo", "thunder": "de raio", "dark": "sagrado"}
CUT = {"slash": "corte", "blow": "impacto", "thrust": "perfuração", "neutral": "padrão",
       "magic": "mágico", "fire": "de fogo", "thunder": "de raio", "dark": "sagrado"}
STATS = {"addLifeForceStatus": "Vitalidade", "addWillpowerStatus": "Mente", "addEndureStatus": "Fortitude",
         "addStrengthStatus": "Força", "addDexterityStatus": "Destreza", "addMagicStatus": "Inteligência",
         "addFaithStatus": "Fé", "addLuckStatus": "Arcano"}
RESIST = {"changePoisonResistPoint": "veneno", "changeDiseaseResistPoint": "podridão", "changeBloodResistPoint": "sangramento",
          "changeFreezeResistPoint": "congelamento", "changeSleepResistPoint": "sono", "changeMadnessResistPoint": "loucura",
          "changeCurseResistPoint": "morte"}
BUILDUP = {"poizonAttackPower": "veneno", "diseaseAttackPower": "podridão", "bloodAttackPower": "sangramento",
           "freezeAttackPower": "congelamento", "sleepAttackPower": "sono", "madnessAttackPower": "loucura",
           "curseAttackPower": "morte"}
RATES = {"maxHpRate": "HP máximo", "maxMpRate": "FP máximo", "maxStaminaRate": "stamina máxima",
         "soulRate": "runas obtidas", "ultimateArtGaugeRate": "carga da Arte Suprema", "saAttackPowerRate": "dano de postura",
         "toughnessDamageCutRate": "dano de postura recebido", "changeHpEstusFlaskCorrectRate": "cura do frasco",
         "regainRate": "HP recuperado ao revidar", "artsConsumptionRate": "custo de FP das habilidades",
         "magicConsumptionRate": "custo de FP de feitiços", "miracleConsumptionRate": "custo de FP de encantamentos",
         "goodsConsumptionRate": "consumo de itens"}


# chaves estáveis (em inglês) para os números estruturados que o site soma no resumo
STAT_ELEM = {"physics": "physical", "magic": "magic", "fire": "fire", "thunder": "lightning", "dark": "holy"}
STAT_CUT = {"slash": "slash", "blow": "strike", "thrust": "pierce", "neutral": "standard",
            "magic": "magic", "fire": "fire", "thunder": "lightning", "dark": "holy"}
STAT_ATTR = {"addLifeForceStatus": "vigor", "addWillpowerStatus": "mind", "addEndureStatus": "endurance",
             "addStrengthStatus": "strength", "addDexterityStatus": "dexterity", "addMagicStatus": "intelligence",
             "addFaithStatus": "faith", "addLuckStatus": "arcane"}
STAT_STATUS = {"changePoisonResistPoint": "poison", "changeDiseaseResistPoint": "rot", "changeBloodResistPoint": "bleed",
               "changeFreezeResistPoint": "frost", "changeSleepResistPoint": "sleep", "changeMadnessResistPoint": "madness",
               "changeCurseResistPoint": "death", "poizonAttackPower": "poison", "diseaseAttackPower": "rot",
               "bloodAttackPower": "bleed", "freezeAttackPower": "frost", "sleepAttackPower": "sleep",
               "madnessAttackPower": "madness", "curseAttackPower": "death"}


def pct(v):
    s = f"{v:+.1f}".replace(".", ",").replace("-", "−")
    return s[:-2] if s.endswith(",0") else s


class Describer:
    def __init__(self, attach, speffect):
        self.A, self.S = attach, speffect
        self.dflt = {}
        sample = next(iter(speffect.values()))
        for f in sample:
            self.dflt[f] = collections.Counter(repr(r[f]) for r in speffect.values()).most_common(1)[0][0]

    def _fields(self, sid):
        r = self.S.get(sid)
        return {} if r is None else {f: v for f, v in r.items() if repr(v) != self.dflt[f]}

    def _translate(self, f, stats):
        """Devolve os textos legíveis e preenche `stats` com pares (chave, número) para somar no site."""
        out = []
        atk = {k: f[k + "AttackRate"] for k in ELEM if k + "AttackRate" in f}
        if atk:
            vals = set(round(v, 4) for v in atk.values())
            if len(atk) == 5 and len(vals) == 1:
                out.append(f"{pct((next(iter(vals)) - 1) * 100)}% de dano (todos os tipos)")
                stats.append(("dmg.all", round((next(iter(vals)) - 1) * 100, 2)))
            else:
                out += [f"{pct((v - 1) * 100)}% de dano {ELEM[k]}" for k, v in atk.items()]
                stats += [("dmg." + STAT_ELEM[k], round((v - 1) * 100, 2)) for k, v in atk.items()]
        cut = {k: f[k + "DamageCutRate"] for k in CUT if k + "DamageCutRate" in f}
        if cut:
            phys = [cut.get(k) for k in ("slash", "blow", "thrust", "neutral")]
            if all(p is not None for p in phys) and len({round(p, 4) for p in phys}) == 1:
                for k in ("slash", "blow", "thrust", "neutral"):
                    cut.pop(k)
                out.append(f"{pct((phys[0] - 1) * 100)}% de dano físico recebido")
                stats.append(("taken.physical", round((phys[0] - 1) * 100, 2)))
            elems = {k: v for k, v in cut.items() if k in ("magic", "fire", "thunder", "dark")}
            if len(elems) == 4 and len({round(v, 4) for v in elems.values()}) == 1:
                out.append(f"{pct((next(iter(elems.values())) - 1) * 100)}% de dano elemental recebido")
                stats.append(("taken.elemental", round((next(iter(elems.values())) - 1) * 100, 2)))
                cut = {k: v for k, v in cut.items() if k not in elems}
            out += [f"{pct((v - 1) * 100)}% de dano {CUT[k]} recebido" for k, v in cut.items()]
            stats += [("taken." + STAT_CUT[k], round((v - 1) * 100, 2)) for k, v in cut.items()]
        for k, lab in RATES.items():
            if k in f and isinstance(f[k], float) and f[k] > 0:
                out.append(f"{pct((f[k] - 1) * 100)}% {lab}")
                stats.append(("rate." + k, round((f[k] - 1) * 100, 2)))
        for k, lab in STATS.items():
            if k in f:
                out.append(f"{lab} {f[k]:+d}")
                stats.append(("attr." + STAT_ATTR[k], f[k]))
        res = {k: f[k] for k in RESIST if k in f}
        if len(res) == len(RESIST) and len(set(res.values())) == 1:
            out.append(f"todas as resistências {next(iter(res.values())):+d}")
            stats.append(("res.all", next(iter(res.values()))))
        else:
            out += [f"resistência a {RESIST[k]} {v:+d}" for k, v in res.items()]
            stats += [("res." + STAT_STATUS[k], v) for k, v in res.items()]
        for k, lab in BUILDUP.items():
            if k in f:
                out.append(f"acúmulo de {lab} {f[k]:+d}")
                stats.append(("buildup." + STAT_STATUS[k], f[k]))
        if "changeHpRate" in f and f["changeHpRate"]:
            v = -f["changeHpRate"]
            out.append(f"{'recupera' if v > 0 else 'perde'} {abs(v):g}% do HP máx.")
            stats.append(("hp.pct", v))
        if "changeHpPoint" in f and f["changeHpPoint"]:
            v = -f["changeHpPoint"]
            out.append(f"{'recupera' if v > 0 else 'perde'} {abs(v)} HP")
            stats.append(("hp.flat", v))
        if "changeMpPoint" in f and f["changeMpPoint"]:
            v = -f["changeMpPoint"]
            out.append(f"{'recupera' if v > 0 else 'perde'} {abs(v)} FP")
            stats.append(("fp.flat", v))
        if "changeMpRate" in f and f["changeMpRate"]:
            v = -f["changeMpRate"]
            out.append(f"{'recupera' if v > 0 else 'perde'} {abs(v):g}% do FP máx.")
            stats.append(("fp.pct", v))
        if f.get("ultimateArtGauge"):
            out.append(f"carga da Arte Suprema {f['ultimateArtGauge']:+g}".replace(".", ","))
            stats.append(("ult.gauge", f["ultimateArtGauge"]))
        if f.get("additionalCharacterSkillUse"):
            out.append(f"+{f['additionalCharacterSkillUse']} uso da habilidade")
            stats.append(("skill.uses", f["additionalCharacterSkillUse"]))
        if f.get("characterSkillCooldownReduction"):
            out.append(f"recarga da habilidade ×{f['characterSkillCooldownReduction']:g}".replace(".", ","))
            stats.append(("skill.cooldown", round((f["characterSkillCooldownReduction"] - 1) * 100, 2)))
        if f.get("startGoodsId", 0) > 0:
            out.append(f"começa com {f.get('startingItemAmount', 1)} item(ns)")
        tick = f.get("motionInterval", 0)
        if tick and tick > 0 and any(x.startswith(("recupera", "perde")) for x in out):
            out = [x + f" a cada {tick:g}s" if x.startswith(("recupera", "perde")) else x for x in out]
        if f.get("effectEndurance", 0) > 1:
            out.append(f"dura {f['effectEndurance']:g}s")
        return out

    def describe(self, effect_id):
        a = self.A.get(effect_id)
        if a is None:
            return {"values": [], "conditional": False, "debuff": False}
        values, cond, seen, stats = [], False, set(), []
        stack = [(a[k], k != "passiveSpEffectId_1" and k != "passiveSpEffectId_2" and k != "passiveSpEffectId_3")
                 for k in ROOTS if a[k] > 0]
        while stack:
            sid, linked = stack.pop(0)
            if sid in seen or sid not in self.S:
                continue
            seen.add(sid)
            f = self._fields(sid)
            if linked or any(k in f for k in COND):
                cond = True
            found = []
            for v in self._translate(f, found):
                if v not in values:
                    values.append(v)
            for s in found:
                if list(s) not in stats:
                    stats.append(list(s))
            stack += [(f[k], True) for k in LINKS if isinstance(f.get(k), int) and f[k] > 0]
        return {"values": values, "conditional": cond, "debuff": bool(a.get("isDebuff")), "stats": stats}
