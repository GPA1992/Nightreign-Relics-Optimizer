"use client"

import { createContext, useContext } from "react"
import { effectPt, relicNamePt, vesselPt, HERO_PT } from "@/lib/i18n-effects"
import { BUILD_PT, BUILD_KIND_PT, BUILD_KIND_EN, type BuildText } from "@/lib/builds-pt"
import type { Category, RelicColor, RelicSize } from "@/lib/relics"

export type Lang = "pt" | "en"

const UI = {
  pt: {
    workspace: "Bancada de builds",
    importSave: "Importar save",
    updateSave: "Atualizar save",
    importingSave: "Lendo o save…",
    importSaveHint: "Importe seu save do Nightreign para montar builds com suas relíquias.",
    saveFileInvalid: "Não foi possível ler o save. Escolha um NR0000.sl2 do Nightreign.",
    saveFileTooLarge: "O save excede o limite de 32 MiB.",
    saveFileLocal: "Abra o app local pelo script do Windows para importar o save.",
    saveFileFailed: "Falha ao importar o save. Tente novamente.",
    saveFileBusy: "Já existe uma importação em andamento.",
    saveImported: (count: number, skipped: number) => `${count} relíquias importadas.${skipped ? ` ${skipped} sem dados reconhecidos.` : ""}`,
    inventory: "Inventário",
    weights: "Pesos",
    presetFromGame: "Do jogo",
    presetInBrowser: "Meus presets",
    showPresets: "Mostrar presets",
    hidePresets: "Esconder presets",
    createBuild: "Criar",
    generateBuild: "Gerar combinação",
    cancelCreate: "Cancelar",
    presetSearch: "Buscar presets",
    noPresets: "Nenhum preset encontrado.",
    presetName: "Nome do preset",
    savePreset: "Salvar preset",
    updatePreset: "Atualizar preset",
    saveCopy: "Salvar cópia",
    savedPreset: "Preset salvo neste navegador.",
    saveFailed: "O navegador bloqueou o armazenamento do preset.",
    editBuild: "Editar combinação",
    newBuild: "Começar do zero",
    useSuggestion: "Voltar à sugestão",
    scoringReference: "Referência de pontuação",
    includeKillBonuses: "Considerar bônus de Invasores da Noite e Prisões Eternas",
    ownedVesselsOnly: "Só cálices que tenho",
    partyMode: "Equipe",
    solo: "Solo",
    trio: "Trio",
    ignoredInSolo: "Ignorado no Solo",
    ignoredInScore: "Ignorado na pontuação",
    changeReference: "Alterar referência",
    ratings: "Notas por categoria",
    ratingHint: "Pontos relativos às relíquias disponíveis para o personagem neste modo.",
    scoreDelta: "Variação na pontuação",
    versusEmptySlot: "vs. slot vazio",
    versusEquippedRelic: "vs. relíquia equipada",
    effectScore: "Pontos do efeito",
    changeRelic: "Trocar relíquia",
    addRelic: "Escolher relíquia",
    removeRelic: "Esvaziar slot",
    compatibleRelics: "Relíquias compatíveis",
    searchRelicFilter: "Buscar relíquias",
    filterColor: "Cor",
    filterSize: "Tamanho",
    filterEffect: "Adicionar efeito (ex.: Força, Equilíbrio)",
    showEffects: "Mostrar efeitos disponíveis",
    noEffects: "Nenhum efeito encontrado.",
    anyEffectLevel: "Qualquer nível",
    removeEffectFilter: "Remover filtro de",
    matchAllEffects: "Todos os efeitos selecionados",
    filterImpact: "Impacto na pontuação",
    anyImpact: "Qualquer pontuação",
    positiveImpact: "Melhora a pontuação",
    neutralImpact: "Mantém a pontuação",
    negativeImpact: "Reduz a pontuação",
    emptyEditorSlot: "Slot vazio",
    close: "Fechar",
    excludedCombination: "Contém relíquias que o otimizador exclui nesta referência.",
    excludedRelic: "Fora das regras da referência",
    removedForVessel: (n: number) => `${n} ${n === 1 ? "relíquia ficou de fora" : "relíquias ficaram de fora"} por incompatibilidade com o cálice.`,
    specialEffects: "Efeitos especiais",
    relics: "relíquias",
    vessels: "cálices",
    character: "Personagem",
    recommendedBuild: "Build indicada",
    normal: "Normal",
    deep: "Profundeza",
    deepScoreHeading: "Profundeza",
    vessel: "Cálice",
    undetectedVessel: "Cálice não detectado no save",
    noOwnedVessels: "Nenhum cálice desse personagem foi detectado no save. Atualize o save ou desmarque o filtro para ver todos.",
    calculating: "Calculando a melhor combinação…",
    loadingSave: "Carregando o save…",
    noResults: "Nenhuma combinação encontrada com as relíquias do save.",
    score: "Pontuação",
    normalSlots: "Slots normais",
    deepSlots: "Slots profundos",
    normalOnly: "Na expedição normal só os 3 slots normais contam. Troque para Profundeza para ver os 6.",
    goals: "Objetivos da build",
    missing: "Você ainda não tem relíquia com:",
    presets: "Seus presets salvos",
    emptySlot: (c: string) => `Slot ${c} vazio. Nenhuma relíquia compatível aumentou a pontuação.`,
    anyColor: "livre",
    relicsTitle: "Relíquias",
    of: "de",
    search: "Buscar nome ou efeito: Vitalidade, HP, Fogo…",
    anyHero: "Qualquer personagem",
    curseAll: "Com ou sem maldição",
    curseClean: "Sem maldição",
    curseOnly: "Com maldição",
    clear: "Limpar filtros",
    normalTab: "Normais",
    deepTab: "Profundezas da Noite",
    none: "Nenhuma relíquia com esses filtros.",
    unique: "Única",
    otherHero: "Efeito de outro personagem",
    otherHeroShort: "outro personagem",
    curse: "Maldição",
    build: "Build",
    metaTab: "Meta",
    customTab: "Personalizada",
    heroBuilds: "Deste personagem",
    genericBuilds: "Genéricas (qualquer personagem)",
    onlyDeep: "só Profundeza",
    onlyNormal: "só Normal",
    customHint: "Combine os focos que quiser. O app procura a combinação de relíquias que mais soma para eles.",
    noFocus: "Escolha pelo menos um foco.",
    summary: "Resumo da build",
    attributes: "Atributos",
    always: "Sempre ativo",
    situational: "Situacional (depende de condição)",
    curses: "Maldições",
    special: (n: number) => `+ ${n} ${n === 1 ? "efeito especial" : "efeitos especiais"} sem número (gatilhos, efeitos de personagem…)`,
    focusPoints: "Pontos por foco",
    keyRelics: "Relíquias-chave",
    source: "Fonte",
    noResult: "Nenhuma combinação encontrada.",
    relicsUsed: (n: number) => `${n} ${n === 1 ? "relíquia" : "relíquias"}`,
    noNumbers: "Nenhum bônus numérico nessas relíquias.",
    weakLine: "pouco útil nesta build",
    usedLinesHint: "Efeitos aproveitados nesta build / total de efeitos da relíquia",
    option: (n: number) => `Opção ${n}`,
    modeMismatch: (m: string) => `A pesquisa recomenda o modo ${m} para esta build. A nota usa os slots e os efeitos disponíveis no modo atual.`,
    switchTo: (m: string) => `Trocar para ${m}`,
  },
  en: {
    workspace: "Build workshop",
    importSave: "Import save",
    updateSave: "Update save",
    importingSave: "Reading save…",
    importSaveHint: "Import your Nightreign save to build loadouts from your relics.",
    saveFileInvalid: "Could not read the save. Choose a Nightreign NR0000.sl2 file.",
    saveFileTooLarge: "The save is larger than 32 MiB.",
    saveFileLocal: "Open the local app through the Windows script to import your save.",
    saveFileFailed: "Could not import the save. Try again.",
    saveFileBusy: "An import is already running.",
    saveImported: (count: number, skipped: number) => `${count} relics imported.${skipped ? ` ${skipped} had unrecognized data.` : ""}`,
    inventory: "Inventory",
    weights: "Weights",
    presetFromGame: "From the game",
    presetInBrowser: "My presets",
    showPresets: "Show presets",
    hidePresets: "Hide presets",
    createBuild: "Create",
    generateBuild: "Generate loadout",
    cancelCreate: "Cancel",
    presetSearch: "Search presets",
    noPresets: "No presets found.",
    presetName: "Preset name",
    savePreset: "Save preset",
    updatePreset: "Update preset",
    saveCopy: "Save a copy",
    savedPreset: "Preset saved in this browser.",
    saveFailed: "The browser blocked preset storage.",
    editBuild: "Edit loadout",
    newBuild: "Start from scratch",
    useSuggestion: "Back to suggested build",
    scoringReference: "Scoring reference",
    includeKillBonuses: "Count Night Invader and Evergaol bonuses",
    ownedVesselsOnly: "Only vessels I own",
    partyMode: "Party",
    solo: "Solo",
    trio: "Trio",
    ignoredInSolo: "Ignored in Solo",
    ignoredInScore: "Ignored in scoring",
    changeReference: "Change reference",
    ratings: "Category ratings",
    ratingHint: "Points relative to the Nightfarer’s available relics in this mode.",
    scoreDelta: "Score change",
    versusEmptySlot: "vs. empty slot",
    versusEquippedRelic: "vs. equipped relic",
    effectScore: "Effect score",
    changeRelic: "Swap relic",
    addRelic: "Choose relic",
    removeRelic: "Empty slot",
    compatibleRelics: "Compatible relics",
    searchRelicFilter: "Search relics",
    filterColor: "Color",
    filterSize: "Size",
    filterEffect: "Add effect (e.g., Strength, Poise)",
    showEffects: "Show available effects",
    noEffects: "No effects found.",
    anyEffectLevel: "Any level",
    removeEffectFilter: "Remove filter for",
    matchAllEffects: "All selected effects",
    filterImpact: "Score impact",
    anyImpact: "Any score change",
    positiveImpact: "Improves the score",
    neutralImpact: "Keeps the score",
    negativeImpact: "Lowers the score",
    emptyEditorSlot: "Empty slot",
    close: "Close",
    excludedCombination: "Includes relics the optimizer excludes under this reference.",
    excludedRelic: "Outside the reference rules",
    removedForVessel: (n: number) => `${n} ${n === 1 ? "relic was" : "relics were"} removed because they do not fit this vessel.`,
    specialEffects: "Special effects",
    relics: "relics",
    vessels: "vessels",
    character: "Nightfarer",
    recommendedBuild: "Recommended build",
    normal: "Normal",
    deep: "Deep of Night",
    deepScoreHeading: "Deep",
    vessel: "Vessel",
    undetectedVessel: "Vessel not detected in save",
    noOwnedVessels: "No eligible vessel was detected in your save. Update your save or turn off the filter to see all vessels.",
    calculating: "Finding the best combination…",
    loadingSave: "Loading your save…",
    noResults: "No combination found with the relics in your save.",
    score: "Score",
    normalSlots: "Normal slots",
    deepSlots: "Deep slots",
    normalOnly: "In a normal expedition only the 3 normal slots count. Switch to Deep of Night to see all 6.",
    goals: "Build goals",
    missing: "You don't have a relic with:",
    presets: "Your saved presets",
    emptySlot: (c: string) => `Empty ${c} slot. No compatible relic raised the score.`,
    anyColor: "any-color",
    relicsTitle: "Relics",
    of: "of",
    search: "Search name or effect: Vigor, HP, Fire…",
    anyHero: "Any Nightfarer",
    curseAll: "With or without curse",
    curseClean: "No curse",
    curseOnly: "Cursed",
    clear: "Clear filters",
    normalTab: "Normal",
    deepTab: "Deep of Night",
    none: "No relics match these filters.",
    unique: "Unique",
    otherHero: "Effect for another Nightfarer",
    otherHeroShort: "other Nightfarer",
    curse: "Curse",
    build: "Build",
    metaTab: "Meta",
    customTab: "Custom",
    heroBuilds: "For this Nightfarer",
    genericBuilds: "Generic (any Nightfarer)",
    onlyDeep: "Deep only",
    onlyNormal: "Normal only",
    customHint: "Combine any focuses you like. The app finds the relic combination that scores highest for them.",
    noFocus: "Pick at least one focus.",
    summary: "Build summary",
    attributes: "Attributes",
    always: "Always active",
    situational: "Situational (conditional)",
    curses: "Curses",
    special: (n: number) => `+ ${n} special ${n === 1 ? "effect" : "effects"} without numbers (triggers, Nightfarer effects…)`,
    focusPoints: "Points per focus",
    keyRelics: "Key relics",
    source: "Source",
    noResult: "No combination found.",
    relicsUsed: (n: number) => `${n} ${n === 1 ? "relic" : "relics"}`,
    noNumbers: "No numeric bonuses on these relics.",
    weakLine: "barely useful in this build",
    usedLinesHint: "Effects used by this build / total effects on the relic",
    option: (n: number) => `Option ${n}`,
    modeMismatch: (m: string) => `The research recommends ${m} for this build. The score uses the slots and effects available in the current mode.`,
    switchTo: (m: string) => `Switch to ${m}`,
  },
} as const

