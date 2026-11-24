"""Gera meta_wylder_raider_ironeye.json a partir da pesquisa (2026-11-24).

Cada efeito é validado contra data/game-data.json (slug) e recebe os valores reais
do regulation.bin 1.03.4 (scripts/effect_values.py). Formato de build = mesmo do meta.json
(goals com slug/min/max/priority/alternatives), então o otimizador consome direto.
"""
import json, pickle, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from effect_values import Describer
import regulation

gd = json.load(open(ROOT / "data/game-data.json"))
SLUGS = {e["slug"]: e for e in gd["effects"].values()}
IDS_BY_KEY = {}
for eid, k in gd["effectIdToKey"].items():
    IDS_BY_KEY.setdefault(k, []).append(int(eid))

SOURCES = {
    "cider": {"title": "Cider – Nightreign Guide (+DLC), solo climbing random trios to Depth 5 / 9999 (Core-6 relics, curses, números)",
              "url": "https://sites.google.com/view/nightreign-guide-9999/", "type": "guia", "weight": "alto"},
    "steam_raider_don": {"title": "Steam – What are the best raider deep of night relic effects to look for?",
                         "url": "https://steamcommunity.com/app/2622380/discussions/0/603042108906064761/", "type": "discussão", "weight": "médio"},
    "steam_best_don": {"title": "Steam – What are the best relics for deep of the night? (Wylder/Ironeye)",
                       "url": "https://steamcommunity.com/app/2622380/discussions/0/690868226470554105/", "type": "discussão", "weight": "médio"},
    "steam_wylder_don": {"title": "Steam – Wylder is USELESS in DON (respostas com build)",
                         "url": "https://steamcommunity.com/app/2622380/discussions/0/603043375716846240/", "type": "discussão", "weight": "baixo"},
    "steam_ironeye_opt": {"title": "Steam – Optimized Ironeye Discussion",
                          "url": "https://steamcommunity.com/app/2622380/discussions/0/766311475521270774/", "type": "discussão", "weight": "médio"},
    "steam_ironeye_advice": {"title": "Steam – Need Advice on Wylder and Ironeye",
                             "url": "https://steamcommunity.com/app/2622380/discussions/0/686367227806624027/", "type": "discussão", "weight": "médio"},
    "steam_ironeye_op": {"title": "Steam – An Overpowered Build Guide for the Ironeye",
                         "url": "https://steamcommunity.com/app/2622380/discussions/0/594028416743844996/", "type": "discussão", "weight": "baixo (pré-DoN)"},
    "steam_rate_loadouts": {"title": "Steam – Rate my Relic Loadouts! (Will of Balance vs Will of the Balancers)",
                            "url": "https://steamcommunity.com/app/2622380/discussions/0/586183940257350606/", "type": "discussão", "weight": "médio"},
    "steam_guardian_d5": {"title": "Steam – Tips on Guardian Depth 5 (o que rola em relíquia normal vs profunda)",
                          "url": "https://steamcommunity.com/app/2622380/discussions/0/659341490665846360/", "type": "discussão", "weight": "médio"},
    "steam_keep_sell": {"title": "Steam – Which Depth Relics to Keep and Sell?",
                        "url": "https://steamcommunity.com/app/2622380/discussions/0/572641938359119908/", "type": "discussão", "weight": "médio"},
    "togame_ironeye": {"title": "togame.io – Elden Ring Nightreign Ironeye Best Relic and Weapon",
                       "url": "https://togame.io/a/elden-ring-nightreign-ironeye-best-relic-weapon/", "type": "guia", "weight": "médio"},
    "deltia_raider_balancers": {"title": "Deltia's Gaming – Best Raider Build for Everdark Balancers (só trecho; página bloqueada)",
                                "url": "https://deltiasgaming.com/elden-ring-nightreign-best-raider-build-for-everdark-balancers/", "type": "guia", "weight": "médio"},
    "deltia_balance_relic": {"title": "Deltia's Gaming – Everdark Balancers Relic, Explained (só trecho)",
                             "url": "https://deltiasgaming.com/elden-ring-nightreign-everdark-balancers-relic-explained/", "type": "guia", "weight": "médio"},
    "fextra_dregs": {"title": "Fextralife – The Night of Dregs", "url": "https://eldenringnightreign.wiki.fextralife.com/The_Night_of_Dregs", "type": "wiki", "weight": "alto (efeitos)"},
    "fextra_balance": {"title": "Fextralife – The Will of Balance", "url": "https://eldenringnightreign.wiki.fextralife.com/The_Will_of_Balance", "type": "wiki", "weight": "alto (efeitos)"},
    "game8_ironeye": {"title": "Game8 – Ironeye Best Build, Weapons, and Relics", "url": "https://game8.co/games/Elden-Ring-Nightreign/archives/522668", "type": "guia", "weight": "baixo (pré-DoN)"},
    "game8_builds": {"title": "Game8 – Best Builds For All Classes (Raider)", "url": "https://game8.co/games/Elden-Ring-Nightreign/archives/525373", "type": "guia", "weight": "baixo"},
    "hogchamp": {"title": "HogChampTV/nightreign-relic-optimizer – presets e tiers de maldição (pesquisa 2026-10)",
                 "url": "https://github.com/HogChampTV/nightreign-relic-optimizer", "type": "dataset", "weight": "médio"},
    "regulation": {"title": "regulation.bin local (App 1.03.2 / Regulation 1.03.4) – valores lidos de AttachEffectParam/SpEffectParam",
                   "url": None, "type": "dados do jogo", "weight": "fonte da verdade para números"},
}

