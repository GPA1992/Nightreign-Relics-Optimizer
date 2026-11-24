"""Gera o catálogo numérico a partir do regulation.bin, sem depender de um save."""
import json
import sys
from pathlib import Path

from effect_values import Describer

ROOT = Path(__file__).resolve().parent.parent


def write_catalog(attach, speffect):
    game = json.loads((ROOT / "data/game-data.json").read_text(encoding="utf-8"))
    describe = Describer(attach, speffect).describe
    catalog = {}
    for raw_id in game["effectIdToKey"]:
        effect_id = int(raw_id)
        if effect_id not in attach:
            continue
        effect = describe(effect_id)
        del effect["debuff"]
        catalog[raw_id] = effect
    target = ROOT / "data/effect-stats.json"
    target.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(catalog)} variacoes de efeitos em {target.name}")


if __name__ == "__main__":
    import regulation

    tables = regulation.load(sys.argv[1], ROOT / "data/paramdefs", ["AttachEffectParam", "SpEffectParam"], 10340000)
    write_catalog(tables["AttachEffectParam"], tables["SpEffectParam"])