const COLOR = {
  pt: { Red: "Vermelho", Blue: "Azul", Yellow: "Amarelo", Green: "Verde" },
  en: { Red: "Red", Blue: "Blue", Yellow: "Yellow", Green: "Green" },
} satisfies Record<Lang, Record<RelicColor, string>>

const SIZE = {
  pt: { large: "Grande", medium: "Média", small: "Pequena" },
  en: { large: "Large", medium: "Medium", small: "Small" },
} satisfies Record<Lang, Record<RelicSize, string>>

const CATEGORY = {
  pt: {
    hero: "Poder de personagem",
    attributes: "Atributos",
    attack: "Ataque",
    elemental: "Elemental",
    weapons: "Tipo de arma",
    spells: "Feitiços e encantamentos",
    status: "Status (sangue, veneno…)",
    defense: "Defesa e negação",
    healing: "Cura e HP",
    skill: "Skill e Arte",
    resources: "FP, stamina e runas",
    start: "Início da expedição",
    curse: "Tem maldição",
  },
  en: {
    hero: "Nightfarer power",
    attributes: "Attributes",
    attack: "Attack",
    elemental: "Elemental",
    weapons: "Weapon type",
    spells: "Sorceries & incantations",
    status: "Status (bleed, poison…)",
    defense: "Defense & negation",
    healing: "Healing & HP",
    skill: "Skill & Art",
    resources: "FP, stamina & runes",
    start: "Expedition start",
    curse: "Has curse",
  },
} satisfies Record<Lang, Record<Category, string>>