UNIQUE_RELICS = {  # item IDs do EquipParamAntique
    "The Will of Balance (Everdark Balancers, vermelha)": 2071,
    "The Will of the Balancers (Balancers, azul)": 2070,
    "The Night of Dregs (Dreglord, vermelha)": 2080,
    "Night of the Fathom": 2030, "Dark Night of the Fathom": 2031,
    "Night of the Wise": 2020, "Night of the Champion": 2050, "Dark Night of the Champion": 2051,
    "Edge of Order": 13002, "Cracked Sealing Wax": 13001,
    "Torn Braided Cord": 15000, "Black Claw Necklace": 15002,
    "The Wylder's Earring": 11001, "Silver Tear": 11002, "Slate Whetstone": 11000,
}


def g(slug, prio, mn=0, mx=10, alts=(), note=None):
    if slug not in SLUGS:
        raise KeyError(slug)
    for a in alts:
        if a not in SLUGS:
            raise KeyError(a)
    d = {"slug": slug, "min": mn, "max": mx, "priority": prio, "alternatives": list(alts)}
    if note:
        d["note"] = note
    return d


def ban(slug, note=None):
    return g(slug, "normal", 0, 0, (), note)


# ---------------------------------------------------------------- personagens
CHARS = {
  "raider": {
    "nightfarerId": 4, "nomePt": "Corsário", "nomeEn": "Raider",
    "papel": "Frontline de Força: tanka, quebra postura, puxa aggro. Ult revive 1 barra.",
    "alvos": {"hpProfundeza5": "1600–1700 (Cider: 'Raider needs around 1700 HP at Depth 5'); ~1200 base no nível 15",
              "danoRelicsProfundeza": "~+40% de dano vindo de relíquias já basta em D4–5 (Cider)"},
    "pesosStatus": {
      "_escala": "0–10; quanto esse efeito vale para o personagem independentemente do build",
      "increasedMaximumHP": 10, "vigorPlus3": 8, "vigorPlus2": 7, "vigorPlus1": 5,
      "takingDamageBoostsDamageNegation": 9, "raiderHitWithCharacterSkillToReduceEnemyAttackPower": 9,
      "partialHPRestorationUponPostDamageAttacksPlus2": 9, "partialHPRestorationUponPostDamageAttacksPlus1": 8, "partialHpRestorationUponPostDamageAttacks": 7,
      "attackPowerUpAfterDefeatingANightInvader": 8, "defeatingEnemiesFillsMoreOfTheArtGaugePlus1": 8, "defeatingEnemiesFillsMoreOfTheArtGauge": 7,
      "dmgNegationUpWhileChargingAttacks": 7, "successiveAttacksNegateDamage": 7, "improvedDamageNegationAtFullHP": 6, "improvedDamageNegationAtLowHP": 4,
      "improvedMeleeAttackPower": 7, "improvedChargeAttacks": 7, "improvedJumpAttacks": 6, "improvedSkillAttackPower": 6,
      "physicalAttackUpPlus4": 6, "physicalAttackUpPlus3": 5, "takingAttacksImprovesAttackPower": 6,
      "spikedCrackedTearInPossessionAtStartOfExpedition": 4,
      "improvedStanceBreaking": 6, "improvedStanceBreakingWhenTwoHanding": 5, "improvedStanceBreakingWhenWieldingTwoArmaments": 5,
      "maxHPIncreasedForEachGreatEnemyDefeatedAtAGreatChurch": 5, "attackPowerUpWhenFacingPoisonAfflictedEnemyPlus2": 5,
      "improvedPhysicalDamageNegationPlus2": 3, "attackPowerPermanentlyIncreasedForEachEvergaolPrisonerDefeated": 3,
      "staminaRecoveryUponLandingAttacks": 4, "characterSkillCooldownReduction": 3,
    },
    "observacoesPesos": [
      "Negação física pura é contestada no Raider: em D4+ 'enemies just do your max HP per hit' (Steam). Por isso peso 3.",
      "Cider marca 'Taking Damage Boosts Damage Negation' como prioridade extrema, mas o dataset HogChamp diz que esse efeito nunca apareceu em relíquia real. No jogo ele dá −21% de dano recebido por 10s.",
      "Attack Up vs envenenado +2 vale porque 'nearly every team has a poison Ironeye' (Steam).",
    ],
    "builds": [
      {"id": "raider-vigor-tank", "name": "Vigor Tank (núcleo Cider)", "modos": ["normal", "deep"], "tipo": "meta",
       "tagline": "HP máximo acima de tudo, debuff de ataque na skill, cura ao revidar",
       "description": "O build de referência para D5: Raider é o único em que empilhar Vigor continua certo em D4+. Normal: Vigor / Dark Night of the Fathom. Profundo: debuff da skill, +10% HP, Partial HP Restoration +1/+2. Dano vem de poucos 'damage ups'; o resto é sobreviver e quebrar postura.",
       "relicsChave": ["Dark Night of the Fathom", "Night of the Fathom"], "fontes": ["cider", "steam_raider_don", "hogchamp"],
       "cursePenalty": "mild",
       "goals": [
         g("increasedMaximumHP", "high", 1, 10, ("vigorPlus3", "vigorPlus2", "maxHPIncreasedForEachGreatEnemyDefeatedAtAGreatChurch")),
         g("raiderHitWithCharacterSkillToReduceEnemyAttackPower", "high", 0, 1, note="só em relíquia profunda; −13% no ataque inimigo por pouco tempo (Steam)"),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "high", 0, 10, ("partialHPRestorationUponPostDamageAttacksPlus1", "partialHpRestorationUponPostDamageAttacks")),
         g("vigorPlus3", "normal", 0, 10, ("vigorPlus2", "vigorPlus1")),
         g("takingDamageBoostsDamageNegation", "high", 0, 1, note="Cider: prioridade extrema; pode não rolar em relíquia"),
         g("dmgNegationUpWhileChargingAttacks", "normal", 0, 1, ("successiveAttacksNegateDamage",)),
         g("improvedDamageNegationAtFullHP", "normal", 0, 1, ("improvedDamageNegationAtLowHP",)),
         g("attackPowerUpAfterDefeatingANightInvader", "high", 0, 10),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "normal", 0, 1, ("defeatingEnemiesFillsMoreOfTheArtGauge",)),
         g("improvedMeleeAttackPower", "normal", 0, 10, ("improvedChargeAttacks", "physicalAttackUpPlus4")),
         g("improvedStanceBreaking", "low", 0, 10, ("improvedStanceBreakingWhenTwoHanding",)),
         ban("reducedVigorAndArcane", "−60 HP: anti-sinergia direta"), ban("reducedVigor"), ban("nearDeathReducesMaxHP"),
       ]},
      {"id": "raider-balancers-jump", "name": "Balancers / Jump L2 (DLC)", "modos": ["normal", "deep"], "tipo": "variação DLC",
       "tagline": "As duas relíquias dos Balancers + ataques pulando com a skill da arma",
       "description": "Com The Will of the Balancers (azul) e The Will of Balance (vermelha, Everdark) o Raider ganha ~+10% de ataque base (equivale a ~3 Evergaols) e destrói com Jumping L2. Combine com jump/skill attack. Cider: as relíquias dos Balancers dão até 48% de dano spammando skill de arma/Ash of War.",
       "relicsChave": ["The Will of Balance (Everdark Balancers, vermelha)", "The Will of the Balancers (Balancers, azul)"],
       "fontes": ["deltia_raider_balancers", "deltia_balance_relic", "cider", "fextra_balance"], "cursePenalty": "mild",
       "goals": [
         g("improvedMeleeAttackPower", "high", 1, 10, note="cada relíquia Balancer traz uma linha (+6% cada no jogo)"),
         g("improvedSkillAttackPower", "high", 1, 10, note="+15% por linha"),
         g("occasionallyNullifyAttacksWhenDamageNegationsIsLowered", "normal", 0, 1, note="só na Will of Balance (vermelha); ~20% de chance com negação reduzida"),
         g("improvedJumpAttacks", "high", 0, 10),
         g("increasedMaximumHP", "high", 0, 10, ("vigorPlus3",)),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "normal", 0, 10, ("partialHPRestorationUponPostDamageAttacksPlus1", "partialHpRestorationUponPostDamageAttacks")),
         g("attackPowerUpAfterDefeatingANightInvader", "normal", 0, 10),
         g("continuousFpRecovery", "low", 0, 10, note="só na Will of the Balancers (azul); ajuda a spammar skill"),
         g("physicalAttackUpPlus4", "normal", 0, 10, ("physicalAttackUpPlus3",)),
         ban("reducedVigorAndArcane"),
       ]},
      {"id": "raider-dregs-rot", "name": "Night of Dregs / Podridão (DLC)", "modos": ["normal", "deep"], "tipo": "variação DLC (menos documentada)",
       "tagline": "Toma dano de propósito: ataca com podridão, cura na podridão, ganha ataque com barras de status",
       "description": "The Night of Dregs: ganha ataque conforme as barras de status enchem, armas ganham podridão (+25 de acúmulo por 12s) ao tomar dano e podridão perto cura 15 HP a cada 1,3s por 15s. Encaixa no Raider que já toma hit no Retaliate (Torn Braided Cord / 'Taking attacks improves attack power'). As maldições de acúmulo de podridão/veneno viram sinergia. Evidência: descrições da wiki + nota de sinergia no dataset HogChamp; poucos guias escritos.",
       "relicsChave": ["The Night of Dregs (Dreglord, vermelha)", "Torn Braided Cord"], "fontes": ["fextra_dregs", "hogchamp", "game8_builds"], "cursePenalty": "mild",
       "goals": [
         g("statusAilmentGaugesSlowlyIncreaseAttackPower", "high", 1, 1),
         g("attacksInflictRotWhenDamageIsTaken", "high", 0, 1),
         g("rotInVicinityCausesContinuousHpRecovery", "high", 0, 1),
         g("takingAttacksImprovesAttackPower", "high", 0, 10, note="+15% por 10s ao tomar hit"),
         g("raiderDamageTakenWhileUsingCharacterSkillImprovesAttack", "high", 0, 1),
         g("attackPowerUpWhenFacingScarletRotAfflictedEnemyPlus2", "normal", 0, 10, ("attackPowerUpWhenFacingScarletRotAfflictedEnemyPlus1", "attackPowerUpWhenFacingScarletRotAfflictedEnemy")),
         g("poisonAndRotInVicinityIncreasesAttackPower", "normal", 0, 1),
         g("physicalAttackUpPlus3", "normal", 0, 10, note="Dano físico para os slots profundos, incluindo o nível +4."),
         g("raiderHitWithCharacterSkillToReduceEnemyAttackPower", "low", 0, 1, note="Reduz o ataque inimigo ao acertar com Retaliação."),
         g("increasedMaximumHP", "high", 0, 10, ("vigorPlus3",)),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "normal", 0, 10, ("partialHPRestorationUponPostDamageAttacksPlus1",)),
         ban("improvedRotResistance", "anti-sinergia: você quer acumular status"),
       ],
       "maldicoesAceitas": ["takingDamageCausesRotBuildup", "takingDamageCausesPoisonBuildup", "rotBuildupWhenBelowMaxHP", "poisonBuildupWhenBelowMaxHP"]},
      {"id": "raider-fist-stance", "name": "Fist / Stance-break", "modos": ["normal", "deep"], "tipo": "variação comunidade",
       "tagline": "Punhos (Star Fist) pela mobilidade e quebra de postura com pesados",
       "description": "Recomendação da Steam: 'stance-breaking matters more than damage'. Dormant Power de punhos, cura ao revidar, recuperação de stamina e negação em cheio de HP/carregando ataque.",
       "relicsChave": [], "fontes": ["steam_raider_don"], "cursePenalty": "mild",
       "goals": [
         g("dormantPowerHelpsDiscoverFists", "high", 1, 1, note="'the only essential relic' segundo um comentário"),
         g("improvedStanceBreaking", "high", 0, 10, ("improvedStanceBreakingWhenWieldingTwoArmaments", "improvedStanceBreakingWhenTwoHanding")),
         g("improvedFistAttackPower", "normal", 0, 10, ("improvedAttackPowerWith3PlusFistsEquipped",)),
         g("improvedChargeAttacks", "normal", 0, 10),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "high", 0, 10, ("partialHPRestorationUponPostDamageAttacksPlus1", "partialHpRestorationUponPostDamageAttacks")),
         g("staminaRecoveryUponLandingAttacks", "normal", 0, 10),
         g("improvedDamageNegationAtFullHP", "normal", 0, 1, ("dmgNegationUpWhileChargingAttacks", "successiveAttacksNegateDamage")),
         g("increasedMaximumHP", "high", 0, 10, ("vigorPlus3",)),
       ]},
    ],
  },
  "wylder": {
    "nightfarerId": 0, "nomePt": "Selvagem", "nomeEn": "Wylder",
    "papel": "Melee equilibrado: abre espaço com o gancho (Claw Shot), aggro, ult revive 2 barras e cancela o frost ult do Everdark Caligo.",
    "alvos": {"hpProfundeza5": "~1120 no nível 15; 1355 usado numa sequência de 70 vitórias (Cider)"},
    "pesosStatus": {
      "_escala": "0–10",
      "wylderCharacterSkillInflictsBloodLoss": 10, "wylderAdditionalCharacterSkillUse": 9,
      "defeatingEnemiesFillsMoreOfTheArtGaugePlus1": 9, "defeatingEnemiesFillsMoreOfTheArtGauge": 8,
      "partialHPRestorationUponPostDamageAttacksPlus2": 8, "partialHPRestorationUponPostDamageAttacksPlus1": 7,
      "successiveAttacksNegateDamage": 9, "improvedDamageNegationAtFullHP": 7, "takingDamageBoostsDamageNegation": 6, "dmgNegationUpWhileChargingAttacks": 5,
      "improvedMeleeAttackPower": 7, "improvedSkillAttackPower": 7, "physicalAttackUpPlus4": 6, "physicalAttackUpPlus3": 5, "improvedJumpAttacks": 5,
      "occasionallyNullifyAttacksWhenDamageNegationsIsLowered": 7, "wylderArtActivationSpreadsFireInArea": 6,
      "characterSkillCooldownReduction": 5, "attackPowerUpAfterDefeatingANightInvader": 7,
      "changesCompatibleArmamentsSkillToHoarfrostStompAtStartOfExpedition": 5, "wylderStandardAttacksEnhancedWithFieryFollowUpsWhenUsingCharacterSkill": 4,
      "increasedMaximumHP": 6, "vigorPlus3": 5,
    },
    "observacoesPesos": [
      "'Successive Attacks Negate Damage' é fácil de ativar com 2 ganchos (Cider) e no jogo dá −38% de dano recebido por 30s.",
      "Na Steam: 'bleed on grapple for wylder' + 'Defeating enemies fills art gauge' são os primeiros a encaixar.",
      "Um jogador mantém 'Continuous HP Loss' no Wylder por falta de alternativa (Steam, keep/sell); a maioria trata como maldição a evitar.",
    ],
    "builds": [
      {"id": "wylder-claw-bleed", "name": "Claw Bleed (núcleo Cider, Profundeza)", "modos": ["deep"], "tipo": "meta",
       "tagline": "Gancho que sangra, Arte Suprema sempre carregada, cura ao revidar",
       "description": "Core-6 de Profundeza do Cider: Character Skill inflicts Blood Loss, Defeating Enemies Fills Art Gauge (0/+1), Partial HP Restoration +1/+2. Nos normais, +1 uso de skill, The Will of Balance e Art spreads fire.",
       "relicsChave": ["The Will of Balance (Everdark Balancers, vermelha)", "The Wylder's Earring"], "fontes": ["cider", "steam_best_don", "steam_wylder_don"], "cursePenalty": "mild",
       "goals": [
         g("wylderCharacterSkillInflictsBloodLoss", "high", 1, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "high", 0, 1, ("defeatingEnemiesFillsMoreOfTheArtGauge",)),
         g("defeatingEnemiesFillsMoreOfTheArtGauge", "high", 0, 1),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "high", 0, 10, ("partialHPRestorationUponPostDamageAttacksPlus1", "partialHpRestorationUponPostDamageAttacks")),
         g("wylderAdditionalCharacterSkillUse", "high", 0, 1),
         g("successiveAttacksNegateDamage", "high", 0, 1, ("improvedDamageNegationAtFullHP",)),
         g("occasionallyNullifyAttacksWhenDamageNegationsIsLowered", "normal", 0, 1),
         g("wylderArtActivationSpreadsFireInArea", "normal", 0, 1),
         g("improvedMeleeAttackPower", "normal", 0, 10, ("improvedSkillAttackPower", "physicalAttackUpPlus4")),
         g("attackPowerUpAfterDefeatingANightInvader", "normal", 0, 10),
         ban("ultimateArtChargingImpaired", "Wylder depende da ult"), ban("nearDeathReducesArtGauge"),
       ]},
      {"id": "wylder-balance-normal", "name": "Will of Balance (expedição normal)", "modos": ["normal"], "tipo": "meta",
       "tagline": "+1 skill, relíquia vermelha dos Balancers, fogo na Arte",
       "description": "Os 3 slots normais do Cider para Wylder. Na Steam, a vermelha (anulação ocasional) é considerada bem mais forte que a azul (FP contínuo).",
       "relicsChave": ["The Will of Balance (Everdark Balancers, vermelha)", "The Wylder's Earring"], "fontes": ["cider", "steam_rate_loadouts"], "cursePenalty": "none",
       "goals": [
         g("wylderAdditionalCharacterSkillUse", "high", 1, 1),
         g("occasionallyNullifyAttacksWhenDamageNegationsIsLowered", "high", 0, 1),
         g("improvedMeleeAttackPower", "high", 0, 10),
         g("improvedSkillAttackPower", "high", 0, 10),
         g("wylderArtActivationSpreadsFireInArea", "normal", 0, 1),
         g("successiveAttacksNegateDamage", "normal", 0, 1, ("improvedDamageNegationAtFullHP",)),
         g("characterSkillCooldownReduction", "low", 0, 10),
       ]},
      {"id": "wylder-hoarfrost-greatsword", "name": "Hoarfrost Stomp + Greatsword", "modos": ["normal", "deep"], "tipo": "variação comunidade",
       "tagline": "Congela, derrete com fogo, congela de novo",
       "description": "Da Steam: Hoarfrost Stomp como skill inicial + o follow-up de fogo da greatsword (Slate Whetstone). Ciclo frio→fogo→frio. Ult carregando por kills deixa os landmarks triviais.",
       "relicsChave": ["Slate Whetstone"], "fontes": ["steam_wylder_don"], "cursePenalty": "mild",
       "goals": [
         g("changesCompatibleArmamentsSkillToHoarfrostStompAtStartOfExpedition", "high", 1, 1),
         g("wylderStandardAttacksEnhancedWithFieryFollowUpsWhenUsingCharacterSkill", "high", 0, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "high", 0, 1, ("defeatingEnemiesFillsMoreOfTheArtGauge",)),
         g("characterSkillCooldownReductionPlus2", "normal", 0, 10, ("characterSkillCooldownReduction",)),
         g("wylderAdditionalCharacterSkillUse", "normal", 0, 1),
         g("improvedDamageNegationAtFullHP", "normal", 0, 1, ("successiveAttacksNegateDamage",)),
         g("improvedGreatswordAttackPower", "low", 0, 10),
       ]},
    ],
  },
  "ironeye": {
    "nightfarerId": 2, "nomePt": "Olho de Ferro", "nomeEn": "Ironeye",
    "papel": "Arco/ranged, marca (skill) e revive à distância (ult revive 2 barras). Peça de time de dano forte; cancela o frost ult do Caligo.",
    "alvos": {"observacao": "Contra Everdark Libra, flechas de longe deram só ~70–100 de dano pela queda de projétil (Cider)."},
    "pesosStatus": {
      "_escala": "0–10",
      "ironeyeAdditionalCharacterSkillUse": 10, "ironeyeCharacterSkillInflictsHeavyPoisonDamageOnPoisonedEnemies": 10,
      "ironeyeArtChargeActivationAddsPoisonEffect": 8, "characterSkillCooldownReduction": 7,
      "defeatingEnemiesFillsMoreOfTheArtGaugePlus1": 8, "defeatingEnemiesFillsMoreOfTheArtGauge": 7,
      "attackPowerUpWhenFacingPoisonAfflictedEnemyPlus2": 8, "attackPowerUpWhenFacingPoisonAfflictedEnemyPlus1": 7, "attackPowerUpWhenFacingPoisonAfflictedEnemy": 6,
      "startingArmamentInflictsPoison": 6, "attackPowerUpAfterDefeatingANightInvader": 8, "attackPowerPermanentlyIncreasedForEachEvergaolPrisonerDefeated": 5,
      "improvedRangedWeaponAttacks": 6, "improvedBowAttackPower": 5, "physicalAttackUpPlus4": 6, "improvedSkillAttackPower": 6,
      "improvedDamageNegationAtFullHP": 7, "successiveAttacksNegateDamage": 5, "lessLikelyToBeTargeted": 5,
      "hpRestorationUponThrustingCounterattack": 5, "ironeyeBoostsThrustingCounterattacksAfterArt": 4,
      "increasedMaximumHP": 5, "improvedItemDiscovery": 3,
    },
    "observacoesPesos": [
      "'Ironeye is really all about the mark': +1 uso da skill (+ recarga) primeiro, o resto é secundário (Steam).",
      "'Character Skill Inflicts Heavy Poison Damage on Poisoned Enemies' é chamado de obrigatório por jogadores de D4–5 e transforma a marca em fonte de veneno (Steam, togame).",
      "Attack Up vs envenenado: +10% / +16% / +20% no jogo; tiers diferentes somam entre si.",
    ],
    "builds": [
      {"id": "ironeye-poison-mark", "name": "Poison Mark (Profundeza)", "modos": ["deep"], "tipo": "meta",
       "tagline": "Marca envenena e explode; Arte também envenena",
       "description": "Core-6 do Cider para Profundeza: Heavy Poison on Poisoned Enemies, Defeating Enemies Fills Art Gauge (e/ou +1), Art Charge Activation Adds Poison (300 de veneno). Nos normais, +1 uso de skill. Complementos da Steam: attack up vs envenenado +1/+2, Night Invader, Evergaol.",
       "relicsChave": ["Cracked Sealing Wax", "Night of the Wise"], "fontes": ["cider", "steam_ironeye_opt", "steam_ironeye_advice", "togame_ironeye", "steam_best_don"], "cursePenalty": "mild",
       "goals": [
         g("ironeyeCharacterSkillInflictsHeavyPoisonDamageOnPoisonedEnemies", "high", 1, 1),
         g("ironeyeAdditionalCharacterSkillUse", "high", 1, 1),
         g("ironeyeArtChargeActivationAddsPoisonEffect", "high", 0, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "high", 0, 1, ("defeatingEnemiesFillsMoreOfTheArtGauge",)),
         g("defeatingEnemiesFillsMoreOfTheArtGauge", "normal", 0, 1),
         g("characterSkillCooldownReduction", "normal", 0, 10, ("characterSkillCooldownReductionPlus3", "characterSkillCooldownReductionPlus2")),
         g("attackPowerUpWhenFacingPoisonAfflictedEnemyPlus2", "normal", 0, 10, ("attackPowerUpWhenFacingPoisonAfflictedEnemyPlus1", "attackPowerUpWhenFacingPoisonAfflictedEnemy")),
         g("attackPowerUpAfterDefeatingANightInvader", "normal", 0, 10),
         g("improvedDamageNegationAtFullHP", "normal", 0, 1, ("successiveAttacksNegateDamage",)),
         ban("improvedPoisonResistance", "irrelevante; ocupa linha"),
       ]},
      {"id": "ironeye-mark-normal", "name": "Mark uptime (expedição normal)", "modos": ["normal"], "tipo": "meta",
       "tagline": "+1 skill, recarga, Evergaol e veneno no arco inicial",
       "description": "Normais: +1 uso de skill (i-frame longo, aplicar marca, reviver), recarga da skill, Evergaol (+5% por prisioneiro; vale mais no modo normal) e arma inicial com veneno (Night of the Wise).",
       "relicsChave": ["Cracked Sealing Wax", "Night of the Wise", "Edge of Order"], "fontes": ["cider", "steam_ironeye_opt", "steam_ironeye_op"], "cursePenalty": "none",
       "goals": [
         g("ironeyeAdditionalCharacterSkillUse", "high", 1, 1),
         g("characterSkillCooldownReduction", "high", 0, 10, ("characterSkillCooldownReductionPlus3",)),
         g("attackPowerPermanentlyIncreasedForEachEvergaolPrisonerDefeated", "high", 0, 10),
         g("startingArmamentInflictsPoison", "normal", 0, 1),
         g("poisonAndRotInVicinityIncreasesAttackPower", "normal", 0, 1),
         g("improvedRangedWeaponAttacks", "normal", 0, 10, ("improvedBowAttackPower",)),
         g("hpRestorationUponThrustingCounterattack", "low", 0, 10, ("hpRestorationUponThrustingCounterattackPlus1",)),
       ]},
      {"id": "ironeye-edge-of-order-holy", "name": "Edge of Order / Arco sagrado", "modos": ["normal"], "tipo": "variação",
       "tagline": "Arco inicial sagrado + contra-ataque perfurante após a Arte",
       "description": "Game8 chama Edge of Order de melhor relíquia do Ironeye (arma inicial sagrada, ataque de arco, bônus no contra-ataque perfurante após a Arte). Bom contra Nightlords fracos a sagrado; mais antigo, pré-Profundeza.",
       "relicsChave": ["Edge of Order"], "fontes": ["game8_ironeye", "steam_ironeye_op"], "cursePenalty": "none",
       "goals": [
         g("startingArmamentDealsHolyDamage", "high", 1, 1),
         g("ironeyeBoostsThrustingCounterattacksAfterArt", "high", 0, 1),
         g("improvedBowAttackPower", "high", 0, 10, ("improvedRangedWeaponAttacks",)),
         g("ironeyeAdditionalCharacterSkillUse", "high", 0, 1),
         g("hpRestorationUponThrustingCounterattack", "normal", 0, 10, ("hpRestorationUponThrustingCounterattackPlus1",)),
         g("attackPowerPermanentlyIncreasedForEachEvergaolPrisonerDefeated", "normal", 0, 10),
       ]},
      {"id": "ironeye-melee-balancers", "name": "Melee Katana + Balancers (DLC)", "modos": ["normal", "deep"], "tipo": "variação DLC",
       "tagline": "Dormant Power de katana, duas Balancers, Physical +4",
       "description": "Alternativa citada na Steam e no togame: Ironeye corpo a corpo com katana (status), as duas relíquias dos Balancers e Physical Attack +3/+4. Mantém +1 skill para a marca.",
       "relicsChave": ["The Will of Balance (Everdark Balancers, vermelha)", "The Will of the Balancers (Balancers, azul)"],
       "fontes": ["steam_ironeye_opt", "togame_ironeye"], "cursePenalty": "mild",
       "goals": [
         g("dormantPowerHelpsDiscoverKatana", "high", 1, 1),
         g("improvedMeleeAttackPower", "high", 1, 10),
         g("improvedSkillAttackPower", "normal", 0, 10),
         g("physicalAttackUpPlus4", "high", 0, 10, ("physicalAttackUpPlus3",)),
         g("ironeyeAdditionalCharacterSkillUse", "high", 0, 1),
         g("attackPowerUpAfterDefeatingANightInvader", "normal", 0, 10),
         g("occasionallyNullifyAttacksWhenDamageNegationsIsLowered", "normal", 0, 1),
         g("improvedKatanaAttackPower", "low", 0, 10, ("improvedAttackPowerWith3PlusKatanaEquipped",)),
       ]},
    ],
  },
}

