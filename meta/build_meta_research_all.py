"""Gera meta_outros_personagens.json: Guardian, Duchess, Revenant, Recluse, Executor, Scholar, Undertaker.

Mesmo formato de meta_wylder_raider_ironeye.json. Reaproveita validação (g/ban) e valores do regulation
de build_meta_research.py. Pesquisa feita em 2026-11-24.
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_meta_research as base
from build_meta_research import g, ban, numeric, SLUGS, IDS_BY_KEY, CURSES
from effect_values import Describer
import regulation

SOURCES = {
    "cider": base.SOURCES["cider"],
    "hogchamp": base.SOURCES["hogchamp"],
    "regulation": base.SOURCES["regulation"],
    "steam_guardian_d5": base.SOURCES["steam_guardian_d5"],
    "fextra_builds": {"title": "Fextralife – Builds (Deep of Night Guardian build, Recluse, Duchess)", "url": "https://eldenringnightreign.wiki.fextralife.com/Builds", "type": "wiki", "weight": "médio"},
    "steam_duchess_don": {"title": "Steam – How do I build my Duchess efficiently for deep of night?", "url": "https://steamcommunity.com/app/2622380/discussions/0/685243980153147988/", "type": "discussão", "weight": "médio"},
    "steam_godroll": {"title": "Steam – Relic God Roll Best builds (Base Game & Deep of Night) Screenshot Thread", "url": "https://steamcommunity.com/app/2622380/discussions/0/603041689184276820/", "type": "discussão", "weight": "médio"},
    "steam_executor_guide": {"title": "Steam Guide – Executor's Best Relic Effects for Deep of Night (removido da Steam; conteúdo pode estar desatualizado)", "url": "https://steamcommunity.com/sharedfiles/filedetails/?id=3616955828", "type": "guia", "weight": "médio (removido)"},
    "steam_executor_don": {"title": "Steam – Executor in deep of night", "url": "https://steamcommunity.com/app/2622380/discussions/0/804592995637891662/", "type": "discussão", "weight": "baixo"},
    "steam_executors_don2": {"title": "Steam – Executors in Deep of night (inclui dicas de Recluse)", "url": "https://steamcommunity.com/app/2622380/discussions/0/603042706209702714/", "type": "discussão", "weight": "baixo"},
    "pcgamer_executor": {"title": "PC Gamer – 'oops, all status effects' Executor loadout", "url": "https://tech.yahoo.com/gaming/articles/tried-oops-status-effects-executor-112834055.html", "type": "artigo", "weight": "baixo (modo normal)"},
    "fextra_executor": {"title": "Fextralife – Executor", "url": "https://eldenringnightreign.wiki.fextralife.com/Executor", "type": "wiki", "weight": "médio"},
    "steam_recluse_guide": {"title": "Steam Guide – The Huge Recluse Guide", "url": "https://steamcommunity.com/sharedfiles/filedetails/?id=3530117501", "type": "guia", "weight": "alto"},
    "mtmmo_recluse": {"title": "MTMMO – Best Deep of Night Build (Recluse tanky)", "url": "https://www.mtmmo.com/news/2154--best-deep-of-night-build-in-elden-ring-nightreign", "type": "artigo", "weight": "baixo"},
    "steam_revenant": {"title": "Steam – what are meta/good relics for Revenant?", "url": "https://steamcommunity.com/app/2622380/discussions/0/686367559407350638/", "type": "discussão", "weight": "médio"},
    "fextra_undertaker": {"title": "Fextralife – Elden Ring Nightreign Undertaker Guide", "url": "https://fextralife.com/elden-ring-nightreign-undertaker-guide/", "type": "guia", "weight": "alto"},
    "aoeah_undertaker": {"title": "AOEAH – Undertaker Abilities, Skills, Stats, Weapon & Builds", "url": "https://www.aoeah.com/news/4233--elden-ring-nightreign-undertaker-abilities-skills-stats-weapon--builds-forsaken-hollows", "type": "artigo", "weight": "baixo"},
    "deltia_undertaker": {"title": "Deltia's Gaming – Best Undertaker Build for Deep of Night (só trecho)", "url": "https://deltiasgaming.com/elden-ring-nightreign-best-undertaker-build-for-deep-of-night/", "type": "guia", "weight": "médio"},
    "vulkk_scholar": {"title": "VULKK – Scholar Build Guide and Tips", "url": "https://vulkk.com/2026/02/02/elden-ring-nightreign-scholar-build-guide-and-tips/", "type": "guia", "weight": "médio"},
    "game8_scholar": {"title": "Game8 – Scholar Best Builds, Weapons, and Relics", "url": "https://game8.co/games/Elden-Ring-Nightreign/archives/569158", "type": "guia", "weight": "médio"},
    "aoeah_scholar": {"title": "AOEAH – Scholar Stats, Abilities, Relic, Weapon & Build Guide", "url": "https://www.aoeah.com/news/4239--elden-ring-nightreign-scholar-stats-abilities-relic-weapon--build-guide", "type": "artigo", "weight": "baixo"},
}

UNIQUE_RELICS = {
    "The Will of Balance (Everdark Balancers, vermelha)": 2071, "The Will of the Balancers (Balancers, azul)": 2070,
    "Night of the Miasma": 2060, "Dark Night of the Miasma": 2061, "Night of the Baron": 2010, "Dark Night of the Baron": 2011,
    "Night of the Beast": 2000, "Dark Night of the Beast": 2001, "Night of the Wise": 2020, "Dark Night of the Fathom": 2031,
    "Night of the Champion": 2050, "Dark Night of the Champion": 2051, "Witch's Brooch": 12002, "Crown Medal": 14001,
    "Blessed Flowers": 18000, "Golden Sprout": 18002, "Old Pocketwatch": 10000, "Glass Necklace": 19051,
    "Bone-Like Stone": 17002, "Vestige of Night": 17001, "Cleansing Tear": 19000, "Small Makeup Brush": 16001,
}

ART = ("defeatingEnemiesFillsMoreOfTheArtGauge",)
HEAL = ("partialHPRestorationUponPostDamageAttacksPlus1", "partialHpRestorationUponPostDamageAttacks")

CHARS = {
  "guardian": {
    "nightfarerId": 1, "nomePt": "Guardião", "nomeEn": "Guardian",
    "papel": "Tanque de escudo: segura aggro, Whirlwind agrupa inimigos, ult revive e protege o time.",
    "alvos": {"observacao": "Cider: HP alto o bastante para aceitar as relíquias próprias que reduzem Vigor."},
    "pesosStatus": {"_escala": "0–10",
      "artGaugeChargedFromSuccessfulGuardingPlus2": 10, "artGaugeChargedFromSuccessfulGuardingPlus1": 9, "artGaugeChargedFromSuccessfulGuarding": 9,
      "partialHPRestorationUponPostDamageAttacksPlus2": 9, "partialHPRestorationUponPostDamageAttacksPlus1": 8,
      "guardianSuccessfulGuardsSendOutShockwaves": 8, "guardianSlowlyRestoresNearbyAlliesHP": 7, "guardianIncreasedDurationForCharacterSkill": 8,
      "drawEnemyAttentionWhileGuarding": 7, "improvedAffinityDamageNegationPlus2": 7, "staminaRecoveryUponLandingAttacks": 7,
      "improvedGuardCountersPlus2": 7, "improvedGuardCountersPlus1": 6, "improvedGuardCounters": 5, "guardCounterIsGivenABoostBasedOnCurrentHP": 6,
      "guardianCharacterSkillBoostsDamageNegationOfNearbyAllies": 6, "attackPowerUpAfterDefeatingANightInvader": 6,
      "attackPowerPermanentlyIncreasedForEachEvergaolPrisonerDefeated": 5, "physicalAttackUpPlus4": 5, "increasedMaximumHP": 5,
      "guardianImprovedStrengthAndDexterityReducedVigor": 5, "defeatingEnemiesFillsMoreOfTheArtGauge": 5},
    "observacoesPesos": [
      "Cider chama o Guardian de 'relic-heavy'; Art gauge por bloqueio é 'pretty much Mandatory', mas só funciona se você segurar o aggro.",
      "Steam (D5): Physical Attack Up em relíquia normal (máx. +2) é fraco; procure +4 só nas profundas. Shockwave on Guard não aparece em relíquia profunda; Affinity Negation +2 é só profunda.",
      "Guard counters no jogo: +17–18% / +25% / +29% (base / +1 / +2)."],
    "maldicoesAceitasPersonagem": ["guardianImprovedMindAndFaithReducedVigor", "guardianImprovedStrengthAndDexterityReducedVigor"],
    "builds": [
      {"id": "guardian-aegis-core", "name": "Aegis (núcleo Cider)", "modos": ["normal", "deep"], "tipo": "meta",
       "tagline": "Ult carregada no bloqueio, ondas de choque e cura aliada",
       "description": "Normais: Successful guards send out shockwaves, Slowly restores allies' HP while Art active, Increased skill duration. Profundos: Art gauge por bloqueio (obrigatório se você tanka), Partial HP Restoration +1/+2, Stamina Recovery upon Landing Attacks.",
       "relicsChave": ["Witch's Brooch", "Dark Night of the Fathom"], "fontes": ["cider", "hogchamp"], "cursePenalty": "mild",
       "goals": [
         g("artGaugeChargedFromSuccessfulGuardingPlus2", "high", 1, 10, ("artGaugeChargedFromSuccessfulGuardingPlus1", "artGaugeChargedFromSuccessfulGuarding")),
         g("guardianSuccessfulGuardsSendOutShockwaves", "high", 0, 1),
         g("guardianSlowlyRestoresNearbyAlliesHP", "high", 0, 1),
         g("guardianIncreasedDurationForCharacterSkill", "high", 0, 1),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "high", 0, 10, HEAL),
         g("staminaRecoveryUponLandingAttacks", "normal", 0, 10),
         g("drawEnemyAttentionWhileGuarding", "low", 0, 1, note="dispensável jogando solo"),
         ban("ultimateArtChargingImpaired")]},
      {"id": "guardian-guard-counter", "name": "Guard Counter (Steam D5)", "modos": ["normal", "deep"], "tipo": "variação comunidade",
       "tagline": "Contra-ataque de guarda escalando com HP e negação elemental",
       "description": "Dicas de um jogador de Profundeza 5: Partial HP +1 e +2 empilhados, Stamina Recovery +0/+1, shockwave e aggro no bloqueio, Affinity Damage Negation +2 (profunda). Dano: Night Invader e Evergaol (só normais), Guard Counter por HP e Improved Guard Counters (até +2 nas profundas), Physical Attack +4 só nas profundas.",
       "relicsChave": [], "fontes": ["steam_guardian_d5", "hogchamp"], "cursePenalty": "mild",
       "goals": [
         g("improvedGuardCountersPlus2", "high", 0, 10, ("improvedGuardCountersPlus1", "improvedGuardCounters")),
         g("guardCounterIsGivenABoostBasedOnCurrentHP", "high", 0, 1),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "high", 0, 10, HEAL),
         g("staminaRecoveryUponLandingAttacks", "normal", 0, 10),
         g("guardianSuccessfulGuardsSendOutShockwaves", "normal", 0, 1),
         g("improvedAffinityDamageNegationPlus2", "normal", 0, 10, ("improvedAffinityDamageNegationPlus1",)),
         g("attackPowerUpAfterDefeatingANightInvader", "normal", 0, 10),
         g("attackPowerPermanentlyIncreasedForEachEvergaolPrisonerDefeated", "normal", 0, 10),
         g("physicalAttackUpPlus4", "low", 0, 10),
         g("artGaugeChargedFromSuccessfulGuarding", "normal", 0, 10, ("artGaugeChargedFromSuccessfulGuardingPlus1",))]},
      {"id": "guardian-whirlwind-support", "name": "Whirlwind de suporte (Fextralife DoN)", "modos": ["deep"], "tipo": "variação",
       "tagline": "Whirlwind longo para agrupar, negação para o time",
       "description": "Build de Profundeza da Fextralife: duração da skill, aggro no bloqueio, skill aumenta negação de aliados próximos e Força/Destreza com Vigor reduzido. Cálices: Witch's Brooch, Dark Night of the Fathom.",
       "relicsChave": ["Witch's Brooch", "Dark Night of the Fathom"], "fontes": ["fextra_builds"], "cursePenalty": "mild",
       "goals": [
         g("guardianIncreasedDurationForCharacterSkill", "high", 1, 1),
         g("drawEnemyAttentionWhileGuarding", "high", 0, 1),
         g("guardianCharacterSkillBoostsDamageNegationOfNearbyAllies", "high", 0, 1),
         g("guardianImprovedStrengthAndDexterityReducedVigor", "normal", 0, 1),
         g("artGaugeChargedFromSuccessfulGuarding", "normal", 0, 10, ("artGaugeChargedFromSuccessfulGuardingPlus1", "artGaugeChargedFromSuccessfulGuardingPlus2")),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "normal", 0, 10, HEAL)]},
    ]},
  "duchess": {
    "nightfarerId": 3, "nomePt": "Duquesa", "nomeEn": "Duchess",
    "papel": "Adaga/skill burst com Restage; ult deixa o time invisível (cheese de luta e revive).",
    "alvos": {"observacao": "Cider não dá meta de HP para a Duchess."},
    "pesosStatus": {"_escala": "0–10",
      "duchessUseCharacterSkillForBriefInvulnerability": 10, "defeatingEnemiesFillsMoreOfTheArtGaugePlus1": 9, "defeatingEnemiesFillsMoreOfTheArtGauge": 8,
      "duchessImprovedCharacterSkillAttackPower": 7, "characterSkillCooldownReductionPlus3": 8, "characterSkillCooldownReduction": 6,
      "changesCompatibleArmamentsSkillToHoarfrostStompAtStartOfExpedition": 7, "changesCompatibleArmamentsSkillToBloodBladeAtStartOfExpedition": 6,
      "changesCompatibleArmamentsSkillToChillingMistAtStartOfExpedition": 7, "nearbyFrostbiteConcealsSelf": 6,
      "maxFpPermanentlyIncreasedAfterReleasingSorcerersRiseMechanism": 6, "improvedSkillAttackPower": 7, "improvedMeleeAttackPower": 5,
      "improvedAffinityAttackPowerPlus2": 6, "attackPowerUpAfterDefeatingANightInvader": 7, "duchessDaggerChainAttackReprises": 6,
      "improvedAttackPowerWith3PlusDaggersEquipped": 6, "improvedDaggerAttackPower": 5, "physicalAttackUpPlus4": 6,
      "attackPowerUpWhenFacingFrostbiteAfflictedEnemyPlus2": 5, "staminaRecoveryUponLandingAttacks": 4},
    "observacoesPesos": ["Steam: 'You need The Night of the Miasma relic' (frost no punhal inicial + ocultação ao aplicar frost).",
      "Alternativa fácil citada: duas Balancers + Character Skill Attack Power; nas profundas Affinity Attack +2 ou Holy/Magic Attack +4.",
      "3+ adagas equipadas dá +20% de dano no jogo."],
    "builds": [
      {"id": "duchess-restage-core", "name": "Restage (núcleo Cider)", "modos": ["normal", "deep"], "tipo": "meta",
       "tagline": "Skill com invulnerabilidade, ult sempre pronta",
       "description": "Normais: Improved Character Skill Attack Power (opcional), skill da arma trocada por Hoarfrost Stomp ou Blood Blade, Max FP por Sorcerer's Rise. Profundos: invulnerabilidade breve na skill e Defeating Enemies Fills Art Gauge (0 e/ou +1).",
       "relicsChave": ["Crown Medal"], "fontes": ["cider", "hogchamp"], "cursePenalty": "mild",
       "goals": [
         g("duchessUseCharacterSkillForBriefInvulnerability", "high", 0, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "high", 0, 1, ART),
         g("defeatingEnemiesFillsMoreOfTheArtGauge", "normal", 0, 1),
         g("changesCompatibleArmamentsSkillToHoarfrostStompAtStartOfExpedition", "high", 0, 1, ("changesCompatibleArmamentsSkillToBloodBladeAtStartOfExpedition",)),
         g("duchessImprovedCharacterSkillAttackPower", "normal", 0, 1),
         g("maxFpPermanentlyIncreasedAfterReleasingSorcerersRiseMechanism", "normal", 0, 1),
         g("characterSkillCooldownReductionPlus3", "normal", 0, 10, ("characterSkillCooldownReduction",)),
         ban("moreDamageTakenAfterEvasion"), ban("repeatedEvasionsLowerDamageNegation")]},
      {"id": "duchess-miasma-skill", "name": "Miasma + Balancers (skill attack)", "modos": ["normal", "deep"], "tipo": "variação comunidade/DLC",
       "tagline": "Frost grátis no punhal, ocultação, skill attack com Balancers",
       "description": "Steam (DoN): Night of the Miasma dá frost ao punhal inicial e ocultação quando aplica frost. Opção 'fácil e forte': duas Balancers + Character Skill Attack Power; nas profundas Affinity Attack +2 (ou Holy/Magic +4). Armas comuns: Glintstone Kris, adagas sagradas.",
       "relicsChave": ["Night of the Miasma", "The Will of Balance (Everdark Balancers, vermelha)", "The Will of the Balancers (Balancers, azul)"],
       "fontes": ["steam_duchess_don"], "cursePenalty": "mild",
       "goals": [
         g("changesCompatibleArmamentsSkillToChillingMistAtStartOfExpedition", "high", 0, 1),
         g("nearbyFrostbiteConcealsSelf", "normal", 0, 1),
         g("improvedSkillAttackPower", "high", 0, 10),
         g("duchessImprovedCharacterSkillAttackPower", "high", 0, 1),
         g("improvedMeleeAttackPower", "normal", 0, 10),
         g("improvedAffinityAttackPowerPlus2", "high", 0, 10, ("holyAttackPowerUpPlus4", "magicAttackPowerUpPlus4", "improvedAffinityAttackPowerPlus1")),
         g("attackPowerUpAfterDefeatingANightInvader", "normal", 0, 10),
         g("attackPowerUpWhenFacingFrostbiteAfflictedEnemyPlus2", "low", 0, 10, ("attackPowerUpWhenFacingFrostbiteAfflictedEnemyPlus1", "attackPowerUpWhenFacingFrostbiteAfflictedEnemy"))]},
      {"id": "duchess-dagger-cdr", "name": "Dagger CDR (god roll da Steam)", "modos": ["normal", "deep"], "tipo": "variação comunidade",
       "tagline": "Invader + recarga +3, adagas e reprise da corrente",
       "description": "Thread de 'god rolls': normais com Night Invader, Cooldown +3, Dagger chain attack reprises, 3+ daggers / Physical +2 / Dagger Attack; profundas com invulnerabilidade e Physical Attack +4 ou Magic Attack.",
       "relicsChave": ["Crown Medal"], "fontes": ["steam_godroll", "fextra_builds"], "cursePenalty": "mild",
       "goals": [
         g("attackPowerUpAfterDefeatingANightInvader", "high", 0, 10),
         g("characterSkillCooldownReductionPlus3", "high", 0, 10, ("characterSkillCooldownReductionPlus2", "characterSkillCooldownReduction")),
         g("duchessDaggerChainAttackReprises", "high", 0, 1),
         g("improvedAttackPowerWith3PlusDaggersEquipped", "high", 0, 1, ("improvedDaggerAttackPower",)),
         g("duchessUseCharacterSkillForBriefInvulnerability", "high", 0, 1),
         g("physicalAttackUpPlus4", "normal", 0, 10, ("physicalAttackUpPlus3", "magicAttackPowerUpPlus4")),
         g("staminaRecoveryUponLandingAttacks", "low", 0, 10)]},
    ]},
  "revenant": {
    "nightfarerId": 5, "nomePt": "Revenã", "nomeEn": "Revenant",
    "papel": "Invocadora/caster de encantamentos; ult revive e deixa o time invulnerável; ótima para 'clutch revives'.",
    "alvos": {"hpBaseNivel15": "~760 (Cider)", "vigorNecessario": "~+9–11 Vigor para aguentar um golpe de 2000 com uma Damage Negation at Full HP (Cider)"},
    "pesosStatus": {"_escala": "0–10",
      "revenantTriggerGhostflameExplosionDuringUltimateArtActivation": 10, "defeatingEnemiesFillsMoreOfTheArtGaugePlus1": 9, "defeatingEnemiesFillsMoreOfTheArtGauge": 9,
      "revenantStrengthensFamilyAndAlliesWhenUltimateArtActivated": 8, "increasedMaximumHP": 8, "vigorPlus3": 7,
      "maxFpPermanentlyIncreasedAfterReleasingSorcerersRiseMechanism": 7, "changesCompatibleArmamentsIncantationToBeastClawAtStartOfExpedition": 6,
      "changesCompatibleArmamentsIncantationToLightningSpearAtStartOfExpedition": 6, "changesCompatibleArmamentsIncantationToOFlameAtStartOfExpedition": 6,
      "improvedIncantationsPlus2": 7, "improvedIncantations": 6, "improvedAffinityAttackPowerPlus2": 6, "improvedBestialIncantations": 5,
      "improvedDamageNegationAtFullHP": 7, "revenantIncreasedMaxFPUponAbilityActivation": 5, "attackPowerUpAfterDefeatingANightInvader": 6,
      "reducedFPConsumption": 5, "revenantPowerUpWhileFightingAlongsideFamily": 5},
    "observacoesPesos": ["Cider usa a linha de ghostflame em ~95% das partidas: atordoa grupos para ela conjurar em segurança.",
      "Dark Night of the Fathom é a forma sem RNG de pegar +100 HP / +5 Vigor (Cider).",
      "Steam: 'Strengthened family and allies' é a habilidade de relíquia mais essencial; empilhe o mesmo tipo de encantamento."],
    "builds": [
      {"id": "revenant-ghostflame-core", "name": "Ghostflame (núcleo Cider)", "modos": ["normal", "deep"], "tipo": "meta",
       "tagline": "Ult explode ghostflame, encantamento pronto desde o início",
       "description": "Normais: encantamento inicial trocado (Beast Claw, Lightning Spear ou O Flame), ghostflame na ult, Max FP por Sorcerer's Rise. Profundo: Defeating Enemies Fills Art Gauge. HP: use Dark Night of the Fathom.",
       "relicsChave": ["Dark Night of the Fathom"], "fontes": ["cider", "hogchamp"], "cursePenalty": "mild",
       "goals": [
         g("revenantTriggerGhostflameExplosionDuringUltimateArtActivation", "high", 1, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "high", 0, 1, ART),
         g("defeatingEnemiesFillsMoreOfTheArtGauge", "high", 0, 1),
         g("changesCompatibleArmamentsIncantationToBeastClawAtStartOfExpedition", "high", 0, 1,
           ("changesCompatibleArmamentsIncantationToLightningSpearAtStartOfExpedition", "changesCompatibleArmamentsIncantationToOFlameAtStartOfExpedition")),
         g("maxFpPermanentlyIncreasedAfterReleasingSorcerersRiseMechanism", "normal", 0, 1),
         g("increasedMaximumHP", "high", 0, 10, ("vigorPlus3", "vigorPlus2")),
         g("improvedDamageNegationAtFullHP", "normal", 0, 1),
         ban("ultimateArtChargingImpaired"), ban("nearDeathReducesArtGauge"), ban("reducedVigorAndArcane")]},
      {"id": "revenant-family-incant", "name": "Família + encantamento empilhado", "modos": ["normal", "deep"], "tipo": "variação comunidade",
       "tagline": "Fortalece família e aliados; um tipo de encantamento empilhado",
       "description": "Steam: o essencial é 'Strengthened family and allies'; ghostflame e o máximo de HP possível. Jogadores empilham o mesmo tipo de encantamento (ex.: Beast Claw + Improved Bestial) para o dano chegar no chefe.",
       "relicsChave": [], "fontes": ["steam_revenant"], "cursePenalty": "mild",
       "goals": [
         g("revenantStrengthensFamilyAndAlliesWhenUltimateArtActivated", "high", 1, 1),
         g("revenantTriggerGhostflameExplosionDuringUltimateArtActivation", "high", 0, 1),
         g("changesCompatibleArmamentsIncantationToBeastClawAtStartOfExpedition", "high", 0, 1),
         g("improvedBestialIncantations", "high", 0, 10, ("improvedIncantationsPlus2", "improvedIncantations")),
         g("improvedAffinityAttackPowerPlus2", "normal", 0, 10, ("improvedAffinityAttackPowerPlus1", "improvedAffinityAttackPower")),
         g("increasedMaximumHP", "high", 0, 10, ("vigorPlus3",)),
         g("reducedFPConsumption", "low", 0, 10)]},
    ]},
  "recluse": {
    "nightfarerId": 6, "nomePt": "Reclusa", "nomeEn": "Recluse",
    "papel": "Caster de feitiços (Int/Fé), glass cannon; Magic Cocktail e ult que suga resíduos.",
    "alvos": {"observacao": "Vigor da Recluse é D; a ult com +50% de HP máximo é 'obrigatória na Profundeza' (guia grande da Steam)."},
    "pesosStatus": {"_escala": "0–10",
      "recluseActivatingUltimateArtRaisesMaxHP": 10, "defeatingEnemiesFillsMoreOfTheArtGaugePlus1": 8, "defeatingEnemiesFillsMoreOfTheArtGauge": 8,
      "improvedSorceriesPlus2": 8, "improvedSorceries": 7, "improvedAffinityAttackPowerPlus2": 8, "improvedAffinityAttackPower": 6,
      "magicAttackPowerUpPlus4": 6, "improvedInvisibilitySorcery": 7, "improvedCrystalianSorcery": 6, "improvedCarianSwordSorcery": 6,
      "attackPowerUpAfterDefeatingANightInvader": 7, "recluseSufferBloodLossAndIncreaseAttackPower": 5, "increasedMaximumHP": 7,
      "improvedRoarAndBreathAttacks": 5, "improvedDragonCultIncantations": 4, "dormantPowerHelpsDiscoverSacredSeals": 4,
      "reducedFPConsumption": 5, "increasedMaximumFP": 4, "recluseImprovedIntelligenceAndFaithReducedMind": 4},
    "observacoesPesos": ["Guia da Steam: na Profundeza prefira Night Invader a Evergaol (loot melhor, evita dupla Godskin, rota mais barata).",
      "Números do guia: Affinity Attack +2 = 10%, Improved Sorceries/Incantations = 12%; no regulation: Sorceries +11% e +2 = +10%.",
      "Steam (Executors in DoN): para Recluse, Night Comet (invisibilidade), Shattering Crystal (Crystalian) e Carian Slicer; gravidade não compensa."],
    "builds": [
      {"id": "recluse-ult-hp-core", "name": "Ult com HP (núcleo Cider)", "modos": ["normal", "deep"], "tipo": "meta",
       "tagline": "+50% de HP na ult e Arte sempre carregada",
       "description": "Normal: Activating Ultimate Art raises Max HP (+50% por 30s E até levar um golpe). Profundo: Defeating Enemies Fills Art Gauge 0 ou +1 (opcional, mas ajuda no burst de feitiço e FP). Linha de sangramento +15% de ataque na ult é prioridade menor.",
       "relicsChave": [], "fontes": ["cider", "steam_recluse_guide", "hogchamp"], "cursePenalty": "mild",
       "goals": [
         g("recluseActivatingUltimateArtRaisesMaxHP", "high", 1, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "normal", 0, 1, ART),
         g("recluseSufferBloodLossAndIncreaseAttackPower", "low", 0, 1),
         g("attackPowerUpAfterDefeatingANightInvader", "high", 0, 10),
         g("improvedSorceriesPlus2", "high", 0, 10, ("improvedSorceriesPlus1", "improvedSorceries")),
         g("improvedAffinityAttackPowerPlus2", "high", 0, 10, ("improvedAffinityAttackPowerPlus1", "improvedAffinityAttackPower")),
         g("increasedMaximumHP", "normal", 0, 10, ("vigorPlus3",)),
         ban("moreDamageTakenAfterEvasion"), ban("repeatedEvasionsLowerDamageNegation"), ban("reducedVigorAndArcane")]},
      {"id": "recluse-night-comet", "name": "Night Comet / Crystalian / Carian", "modos": ["normal", "deep"], "tipo": "variação comunidade",
       "tagline": "Empilhar um tipo de feitiço em multiplicadores",
       "description": "Escolha um tipo (Night Comet = invisibilidade, Shattering Crystal = Crystalian ou Carian Slicer) e empilhe o 'Improved X Sorcery' (+12%) com Sorceries e Affinity. Magic Attack +4 nas profundas.",
       "relicsChave": [], "fontes": ["steam_executors_don2", "steam_recluse_guide", "hogchamp"], "cursePenalty": "mild",
       "goals": [
         g("improvedInvisibilitySorcery", "high", 0, 10, ("improvedCrystalianSorcery", "improvedCarianSwordSorcery")),
         g("improvedSorceriesPlus2", "high", 0, 10, ("improvedSorceriesPlus1", "improvedSorceries")),
         g("improvedAffinityAttackPowerPlus2", "high", 0, 10, ("improvedAffinityAttackPowerPlus1",)),
         g("magicAttackPowerUpPlus4", "normal", 0, 10, ("magicAttackPowerUpPlus3",)),
         g("recluseActivatingUltimateArtRaisesMaxHP", "high", 0, 1),
         g("reducedFPConsumption", "low", 0, 10, ("increasedMaximumFP",))]},
      {"id": "recluse-tanky", "name": "Recluse tanque (DoN)", "modos": ["deep"], "tipo": "variação (pouca evidência)",
       "tagline": "HP máximo, regeneração e negação para virar caster de curta distância",
       "description": "Artigo de build de Profundeza: Dark Night of the Fathom / Dark Night of the Beast para HP, regeneração e negação; alterna entre caster de longe e corpo a corpo. Evidência fraca (artigo de loja de itens).",
       "relicsChave": ["Dark Night of the Fathom", "Dark Night of the Beast"], "fontes": ["mtmmo_recluse"], "cursePenalty": "mild",
       "goals": [
         g("increasedMaximumHP", "high", 1, 10, ("vigorPlus3", "vigorPlus2")),
         g("recluseActivatingUltimateArtRaisesMaxHP", "high", 0, 1),
         g("improvedDamageNegationAtFullHP", "normal", 0, 1, ("successiveAttacksNegateDamage",)),
         g("recluseImprovedVigorEnduranceAndDexterityReducedIntelligenceAndFaith", "low", 0, 1),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "normal", 0, 10, HEAL)]},
    ]},
  "executor": {
    "nightfarerId": 7, "nomePt": "Executor", "nomeEn": "Executor",
    "papel": "Katana/arcano, deflect, Cursed Sword; Cider chama a ult dele de 'a melhor do jogo'.",
    "alvos": {"observacao": "Cider: fica muito resistente com Rivers of Blood e Successive Attacks Negate Damage."},
    "pesosStatus": {"_escala": "0–10",
      "attackPowerUpAfterDefeatingANightInvader": 9, "attackPowerPermanentlyIncreasedForEachEvergaolPrisonerDefeated": 9,
      "executorRoaringRestoresHPWhileArtActive": 9, "partialHPRestorationUponPostDamageAttacksPlus2": 9, "partialHPRestorationUponPostDamageAttacksPlus1": 8,
      "physicalAttackUpPlus4": 8, "physicalAttackUpPlus3": 7, "defeatingEnemiesFillsMoreOfTheArtGaugePlus1": 8, "defeatingEnemiesFillsMoreOfTheArtGauge": 7,
      "attackPowerUpWhenFacingFrostbiteAfflictedEnemyPlus2": 6, "maxStaminaIncreasedForEachGreatEnemyDefeatedAtAGreatEncampment": 6,
      "staminaRecoveryUponLandingAttacks": 6, "successiveAttacksNegateDamage": 7, "reducedFPConsumption": 5, "stoneswordKeyInPossessionAtStartOfExpedition": 4,
      "improvedMeleeAttackPower": 6, "improvedSkillAttackPower": 6, "artGaugeChargedFromSuccessfulGuarding": 4,
      "changesCompatibleArmamentsSkillToBloodBladeAtStartOfExpedition": 5, "startingArmamentInflictsPoison": 4, "smallPouchInPossessionAtStartOfExpedition": 3},
    "observacoesPesos": ["Guia de Executor para DoN (removido da Steam depois): ordem invader/evergaol > Roaring cura > Partial HP > Physical +3/+4 > frost +1/+2 > stamina > FP > Stonesword Key.",
      "Um jogador usa Physical Attack Up +4 nos três slots profundos.",
      "Cuidado: há opiniões fortes contra o build 'tik tok' de duas Balancers + Suncatcher."],
    "builds": [
      {"id": "executor-don-priority", "name": "Prioridades de Profundeza (guia Steam)", "modos": ["normal", "deep"], "tipo": "meta",
       "tagline": "Invader/Evergaol, Roaring cura, Physical +4",
       "description": "Ordem do guia de Executor: Evergaol e/ou Night Invader; Roaring restores HP while Art active (fique fora de perigo na forma de fera); Partial HP +1/+2; Physical Attack Up +3/+4 (empilha); Attack up vs frost +1/+2 (uma cópia); stamina por Great Encampment; Stamina Recovery; Reduced FP Consumption; Stonesword Key.",
       "relicsChave": ["Dark Night of the Miasma", "Night of the Wise", "Dark Night of the Baron"], "fontes": ["steam_executor_guide", "steam_executor_don", "hogchamp"], "cursePenalty": "mild",
       "goals": [
         g("attackPowerPermanentlyIncreasedForEachEvergaolPrisonerDefeated", "high", 0, 10),
         g("attackPowerUpAfterDefeatingANightInvader", "high", 0, 10),
         g("executorRoaringRestoresHPWhileArtActive", "high", 0, 1),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "high", 0, 10, HEAL),
         g("physicalAttackUpPlus4", "high", 0, 10, ("physicalAttackUpPlus3",)),
         g("attackPowerUpWhenFacingFrostbiteAfflictedEnemyPlus2", "normal", 0, 1, ("attackPowerUpWhenFacingFrostbiteAfflictedEnemyPlus1",)),
         g("maxStaminaIncreasedForEachGreatEnemyDefeatedAtAGreatEncampment", "normal", 0, 1, ("staminaRecoveryUponLandingAttacks",)),
         g("reducedFPConsumption", "low", 0, 10),
         g("stoneswordKeyInPossessionAtStartOfExpedition", "low", 0, 1),
         ban("ultimateArtChargingImpaired")]},
      {"id": "executor-balance-core", "name": "Will of Balance (núcleo Cider)", "modos": ["normal", "deep"], "tipo": "meta",
       "tagline": "Balancer vermelha nos normais, ult cheia nas profundas",
       "description": "Normal: The Will of Balance (vermelha). Profundos: Defeating Enemies Fills Art Gauge e/ou +1, Art gauge por bloqueio (só para farm de aura/clutch), Partial HP +1/+2. Rivers of Blood + Successive Attacks Negate Damage deixam ele muito resistente.",
       "relicsChave": ["The Will of Balance (Everdark Balancers, vermelha)"], "fontes": ["cider"], "cursePenalty": "mild",
       "goals": [
         g("improvedMeleeAttackPower", "high", 1, 10),
         g("improvedSkillAttackPower", "high", 0, 10),
         g("occasionallyNullifyAttacksWhenDamageNegationsIsLowered", "normal", 0, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "high", 0, 1, ART),
         g("defeatingEnemiesFillsMoreOfTheArtGauge", "normal", 0, 1),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "high", 0, 10, HEAL),
         g("successiveAttacksNegateDamage", "normal", 0, 1),
         g("artGaugeChargedFromSuccessfulGuarding", "low", 0, 10)]},
      {"id": "executor-arcane-status", "name": "Arcano triplo status / Blood Blade", "modos": ["normal", "deep"], "tipo": "variação",
       "tagline": "Sangue + veneno + frost no katana inicial",
       "description": "Night of the Wise (arma inicial com veneno) + Night of the Miasma (Chilling Mist, frost) sobre o katana que já sangra; versão Blood Blade usa Miasma e The Will of the Balancers. Popular no modo normal; vale como base.",
       "relicsChave": ["Night of the Wise", "Night of the Miasma", "Dark Night of the Miasma", "The Will of the Balancers (Balancers, azul)"],
       "fontes": ["pcgamer_executor", "steam_executor_guide", "fextra_executor"], "cursePenalty": "mild",
       "goals": [
         g("startingArmamentInflictsPoison", "high", 0, 1),
         g("changesCompatibleArmamentsSkillToChillingMistAtStartOfExpedition", "high", 0, 1, ("changesCompatibleArmamentsSkillToBloodBladeAtStartOfExpedition",)),
         g("attackPowerUpWhenFacingFrostbiteAfflictedEnemyPlus2", "normal", 0, 10, ("attackPowerUpWhenFacingFrostbiteAfflictedEnemyPlus1", "attackPowerUpWhenFacingFrostbiteAfflictedEnemy")),
         g("attackPowerUpWhenFacingPoisonAfflictedEnemyPlus2", "normal", 0, 10, ("attackPowerUpWhenFacingPoisonAfflictedEnemyPlus1",)),
         g("executorRoaringRestoresHPWhileArtActive", "high", 0, 1),
         g("reducedFPConsumption", "normal", 0, 10),
         g("attackPowerUpAfterDefeatingANightInvader", "normal", 0, 10)]},
    ]},
  "scholar": {
    "nightfarerId": 8, "nomePt": "Erudito", "nomeEn": "Scholar",
    "papel": "Suporte de itens (Bagcraft) e ult Communion que liga inimigos e cura aliados ligados. Personagem da DLC.",
    "alvos": {"observacao": "Durabilidade baixa: posicionamento importa (GameRant)."},
    "pesosStatus": {"_escala": "0–10",
      "itemsConferEffectToAllNearbyAllies": 10, "scholarContinuousDamageInflictedOnTargetsThreadedByUltimateArt": 9,
      "defeatingEnemiesFillsMoreOfTheArtGaugePlus1": 9, "defeatingEnemiesFillsMoreOfTheArtGauge": 8,
      "scholarImprovedEnduranceAndDexterityReducedIntelligenceAndArcane": 7, "scholarAlliesTargetedByCharacterSkillGainBoostedAttack": 6,
      "flaskAlsoHealsAllies": 6, "improvedThrowingPots": 6, "lightningPotsInPossessionAtStartOfExpedition": 5,
      "improvedMeleeAttackPower": 6, "improvedSkillAttackPower": 6, "improvedAffinityDamageNegation": 5,
      "characterSkillCooldownReduction": 5, "attackPowerUpAfterDefeatingANightInvader": 6, "increasedMaximumHP": 6, "smallPouchInPossessionAtStartOfExpedition": 3},
    "observacoesPesos": ["'Items confer effect to all nearby allies': 'Scholar needs this Relic effect more than any other Nightfarer needs anything else' (VULKK); Game8 também chama de obrigatório.",
      "Relíquia profunda [Scholar] Endurance/Dex: +6 Endurance e +40 Destreza, −4 Int e −20 Arcano (AOEAH).",
      "Improved Throwing Pots dá +20% no jogo."],
    "builds": [
      {"id": "scholar-communion-core", "name": "Communion (núcleo Cider)", "modos": ["normal", "deep"], "tipo": "meta",
       "tagline": "Ult com dano contínuo e itens para o time todo",
       "description": "Normais: The Will of Balance (vermelha) e [Scholar] Continuous damage on threaded targets. Profundos: [Scholar] Endurance/Dex (reduz Int/Arc), Items confer effect to all nearby allies, Defeating Enemies Fills Art Gauge e/ou +1. A ult limpa grupos ligados e recarrega quando eles morrem.",
       "relicsChave": ["The Will of Balance (Everdark Balancers, vermelha)", "Cleansing Tear"], "fontes": ["cider", "vulkk_scholar", "game8_scholar", "hogchamp"], "cursePenalty": "mild",
       "goals": [
         g("itemsConferEffectToAllNearbyAllies", "high", 1, 1),
         g("scholarContinuousDamageInflictedOnTargetsThreadedByUltimateArt", "high", 0, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "high", 0, 1, ART),
         g("defeatingEnemiesFillsMoreOfTheArtGauge", "normal", 0, 1),
         g("scholarImprovedEnduranceAndDexterityReducedIntelligenceAndArcane", "normal", 0, 1),
         g("improvedMeleeAttackPower", "normal", 0, 10, ("improvedSkillAttackPower",)),
         g("occasionallyNullifyAttacksWhenDamageNegationsIsLowered", "normal", 0, 1),
         ban("ultimateArtChargingImpaired")]},
      {"id": "scholar-pots", "name": "Pots / suporte (Game8)", "modos": ["normal", "deep"], "tipo": "variação",
       "tagline": "Potes desde o início, nivelados pelo Bagcraft e compartilhados",
       "description": "Game8: Cleansing Tear com dano contínuo na ult + Art gauge + Affinity Damage Negation; Lightning Pots no início + Items confer. Dano pessoal com relíquias de potes.",
       "relicsChave": ["Cleansing Tear"], "fontes": ["game8_scholar", "vulkk_scholar"], "cursePenalty": "mild",
       "goals": [
         g("itemsConferEffectToAllNearbyAllies", "high", 1, 1),
         g("lightningPotsInPossessionAtStartOfExpedition", "high", 0, 1, ("firePotsInPossessionAtStartOfExpedition", "magicPotsInPossessionAtStartOfExpedition", "holyWaterPotsInPossessionAtStartOfExpedition")),
         g("improvedThrowingPots", "high", 0, 10),
         g("scholarContinuousDamageInflictedOnTargetsThreadedByUltimateArt", "high", 0, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGauge", "normal", 0, 1, ("defeatingEnemiesFillsMoreOfTheArtGaugePlus1",)),
         g("improvedAffinityDamageNegation", "normal", 0, 10, ("improvedAffinityDamageNegationPlus1",)),
         g("flaskAlsoHealsAllies", "low", 0, 1)]},
    ]},
  "undertaker": {
    "nightfarerId": 9, "nomePt": "Coveira", "nomeEn": "Undertaker",
    "papel": "Melee agressiva de martelo com Trance (alto poise e negação) e ult Loathsome Hex. Personagem da DLC.",
    "alvos": {"observacao": "Cider: segurar a skill durante a ult dá auto-dodge longo (bom para revive de 2 barras e aggro)."},
    "pesosStatus": {"_escala": "0–10",
      "undertakerExecutingArtReadiesCharacterSkill": 10, "undertakerActivatingUltimateArtIncreasesAttackPower": 9,
      "defeatingEnemiesFillsMoreOfTheArtGaugePlus1": 9, "defeatingEnemiesFillsMoreOfTheArtGauge": 8,
      "partialHPRestorationUponPostDamageAttacksPlus2": 8, "partialHPRestorationUponPostDamageAttacksPlus1": 7,
      "undertakerAttackPowerIncreasedByLandingTheFinalBlowOfAChainAttack": 7, "undertakerPhysicalAttacksBoostedWhileAssistEffectFromIncantationIsActiveForSelf": 6,
      "successiveAttacksNegateDamage": 7, "characterSkillCooldownReduction": 6, "ultimateArtAutoChargePlus3": 6,
      "improvedMeleeAttackPower": 7, "improvedSkillAttackPower": 7, "physicalAttackUpPlus4": 6, "attackPowerUpAfterDefeatingANightInvader": 7,
      "improvedHammerAttackPower": 5, "improvedAttackPowerWith3PlusHammersEquipped": 5, "improvedChainAttackFinishers": 5, "increasedMaximumHP": 6},
    "observacoesPesos": ["Fextralife: Partial HP é a mais recomendada no modo normal, mas vale menos na Profundeza (inimigos podem matar de um golpe mesmo com negação).",
      "Fextralife: 'Executing Art readies Character Skill' (relíquia profunda) é um dos melhores buffs dela.",
      "Final de corrente: +16% por 20s no jogo; Improved Chain Attack Finishers +15/21%."],
    "builds": [
      {"id": "undertaker-hex-core", "name": "Hex / Trance (núcleo Cider + Fextralife)", "modos": ["normal", "deep"], "tipo": "meta",
       "tagline": "Ult aumenta ataque, Arte recarrega a Trance, cura ao revidar",
       "description": "Normal: Activating Ultimate Art increases attack power. Profundos: Defeating Enemies Fills Art Gauge e/ou +1, Partial HP +1/+2, Executing Art readies Character Skill. Empilhe ataque de corrente, Trance, ult e encantamento no mesmo momento.",
       "relicsChave": [], "fontes": ["cider", "fextra_undertaker", "aoeah_undertaker", "hogchamp"], "cursePenalty": "mild",
       "goals": [
         g("undertakerActivatingUltimateArtIncreasesAttackPower", "high", 1, 1),
         g("undertakerExecutingArtReadiesCharacterSkill", "high", 0, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "high", 0, 1, ART),
         g("defeatingEnemiesFillsMoreOfTheArtGauge", "normal", 0, 1),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "high", 0, 10, HEAL),
         g("undertakerAttackPowerIncreasedByLandingTheFinalBlowOfAChainAttack", "normal", 0, 1),
         g("successiveAttacksNegateDamage", "normal", 0, 1),
         g("improvedMeleeAttackPower", "normal", 0, 10, ("improvedSkillAttackPower", "physicalAttackUpPlus4")),
         ban("ultimateArtChargingImpaired")]},
      {"id": "undertaker-ult-loop", "name": "Ult loop (recarga e auto-charge)", "modos": ["normal"], "tipo": "variação",
       "tagline": "Mais Trance e mais ult no modo normal",
       "description": "Fextralife (modo normal): recarga da skill para reusar a Trance, Ultimate Art Auto Charge e Art gauge por kill; bônus de ataque próprios (ult, final de corrente, encantamento de suporte).",
       "relicsChave": [], "fontes": ["fextra_undertaker"], "cursePenalty": "none",
       "goals": [
         g("characterSkillCooldownReductionPlus3", "high", 0, 10, ("characterSkillCooldownReduction",)),
         g("ultimateArtAutoChargePlus3", "high", 0, 10, ("ultimateArtAutoChargePlus2", "ultimateArtAutoChargePlus1")),
         g("undertakerActivatingUltimateArtIncreasesAttackPower", "high", 0, 1),
         g("undertakerAttackPowerIncreasedByLandingTheFinalBlowOfAChainAttack", "normal", 0, 1),
         g("undertakerPhysicalAttacksBoostedWhileAssistEffectFromIncantationIsActiveForSelf", "normal", 0, 1),
         g("partialHPRestorationUponPostDamageAttacksPlus2", "high", 0, 10, HEAL)]},
      {"id": "undertaker-faith-or-dex", "name": "Caster de Fé ou Destreza (relíquias profundas)", "modos": ["deep"], "tipo": "variação",
       "tagline": "Troca de atributos pela relíquia profunda da Coveira",
       "description": "Fextralife/AOEAH: na Profundeza ela pode virar caster com 'Improved Mind and Faith, Reduced Strength' ou Força/Destreza com 'Improved Dexterity, Reduced Vigor and Faith'.",
       "relicsChave": [], "fontes": ["fextra_undertaker", "aoeah_undertaker"], "cursePenalty": "mild",
       "goals": [
         g("undertakerImprovedMindAndFaithReducedStrength", "high", 0, 1, ("undertakerImprovedDexterityReducedVigorAndFaith",)),
         g("undertakerPhysicalAttacksBoostedWhileAssistEffectFromIncantationIsActiveForSelf", "normal", 0, 1),
         g("improvedIncantationsPlus2", "normal", 0, 10, ("improvedIncantations",)),
         g("undertakerExecutingArtReadiesCharacterSkill", "high", 0, 1),
         g("defeatingEnemiesFillsMoreOfTheArtGaugePlus1", "normal", 0, 1, ART)]},
    ]},
}


def main(reg_path, out_path):
    P = regulation.load(reg_path, ROOT / "data/paramdefs", ["AttachEffectParam", "SpEffectParam"], 10340000)
    D = Describer(P["AttachEffectParam"], P["SpEffectParam"])
    used = set()
    for c in CHARS.values():
        used |= {k for k in c["pesosStatus"] if not k.startswith("_")}
        used |= set(c.get("maldicoesAceitasPersonagem", []))
        for b in c["builds"]:
            for gl in b["goals"]:
                used.add(gl["slug"]); used |= set(gl["alternatives"])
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
            if not any(x["valores"] == v["valores"] for x in variants):
                variants.append(v)
        vals[s] = {"nome": e["name"], "key": e["key"], "empilhaConsigo": bool(e.get("stacks")),
                   "grupo": e.get("group"), "nivel": e.get("level"), "variantes": variants}
    for c in CHARS.values():
        for b in c["builds"]:
            b["nightfarers"] = [c["nightfarerId"]]
            b["signature"] = False
    doc = {
        "schemaVersion": 1, "geradoEm": "2026-11-24",
        "jogo": {"app": "1.03.2", "regulation": "1.03.4", "dlc": "The Forsaken Hollows"},
        "escopo": list(CHARS),
        "complementaDe": "meta_wylder_raider_ironeye.json (mesmo formato; maldições globais estão lá)",
        "comoUsar": {
            "builds": "Formato dos presets do meta.json (id, name, description, nightfarers, cursePenalty, goals). max=0 = proibido. 'modos' = normal/deep.",
            "pesosStatus": "Peso 0–10 por efeito para pontuar qualquer combinação: score = Σ peso × fatorMagnitude − custo de maldições.",
            "fatorMagnitude": "efeitos[slug].variantes[] traz os números reais por effectId (danoPct, hpMaxPct, danoRecebidoPct_*, vigor).",
            "maldicoesAceitasPersonagem": "Maldições que o personagem tolera (ex.: Guardian com Vigor reduzido) – trate como custo baixo para esse personagem.",
            "prioridade": {"high": 2.0, "normal": 1.0, "low": 0.5}},
        "personagens": CHARS,
        "maldicoes": CURSES,
        "relicsUnicas": UNIQUE_RELICS,
        "efeitos": vals,
        "fontes": SOURCES,
        "lacunas": [
            "Reddit não foi acessível; comunidade = Steam, guias, wikis e artigos.",
            "Scholar e Undertaker (DLC) têm menos material de Profundeza; builds deles se apoiam no Cider, Fextralife e Game8.",
            "O guia de Executor para DoN foi removido da Steam; a ordem de prioridades pode estar desatualizada.",
            "'Recluse tanque' vem de um artigo de baixa confiabilidade (site de venda de itens).",
            "Muitos efeitos de personagem aparecem como 'efeito especial' (o número não está num campo simples do SpEffectParam).",
            "Pesos 0–10 são síntese das fontes, não valores oficiais.",
        ],
    }
    json.dump(doc, open(out_path, "w"), ensure_ascii=False, indent=1)
    print(f"ok: {sum(len(c['builds']) for c in CHARS.values())} builds, {len(vals)} efeitos com valores, {len(SOURCES)} fontes")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