const ATTR_NAME = {
  pt: { vigor: ["Vitalidade", "VIT"], mind: ["Mente", "MEN"], endurance: ["Fortitude", "FORT"], strength: ["Força", "FOR"], dexterity: ["Destreza", "DES"], intelligence: ["Inteligência", "INT"], faith: ["Fé", "FÉ"], arcane: ["Arcano", "ARC"] },
  en: { vigor: ["Vigor", "VIG"], mind: ["Mind", "MND"], endurance: ["Endurance", "END"], strength: ["Strength", "STR"], dexterity: ["Dexterity", "DEX"], intelligence: ["Intelligence", "INT"], faith: ["Faith", "FAI"], arcane: ["Arcane", "ARC"] },
} as const

const STATUS_NAME = {
  pt: { bleed: "Sangramento", poison: "Veneno", rot: "Podridão", frost: "Congelamento", sleep: "Sono", madness: "Loucura", death: "Praga da Morte" },
  en: { bleed: "Bleed", poison: "Poison", rot: "Rot", frost: "Frost", sleep: "Sleep", madness: "Madness", death: "Death Blight" },
} as const

const ELEM_NAME = {
  pt: { all: "todos", physical: "físico", magic: "mágico", fire: "de fogo", lightning: "de raio", holy: "sagrado", elemental: "elemental", slash: "de corte", strike: "de impacto", pierce: "de perfuração", standard: "padrão" },
  en: { all: "all", physical: "physical", magic: "magic", fire: "fire", lightning: "lightning", holy: "holy", elemental: "elemental", slash: "slash", strike: "strike", pierce: "pierce", standard: "standard" },
} as const