CURSES = {
  "_fonte": "Cider (valores) + HogChamp/Steam (consenso). 'ok_varias' = pode repetir; 'ok_uma' = no máximo uma; 'evitar'.",
  "ok_varias": {"reducedDamageNegationForFlaskUsages": "−45% de negação ao beber frasco", "reducedStrengthAndIntelligence": "−3 / −3", "reducedFaithAndStrength": "−3 / −3",
                "reducedIntelligenceAndDexterity": "−3 / −3", "reducedDexterityAndFaith": "−3 / −3", "takingDamageCausesPoisonBuildup": "40–50 por hit", "takingDamageCausesRotBuildup": "40–50 por hit"},
  "ok_uma": {"reducedFlaskHPRestoration": "frasco cura 51% em vez de 60%", "lowerAttackWhenBelowMaxHP": "−8,5% abaixo de 85% HP", "allResistancesDown": "−80 (Cider aceita uma; HogChamp marca como run-killing)"},
  "evitar": {"reducedVigorAndArcane": "−60 HP", "ultimateArtChargingImpaired": "−15% carga", "poisonBuildupWhenBelowMaxHP": "abaixo de 85% HP", "rotBuildupWhenBelowMaxHP": "abaixo de 85% HP",
             "reducedRuneAcquisition": "−10% runas", "continuousHPLoss": "−2 HP/s", "nearDeathReducesMaxHP": "−25% por 60s", "moreDamageTakenAfterEvasion": "−45% negação após esquiva",
             "repeatedEvasionsLowerDamageNegation": "−35% por 15s"},
  "excecoesPorBuild": {"raider-dregs-rot": ["takingDamageCausesRotBuildup", "takingDamageCausesPoisonBuildup", "rotBuildupWhenBelowMaxHP", "poisonBuildupWhenBelowMaxHP"]},
}