const RATE_NAME = {
  pt: {
    maxHpRate: "HP máximo", maxMpRate: "FP máximo", maxStaminaRate: "Stamina máxima", soulRate: "Runas obtidas",
    ultimateArtGaugeRate: "Carga da Arte Suprema", saAttackPowerRate: "Dano de postura", toughnessDamageCutRate: "Dano de postura recebido",
    changeHpEstusFlaskCorrectRate: "Cura do frasco", regainRate: "HP recuperado ao revidar", artsConsumptionRate: "Custo de FP das habilidades",
    magicConsumptionRate: "Custo de FP de feitiços", miracleConsumptionRate: "Custo de FP de encantamentos", goodsConsumptionRate: "Consumo de itens",
  },
  en: {
    maxHpRate: "Max HP", maxMpRate: "Max FP", maxStaminaRate: "Max stamina", soulRate: "Runes acquired",
    ultimateArtGaugeRate: "Ultimate Art charge", saAttackPowerRate: "Stance damage", toughnessDamageCutRate: "Stance damage taken",
    changeHpEstusFlaskCorrectRate: "Flask healing", regainRate: "HP regained on rally", artsConsumptionRate: "Skill FP cost",
    magicConsumptionRate: "Sorcery FP cost", miracleConsumptionRate: "Incantation FP cost", goodsConsumptionRate: "Item consumption",
  },
} as Record<Lang, Record<string, string>>

function statLabel(lang: Lang, key: string): string {
  const [kind, sub] = key.split(".") as [string, string]
  const pt = lang === "pt"
  const elem = (ELEM_NAME[lang] as Record<string, string>)[sub] ?? sub
  const status = (STATUS_NAME[lang] as Record<string, string>)[sub] ?? sub
  switch (kind) {
    case "attr":
      return (ATTR_NAME[lang] as Record<string, readonly string[]>)[sub]?.[0] ?? sub
    case "dmg":
      if (sub === "addedAffinity") return pt ? "Dano de afinidade adicionada" : "Added affinity damage"
      return sub === "all" ? (pt ? "Dano (todos os tipos)" : "Damage (all types)") : pt ? `Dano ${elem}` : `${elem[0].toUpperCase()}${elem.slice(1)} damage`
    case "taken":
      return pt ? `Dano ${elem} recebido` : `${elem[0].toUpperCase()}${elem.slice(1)} damage taken`
    case "rate":
      return RATE_NAME[lang][sub] ?? sub
    case "res":
      return sub === "all" ? (pt ? "Todas as resistências" : "All resistances") : pt ? `Resistência a ${status}` : `${status} resistance`
    case "buildup":
      return pt ? `Acúmulo de ${status}` : `${status} buildup`
    case "hp":
      return sub === "pct" ? (pt ? "Cura (% do HP)" : "Healing (% HP)") : pt ? "Cura (HP)" : "Healing (HP)"
    case "fp":
      return sub === "pct" ? (pt ? "FP recuperado (%)" : "FP restored (%)") : pt ? "FP recuperado" : "FP restored"
    case "ult":
      return pt ? "Carga da Arte Suprema" : "Ultimate Art charge"
    case "skill":
      return sub === "uses" ? (pt ? "Usos extras da habilidade" : "Extra skill uses") : pt ? "Recarga da habilidade" : "Skill cooldown"
  }
  return key
}