def numeric(values):
    """Extrai números simples dos textos do Describer para pontuar por magnitude."""
    out = {}
    for v in values:
        t = v.replace("−", "-").replace(",", ".")
        m = re.match(r"([+-]?\d+(?:\.\d+)?)% de dano (\(todos os tipos\)|físico|mágico|de fogo|de raio|sagrado)$", t)
        if m:
            out["danoPct"] = max(out.get("danoPct", 0), float(m.group(1)))
        m = re.match(r"([+-]?\d+(?:\.\d+)?)% de dano (físico|elemental) recebido", t)
        if m:
            out["danoRecebidoPct_" + m.group(2)] = float(m.group(1))
        m = re.match(r"([+-]?\d+(?:\.\d+)?)% HP máximo", t)
        if m:
            out["hpMaxPct"] = float(m.group(1))
        m = re.match(r"Vigor ([+-]\d+)", t)
        if m:
            out["vigor"] = int(m.group(1))
    return out


def main(reg_path, out_path):
    P = regulation.load(reg_path, ROOT / "data/paramdefs", ["AttachEffectParam", "SpEffectParam"], 10340000)
    D = Describer(P["AttachEffectParam"], P["SpEffectParam"])
    used = set()
    for c in CHARS.values():
        used |= {k for k in c["pesosStatus"] if not k.startswith("_")}
        for b in c["builds"]:
            for gl in b["goals"]:
                used.add(gl["slug"]); used |= set(gl["alternatives"])
            used |= set(b.get("maldicoesAceitas", []))
    for grp in ("ok_varias", "ok_uma", "evitar"):
        used |= set(CURSES[grp])
    missing = sorted(s for s in used if s not in SLUGS)
    if missing:
        raise SystemExit(f"slugs inválidos: {missing}")
    vals = {}
    for s in sorted(used):
        e = SLUGS[s]
        variants = []
        for eid in IDS_BY_KEY.get(e["key"], []):
            d = D.describe(eid)
            v = {"effectId": eid, "valores": d["values"] or ["efeito especial (sem número simples)"], "condicional": d["conditional"]}
            v.update(numeric(d["values"]))
            if v not in variants and not any(x["valores"] == v["valores"] for x in variants):
                variants.append(v)
        vals[s] = {"nome": e["name"], "key": e["key"], "empilhaConsigo": bool(e.get("stacks")),
                   "grupo": e.get("group"), "nivel": e.get("level"), "variantes": variants}
    for c in CHARS.values():
        for b in c["builds"]:
            b["nightfarers"] = [c["nightfarerId"]]
            b["signature"] = False
    doc = {
        "schemaVersion": 1,
        "geradoEm": "2026-11-24",
        "jogo": {"app": "1.03.2", "regulation": "1.03.4", "dlc": "The Forsaken Hollows"},
        "escopo": ["wylder", "raider", "ironeye"],
        "comoUsar": {
            "builds": "Cada build usa o mesmo formato dos presets do meta.json (id, name, description, nightfarers, cursePenalty, goals): goals[{slug,min,max,priority,alternatives}]. max=0 = efeito/maldição proibido. 'modos' diz em qual modo o build faz sentido.",
            "pesosStatus": "Peso 0–10 por efeito para pontuar QUALQUER combinação (fora dos builds). Sugestão: score = soma(peso × fatorMagnitude) − custo de maldições.",
            "fatorMagnitude": "Use efeitos[slug].variantes[].danoPct/hpMaxPct/danoRecebidoPct do ID exato da relíquia. Ex.: Physical Attack Up +4 (12%) deve valer 3× o básico (4%).",
            "prioridade": {"high": 2.0, "normal": 1.0, "low": 0.5},
            "relicsUnicas": "relicsChave lista nomes; o mapa nome→itemId está em relicsUnicas.",
        },
        "personagens": CHARS,
        "maldicoes": CURSES,
        "relicsUnicas": UNIQUE_RELICS,
        "efeitos": vals,
        "fontes": SOURCES,
        "lacunas": [
            "Reddit não foi acessível pelas ferramentas de busca usadas; os relatos de comunidade vêm da Steam, guias e wikis.",
            "Build Raider + Night of Dregs tem pouca documentação escrita; está montado a partir dos efeitos da relíquia e da sinergia descrita no dataset HogChamp.",
            "'Taking Damage Boosts Damage Negation' é prioridade do Cider, mas o HogChamp não o encontrou em relíquias reais.",
            "Valores 'especial' (gatilhos, efeitos de personagem) não têm número simples no SpEffectParam.",
        ],
    }
    json.dump(doc, open(out_path, "w"), ensure_ascii=False, indent=1)
    nb = sum(len(c["builds"]) for c in CHARS.values())
    print(f"ok: {nb} builds, {len(vals)} efeitos com valores, {len(SOURCES)} fontes")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