function statValue(lang: Lang, key: string, v: number): string {
  const pctKey = /^(dmg|taken|rate|skill\.cooldown)/.test(key) || key === "hp.pct" || key === "fp.pct"
  const r = Math.round(v * 10) / 10
  let s = (r > 0 ? "+" : r < 0 ? "−" : "") + Math.abs(r).toString()
  if (lang === "pt") s = s.replace(".", ",")
  return s + (pctKey ? "%" : "")
}

const FOCUS_NAME = {
  pt: {
    tank: "Tank", damage: "Dano bruto", skill: "CDR da habilidade", ult: "Arte Suprema", sustain: "Cura e sustentação", fp: "FP",
    bleed: "Sangramento", poison: "Veneno", rot: "Podridão", frost: "Congelamento", sleep: "Sono", madness: "Loucura",
    fire: "Fogo", lightning: "Raio", holy: "Sagrado", magic: "Magia", spells: "Feitiços e encantamentos", economy: "Runas e itens",
  },
  en: {
    tank: "Tank", damage: "Raw damage", skill: "Skill cooldown", ult: "Ultimate Art", sustain: "Healing & sustain", fp: "FP",
    bleed: "Bleed", poison: "Poison", rot: "Rot", frost: "Frost", sleep: "Sleep", madness: "Madness",
    fire: "Fire", lightning: "Lightning", holy: "Holy", magic: "Magic", spells: "Sorceries & incantations", economy: "Runes & items",
  },
} as Record<Lang, Record<string, string>>

const FOCUS_GROUP = {
  pt: { style: "Estilo", ability: "Habilidade e Arte", attributes: "Atributos", status: "Status", element: "Elementos e magia" },
  en: { style: "Playstyle", ability: "Skill & Art", attributes: "Attributes", status: "Status", element: "Elements & spells" },
} as Record<Lang, Record<string, string>>

export function makeT(lang: Lang) {
  const pt = lang === "pt"
  return {
    lang,
    ui: UI[lang],
    stat: (key: string) => statLabel(lang, key),
    statValue: (key: string, v: number) => statValue(lang, key, v),
    attr: (a: string) => (ATTR_NAME[lang] as Record<string, readonly string[]>)[a],
    focus: (id: string) => FOCUS_NAME[lang][id] ?? (ATTR_NAME[lang] as Record<string, readonly string[]>)[id]?.[0] ?? id,
    focusGroup: (g: string) => FOCUS_GROUP[lang][g] ?? g,
    color: (c: RelicColor) => COLOR[lang][c],
    size: (s: RelicSize) => SIZE[lang][s],
    category: (c: Category) => CATEGORY[lang][c],
    effect: (name: string) => (pt ? effectPt(name) : name),
    relic: (name: string) => (pt ? relicNamePt(name) : name),
    hero: (name: string) => (pt ? (HERO_PT[name] ?? name) : name),
    vessel: (name: string) => (pt ? vesselPt(name) : name),
    /** nome, resumo e descrição da build no idioma escolhido */
    build: (b: { id: string; name: string; tagline?: string | null; description?: string | null }): BuildText =>
      (pt && BUILD_PT[b.id]) || { name: b.name, tagline: b.tagline ?? "", description: b.description ?? "" },
    buildKind: (kind: string) => (pt ? BUILD_KIND_PT : BUILD_KIND_EN)[kind] ?? kind,
  }
}

export type T = ReturnType<typeof makeT>

const LangContext = createContext<T>(makeT("pt"))
export const LangProvider = LangContext.Provider
export const useT = () => useContext(LangContext)
