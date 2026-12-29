import type {
  Attributes,
  CharacterDraft,
  CharacterRole,
  CharacterSheet,
  Chronicle,
  DelayedConsequence,
  DevilFruitState,
  DiceRollResult,
  HakiMastery,
  HiddenWorldEvent,
  MissionEntry,
  OrganizationState,
  SceneType,
  SimulationRules,
  StoryArc,
  StoryDate,
  TurnUpdatePayload,
  WorldPulse,
} from './types';
import {
  CANON_CHARACTER_CATALOG,
  CANON_RELATION_LABELS,
  getCanonCharacterLocationForPhase,
  getTimelinePreset,
} from './characterCreation';
import { applyBountyUpdate, syncBountyConsistency } from './bountySystem';
import { recordAndProcessWorldEvent } from './livingWorld';
import { migrateChronicle } from './migration';

export interface ProgressionCaps {
  maxHakiDelta: number;
  maxFruitMasteryDelta: number;
  maxStaminaCapacityDelta: number;
  maxHpCapacityDelta: number;
  maxAttributeDelta: number;
}

export function getProgressionCaps(
  powerProgression: SimulationRules['powerProgression'],
  advanceMonths: number,
  sceneType: SceneType,
): ProgressionCaps {
  const speed = powerProgression === 'lenta' ? 0.6 : powerProgression === 'prodigio' ? 1.65 : 1.0;
  const elapsedFactor = Math.max(1, 1 + Math.min(24, Math.max(0, advanceMonths)) * 0.65);
  const isIntense =
    sceneType === 'Entrenamiento' ||
    sceneType === 'Combate' ||
    sceneType === 'Clímax' ||
    sceneType === 'Elipsis';
  const contextFactor = isIntense ? 1.0 : advanceMonths >= 1 ? 0.95 : 0.35;

  return {
    maxHakiDelta: Math.max(2, Math.round(5 * speed * elapsedFactor * contextFactor)),
    maxFruitMasteryDelta: Math.max(2, Math.round(6 * speed * elapsedFactor * contextFactor)),
    maxStaminaCapacityDelta:
      advanceMonths > 0 || isIntense
        ? Math.max(2, Math.round(6 * speed * elapsedFactor * contextFactor))
        : 0,
    maxHpCapacityDelta:
      advanceMonths > 0 || sceneType === 'Entrenamiento' || sceneType === 'Elipsis'
        ? Math.max(1, Math.round(4 * speed * elapsedFactor))
        : 0,
    maxAttributeDelta:
      advanceMonths >= 3 || sceneType === 'Clímax'
        ? 2
        : advanceMonths >= 1 || sceneType === 'Entrenamiento' || sceneType === 'Combate'
          ? 1
          : 0,
  };
}

export const DEFAULT_DEVIL_FRUIT: DevilFruitState = {
  hasFruit: false,
  name: '',
  type: 'Ninguna',
  mastery: 0,
  awakened: false,
  knownByProtagonist: true,
  description: '',
  weaknesses: 'Sin fruta del diablo (puede nadar con normalidad).',
};

export const DEFAULT_HAKI: HakiMastery = {
  kenbunshoku: 0,
  futureSight: false,
  busoshoku: 0,
  emission: false,
  internalDestruction: false,
  haoshoku: false,
  haoshokuLevel: 0,
  haoshokuCoating: false,
};

export const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export const ATTRIBUTE_LABELS: Record<keyof Attributes, string> = {
  fuerza: 'Fuerza',
  velocidad: 'Velocidad',
  resistencia: 'Resistencia',
  intelecto: 'Intelecto',
  percepcion: 'Percepción',
  voluntad: 'Voluntad',
  carisma: 'Carisma',
};

export const SEA_REGIONS = [
  'East Blue',
  'West Blue',
  'North Blue',
  'South Blue',
  'Grand Line (Paraíso)',
  'Nuevo Mundo',
  'Mar Blanco (Skypiea)',
  'Red Line / Mariejois',
  'Calm Belt',
] as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function formatStoryDate(date: StoryDate): string {
  const monthName = MONTH_NAMES[clamp(date.month, 1, 12) - 1] ?? 'Enero';
  return `Año ${date.year}, ${monthName} (Mes ${date.month})`;
}

export function formatShortDate(date: StoryDate): string {
  return `Año ${date.year} · Mes ${date.month}`;
}

export function advanceDate(date: StoryDate, monthsToAdd: number): StoryDate {
  const totalMonths = (date.year - 1) * 12 + (date.month - 1) + Math.max(0, Math.round(monthsToAdd));
  return {
    year: Math.floor(totalMonths / 12) + 1,
    month: (totalMonths % 12) + 1,
  };
}

export function calculateAge(
  birthYear: number,
  birthMonth: number,
  currentYear: number,
  currentMonth: number,
): number {
  let age = currentYear - birthYear;
  if (currentMonth < birthMonth) age -= 1;
  return Math.max(0, age);
}

export function formatBerries(amount: number): string {
  return `${Math.round(Math.max(0, amount)).toLocaleString('es-ES')} ₿`;
}

export function formatBounty(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Sin recompensa';
  return `${Math.round(amount).toLocaleString('es-ES')} ₿`;
}

export function getMasteryBonus(haki: HakiMastery, devilFruit: DevilFruitState): number {
  let bonus = 0;
  if (haki.kenbunshoku >= 20 || haki.busoshoku >= 20) bonus += 1;
  if (haki.kenbunshoku >= 50 || haki.busoshoku >= 50) bonus += 1;
  if (haki.kenbunshoku >= 100 || haki.busoshoku >= 100) bonus += 1;
  if (haki.kenbunshoku >= 150 || haki.busoshoku >= 150) bonus += 1;
  if (haki.kenbunshoku >= 200 || haki.busoshoku >= 200) bonus += 1;
  if (haki.haoshokuCoating || haki.internalDestruction || haki.futureSight) bonus += 2;
  else if (haki.haoshoku && haki.haoshokuLevel >= 30) bonus += 1;
  if (haki.haoshoku && haki.haoshokuLevel >= 120) bonus += 1;
  if (haki.haoshoku && haki.haoshokuLevel >= 180) bonus += 1;
  if (devilFruit.hasFruit && devilFruit.mastery >= 40) bonus += 1;
  if (devilFruit.hasFruit && devilFruit.awakened) bonus += 2;
  if (devilFruit.hasFruit && devilFruit.mastery >= 130) bonus += 1;
  if (devilFruit.hasFruit && devilFruit.mastery >= 180) bonus += 1;
  return bonus;
}

/** Escala narrativa sin techo artificial: permite superar 100+ en jugador, rivales y leyendas. */
export function getPowerTierLabel(power: number): string {
  if (power >= 220) return 'Leyenda Absoluta';
  if (power >= 150) return 'Trascendente (Mítico)';
  if (power >= 120) return 'Cumbre de la Era';
  if (power >= 95) return 'Nivel Emperador / Almirante';
  if (power >= 75) return 'Comandante de Élite';
  if (power >= 55) return 'Supernova / Vicealmirante';
  if (power >= 35) return 'Veterano de Grand Line';
  if (power >= 20) return 'Promesa de los Mares';
  return 'Novato del Mar';
}

export function getHakiTierLabel(level: number, kind: 'obs' | 'arm' | 'rey'): string {
  if (level <= 0) return 'Sin despertar';
  if (kind === 'obs') {
    if (level >= 180) return 'Horizonte Roto';
    if (level >= 130) return 'Presencia Omnisciente';
    if (level >= 100) return 'Clarividencia Suprema';
    if (level >= 70) return 'Visión del Futuro';
    if (level >= 40) return 'Lectura de Intención';
    if (level >= 15) return 'Eco del Viento';
    return 'Chispa sensorial';
  }
  if (kind === 'arm') {
    if (level >= 180) return 'Escisión de Cielos';
    if (level >= 130) return 'Voluntad de Hierro Negro';
    if (level >= 100) return 'Ryuo Soberano';
    if (level >= 75) return 'Destrucción Interna';
    if (level >= 50) return 'Emisión (Ryuo)';
    if (level >= 20) return 'Endurecimiento';
    return 'Revestimiento inicial';
  }
  if (level >= 180) return 'Trono de la Era';
  if (level >= 130) return 'Dominio de Emperador';
  if (level >= 100) return 'Supremacía Real';
  if (level >= 70) return 'Recubrimiento del Rey';
  if (level >= 35) return 'Pulso Conquistador';
  return 'Chispa de Rey';
}

export function getFruitTierLabel(mastery: number, awakened: boolean): string {
  if (mastery >= 180) return 'Resonancia Mítica';
  if (mastery >= 130) return 'Dominio Trascendente';
  if (mastery >= 100) return awakened ? 'Despertar Absoluto' : 'Maestría Plena';
  if (awakened || mastery >= 80) return 'Despertar';
  if (mastery >= 50) return 'Técnicas Avanzadas';
  if (mastery >= 20) return 'Control Fluido';
  return 'Adaptación Inicial';
}

export interface UnlockedSkillMilestone {
  domain: 'Observación' | 'Armadura' | 'Conquistador' | 'Fruta';
  name: string;
  tier: string;
  effect: string;
}

export function getUnlockedSkillMilestones(
  haki: HakiMastery,
  devilFruit: DevilFruitState,
): UnlockedSkillMilestone[] {
  const list: UnlockedSkillMilestone[] = [];
  if (haki.kenbunshoku >= 15) {
    list.push({ domain: 'Observación', name: 'Eco de presencia', tier: 'I', effect: 'Detecta emboscadas y ataques a ciegas.' });
  }
  if (haki.futureSight || haki.kenbunshoku >= 70) {
    list.push({ domain: 'Observación', name: 'Visión del futuro', tier: 'II', effect: 'Anticipa varios segundos del intercambio rival.' });
  }
  if (haki.kenbunshoku >= 120) {
    list.push({ domain: 'Observación', name: 'Presencia omnisciente', tier: 'III', effect: 'Lee intenciones en toda la isla sin desgaste.' });
  }
  if (haki.busoshoku >= 20) {
    list.push({ domain: 'Armadura', name: 'Endurecimiento negro', tier: 'I', effect: 'Impacta usuarios Logia y protege el cuerpo.' });
  }
  if (haki.emission || haki.busoshoku >= 50) {
    list.push({ domain: 'Armadura', name: 'Emisión (Ryuo)', tier: 'II', effect: 'Proyecta Haki a distancia sin contacto físico.' });
  }
  if (haki.internalDestruction || haki.busoshoku >= 75) {
    list.push({ domain: 'Armadura', name: 'Destrucción interna', tier: 'III', effect: 'Perfora defensas y armaduras desde el interior.' });
  }
  if (haki.busoshoku >= 120) {
    list.push({ domain: 'Armadura', name: 'Acero de la voluntad', tier: 'IV', effect: 'Resiste golpes de escala Emperador sin ceder.' });
  }
  if (haki.haoshoku) {
    list.push({ domain: 'Conquistador', name: 'Pulso del Rey', tier: 'I', effect: 'Doblega voluntades débiles en el campo.' });
  }
  if (haki.haoshoku && (haki.haoshokuCoating || haki.haoshokuLevel >= 70)) {
    list.push({ domain: 'Conquistador', name: 'Recubrimiento supremo', tier: 'II', effect: 'Envuelve armas y puños con rayos carmesí.' });
  }
  if (haki.haoshoku && haki.haoshokuLevel >= 120) {
    list.push({ domain: 'Conquistador', name: 'Cielo dividido', tier: 'III', effect: 'Un choque directo parte las nubes de la región.' });
  }
  if (devilFruit.hasFruit && devilFruit.mastery >= 40) {
    list.push({ domain: 'Fruta', name: `Control creativo (${devilFruit.name || 'Fruta'})`, tier: 'I', effect: 'Combina forma y entorno con versatilidad.' });
  }
  if (devilFruit.hasFruit && devilFruit.awakened) {
    list.push({ domain: 'Fruta', name: 'Despertar pleno', tier: 'II', effect: 'Expande el dominio sobre el entorno y multiplica la potencia.' });
  }
  if (devilFruit.hasFruit && devilFruit.mastery >= 130) {
    list.push({ domain: 'Fruta', name: 'Resonancia mítica', tier: 'III', effect: 'Supera los límites conocidos del enciclopedia de Frutas.' });
  }
  return list;
}

export function getHakiSummary(haki: HakiMastery): string {
  const parts: string[] = [];
  if (haki.kenbunshoku > 0) {
    parts.push(`Obs. ${haki.kenbunshoku}%${haki.futureSight ? ' (Futuro)' : ''}`);
  }
  if (haki.busoshoku > 0) {
    const adv = haki.internalDestruction ? ' (Destr. int.)' : haki.emission ? ' (Emisión)' : '';
    parts.push(`Arm. ${haki.busoshoku}%${adv}`);
  }
  if (haki.haoshoku) {
    parts.push(`Rey ${haki.haoshokuLevel}%${haki.haoshokuCoating ? ' (Recubr.)' : ''}`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Sin despertar';
}

export function getPowerScaleNote(
  attrs: Attributes,
  haki: HakiMastery,
  devilFruit: DevilFruitState,
): string {
  const avg = (attrs.fuerza + attrs.velocidad + attrs.resistencia + attrs.voluntad) / 4;
  const hakiPeak = Math.max(haki.kenbunshoku, haki.busoshoku, haki.haoshoku ? haki.haoshokuLevel : 0);
  if (haki.haoshokuCoating || (hakiPeak >= 80 && devilFruit.awakened)) {
    return 'Nivel Emperador / Almirante (orientativo: el combate sigue siendo táctico)';
  }
  if (hakiPeak >= 60 || (avg >= 16 && devilFruit.mastery >= 65)) {
    return 'Comandante de Yonko / Veterano del Nuevo Mundo';
  }
  if (hakiPeak >= 30 || avg >= 14) {
    return 'Supernova / Oficial destacado de la Marina';
  }
  if (avg >= 11.5 || devilFruit.hasFruit) {
    return 'Aventurero prometedor de East Blue / entrada a Grand Line';
  }
  return 'Novato de los Blues (la táctica y el terreno deciden cada duelo)';
}

export function rollCheck(params: {
  attribute: keyof Attributes;
  attributeValue: number;
  masteryBonus?: number;
  difficulty: number;
  context: string;
  rng?: () => number;
}): DiceRollResult {
  const random = params.rng ?? Math.random;
  const die = Math.floor(random() * 20) + 1;
  const masteryBonus = params.masteryBonus ?? 0;
  const attrMod = Math.floor((params.attributeValue - 10) / 2);
  const total = die + attrMod + masteryBonus;
  const margin = total - params.difficulty;

  let tier: DiceRollResult['tier'];
  if (die === 20 || margin >= 8) {
    tier = 'Crítico legendario';
  } else if (die === 1 || margin <= -7) {
    tier = 'Complicación grave';
  } else if (margin >= 0) {
    tier = 'Éxito';
  } else if (margin >= -3) {
    tier = 'Éxito con costo';
  } else {
    tier = 'Fallo';
  }

  return {
    attribute: params.attribute,
    attributeValue: params.attributeValue,
    masteryBonus,
    die,
    total,
    difficulty: params.difficulty,
    margin,
    tier,
    context: params.context,
  };
}

export function resolveHealthLabel(hp: number, maxHp: number): string {
  const ratio = maxHp > 0 ? hp / maxHp : 0;
  if (hp <= 0) return 'Inconsciente / crítico';
  if (ratio >= 0.85) return 'Ileso';
  if (ratio >= 0.6) return 'Con desgaste';
  if (ratio >= 0.35) return 'Herido';
  return 'Malherido';
}

export function resolveRelationshipLabel(score: number): string {
  if (score >= 75) return 'Nakama / Lealtad total';
  if (score >= 45) return 'Confianza profunda';
  if (score >= 15) return 'Trato amistoso';
  if (score > -15) return 'Cauteloso';
  if (score > -45) return 'Tensión abierta';
  if (score > -75) return 'Rivalidad hostil';
  return 'Enemistad jurada';
}

export function resolveOrgReputationLabel(score: number): string {
  if (score >= 60) return 'Aliado confiable';
  if (score >= 25) return 'Bien considerado';
  if (score > -15) return 'Desconocido';
  if (score > -45) return 'Bajo vigilancia';
  if (score > -75) return 'Objetivo prioritario';
  return 'Enemigo del mar';
}

export function getActiveArc(chronicle: Chronicle): StoryArc | undefined {
  if (chronicle.arcs?.length) {
    if (chronicle.activeArcId) {
      const found = chronicle.arcs.find((a) => a.id === chronicle.activeArcId);
      if (found) return found;
    }
    return chronicle.arcs.find((a) => a.status === 'activo') ?? chronicle.arcs[0];
  }
  return chronicle.currentArc;
}

function normalizeArc(arc: Partial<StoryArc>, fallbackDate: StoryDate): StoryArc {
  return {
    id: arc.id || buildId('arc'),
    title: arc.title || 'Travesía en curso',
    origin: arc.origin || 'personal',
    status: arc.status || 'activo',
    canonRef: arc.canonRef,
    canonPremise: arc.canonPremise,
    canonStatus: arc.canonStatus || (arc.origin === 'canon' ? 'En curso' : 'Original'),
    arcType: arc.arcType || 'Exploración',
    phase: arc.phase || 'Planteamiento',
    centralConflict: arc.centralConflict || '',
    stakes: arc.stakes || '',
    opposingForce: arc.opposingForce || '',
    keyCharacters: Array.isArray(arc.keyCharacters) ? arc.keyCharacters : [],
    unresolvedThreads: Array.isArray(arc.unresolvedThreads) ? arc.unresolvedThreads : [],
    divergenceLog: Array.isArray(arc.divergenceLog) ? arc.divergenceLog : [],
    outcome: arc.outcome,
    startedAt: arc.startedAt || fallbackDate,
    endedAt: arc.endedAt,
  };
}

export function validateCharacterDraft(draft: CharacterDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.name.trim() || draft.name.trim().length < 2) {
    errors.name = 'Escribe el nombre de tu personaje.';
  }
  if (!Number.isFinite(draft.age) || draft.age < 5 || draft.age > 120) {
    errors.age = 'La edad inicial debe estar entre 5 y 120 años.';
  }
  if (!draft.origin.trim()) {
    errors.origin = 'Indica una isla o lugar de origen.';
  }
  if (
    draft.hasDevilFruit &&
    draft.devilFruitChoice !== 'ninguna' &&
    draft.devilFruitChoice !== 'descubrir' &&
    !draft.devilFruitName.trim()
  ) {
    errors.devilFruitName = 'Indica el nombre de tu Fruta del Diablo.';
  }
  if (!draft.wantsConscious.trim()) {
    errors.wantsConscious = 'Define qué sueño o meta persigue tu personaje.';
  }
  return errors;
}

export function getProtagonist(chronicle: Chronicle): CharacterSheet | undefined {
  return chronicle.characters.find((c) => c.isProtagonist) ?? chronicle.characters[0];
}

export function buildId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getMissionCounts(missions: MissionEntry[]): {
  active: number;
  atRisk: number;
  completed: number;
  debts: number;
} {
  return missions.reduce(
    (acc, m) => {
      if (m.status === 'activa' || m.status === 'en_riesgo') {
        acc.active += 1;
        if (m.category === 'deuda') acc.debts += 1;
      }
      if (m.status === 'en_riesgo') acc.atRisk += 1;
      if (m.status === 'completada') acc.completed += 1;
      return acc;
    },
    { active: 0, atRisk: 0, completed: 0, debts: 0 },
  );
}

export function ensureChronicleDefaults(chronicle: Chronicle): Chronicle {
  const existingArcs = Array.isArray(chronicle.arcs)
    ? chronicle.arcs.map((a) => normalizeArc(a, chronicle.currentDate))
    : chronicle.currentArc
      ? [normalizeArc(chronicle.currentArc, chronicle.currentDate)]
      : [];
  const activeArc =
    existingArcs.find((a) => a.id === chronicle.activeArcId) ??
    existingArcs.find((a) => a.status === 'activo') ??
    existingArcs[0];

  return {
    ...chronicle,
    arcs: existingArcs,
    activeArcId: activeArc?.id,
    currentArc: activeArc,
    worldPulses: Array.isArray(chronicle.worldPulses) ? chronicle.worldPulses : [],
    hiddenEvents: Array.isArray(chronicle.hiddenEvents) ? chronicle.hiddenEvents : [],
    delayedConsequences: Array.isArray(chronicle.delayedConsequences)
      ? chronicle.delayedConsequences
      : [],
    organizations: Array.isArray(chronicle.organizations) ? chronicle.organizations : [],
    turnsSinceProgress:
      typeof chronicle.turnsSinceProgress === 'number' ? chronicle.turnsSinceProgress : 0,
    processedTurnIds: Array.isArray(chronicle.processedTurnIds)
      ? chronicle.processedTurnIds.slice(-100)
      : [],
    missions: Array.isArray(chronicle.missions) ? chronicle.missions : [],
    rules: {
      canonMode: chronicle.rules?.canonMode ?? 'canon_estricto',
      tone: chronicle.rules?.tone ?? 'canon',
      lethality: chronicle.rules?.lethality ?? 'media',
      powerProgression: chronicle.rules?.powerProgression ?? 'estandar',
      sliceOfLifeFrequency: chronicle.rules?.sliceOfLifeFrequency ?? 'media',
      hiddenAgendaVisibility: chronicle.rules?.hiddenAgendaVisibility ?? 'oculta',
      diceMode: chronicle.rules?.diceMode ?? 'dificiles',
      responseSpeed: chronicle.rules?.responseSpeed ?? 'equilibrado',
      freeMode: chronicle.rules?.freeMode ?? false,
    },
    protagonist: {
      ...chronicle.protagonist,
      devilFruit: {
        ...DEFAULT_DEVIL_FRUIT,
        ...(chronicle.protagonist?.devilFruit ?? {}),
      },
      haki: {
        ...DEFAULT_HAKI,
        ...(chronicle.protagonist?.haki ?? {}),
      },
      techniques: Array.isArray(chronicle.protagonist?.techniques)
        ? chronicle.protagonist.techniques
        : [],
      injuries: Array.isArray(chronicle.protagonist?.injuries)
        ? chronicle.protagonist.injuries
        : [],
      inventory: Array.isArray(chronicle.protagonist?.inventory)
        ? chronicle.protagonist.inventory
        : [],
    },
  };
}

export function applyTurnUpdate(
  chronicle: Chronicle,
  update: TurnUpdatePayload,
  options: {
    advanceMonths: number;
    playerAction: string;
    roll?: DiceRollResult;
    godMode?: boolean;
    turnId?: string;
  },
): Chronicle {
  if (
    options.turnId &&
    Array.isArray(chronicle.processedTurnIds) &&
    chronicle.processedTurnIds.includes(options.turnId)
  ) {
    return chronicle;
  }

  const isGodMode = Boolean(options.godMode || update.isAuthorityOrder);
  const nextDate = advanceDate(chronicle.currentDate, options.advanceMonths);
  const shortDate = formatShortDate(nextDate);
  const delta = update.protagonistDelta;
  const caps = getProgressionCaps(
    chronicle.rules.powerProgression,
    options.advanceMonths,
    update.sceneType,
  );
  const autoConsequences: string[] = [];

  const failedRoll =
    !isGodMode &&
    options.roll &&
    (options.roll.tier === 'Fallo' || options.roll.tier === 'Complicación grave');

  // Attributes
  const nextAttrs: Attributes = { ...chronicle.protagonist.attributes };
  if (isGodMode && delta?.setAttributes) {
    for (const key of Object.keys(delta.setAttributes) as Array<keyof Attributes>) {
      const value = delta.setAttributes[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        const before = nextAttrs[key];
        nextAttrs[key] = Math.max(1, Math.round(value));
        if (nextAttrs[key] !== before) {
          autoConsequences.push(`${ATTRIBUTE_LABELS[key]} = ${nextAttrs[key]}`);
        }
      }
    }
  } else if (delta?.attributeChanges && !failedRoll && (isGodMode || caps.maxAttributeDelta > 0)) {
    for (const key of Object.keys(delta.attributeChanges) as Array<keyof Attributes>) {
      const change = delta.attributeChanges[key];
      if (typeof change === 'number' && change !== 0) {
        const clampedChange = isGodMode
          ? Math.round(change)
          : clamp(Math.round(change), -caps.maxAttributeDelta, caps.maxAttributeDelta);
        const before = nextAttrs[key];
        nextAttrs[key] = Math.max(1, before + clampedChange);
        if (nextAttrs[key] !== before) {
          const diff = nextAttrs[key] - before;
          autoConsequences.push(`${ATTRIBUTE_LABELS[key]} ${diff > 0 ? `+${diff}` : diff}`);
        }
      }
    }
  }

  // Devil Fruit
  const nextFruit: DevilFruitState = { ...chronicle.protagonist.devilFruit };
  if (delta?.devilFruitChanges) {
    const df = delta.devilFruitChanges;
    if (typeof df.hasFruit === 'boolean') nextFruit.hasFruit = df.hasFruit;
    if (df.name !== undefined && df.name.trim()) {
      nextFruit.name = df.name.trim();
      nextFruit.hasFruit = true;
    }
    if (df.type) nextFruit.type = df.type;
    if (df.description) nextFruit.description = df.description;
    if (df.weaknesses) nextFruit.weaknesses = df.weaknesses;
    if (isGodMode && typeof df.setMastery === 'number') {
      nextFruit.mastery = Math.max(0, Math.round(df.setMastery));
    } else if (typeof df.masteryDelta === 'number' && (!failedRoll || isGodMode)) {
      const maxD = isGodMode ? 1000 : caps.maxFruitMasteryDelta;
      nextFruit.mastery = Math.max(0, nextFruit.mastery + clamp(Math.round(df.masteryDelta), -10, maxD));
    }
    if (typeof df.awakened === 'boolean' && (isGodMode || nextFruit.mastery >= 80 || !df.awakened)) {
      if (df.awakened && !nextFruit.awakened) {
        autoConsequences.push(`Despertar alcanzado: ${nextFruit.name || 'Fruta del Diablo'}`);
      }
      nextFruit.awakened = df.awakened;
    }
  }

  // Haki — sin techo máximo (supera 100+ con entrenamiento, combates o Modo Dios)
  const nextHaki: HakiMastery = { ...chronicle.protagonist.haki };
  if (delta?.hakiChanges) {
    const hk = delta.hakiChanges;
    const maxH = isGodMode ? 1000 : failedRoll ? Math.min(2, caps.maxHakiDelta) : caps.maxHakiDelta;
    if (typeof hk.kenbunshokuDelta === 'number') {
      nextHaki.kenbunshoku = Math.max(0, nextHaki.kenbunshoku + clamp(Math.round(hk.kenbunshokuDelta), -5, maxH));
    }
    if (typeof hk.busoshokuDelta === 'number') {
      nextHaki.busoshoku = Math.max(0, nextHaki.busoshoku + clamp(Math.round(hk.busoshokuDelta), -5, maxH));
    }
    if (typeof hk.haoshoku === 'boolean' && (isGodMode || hk.haoshoku)) {
      if (hk.haoshoku && !nextHaki.haoshoku) {
        autoConsequences.push('Haoshoku Haki despertado');
      }
      nextHaki.haoshoku = hk.haoshoku;
    }
    if (typeof hk.haoshokuLevelDelta === 'number' && nextHaki.haoshoku) {
      nextHaki.haoshokuLevel = Math.max(0, nextHaki.haoshokuLevel + clamp(Math.round(hk.haoshokuLevelDelta), -5, maxH));
    }
    if (hk.futureSight && (isGodMode || nextHaki.kenbunshoku >= 70)) nextHaki.futureSight = true;
    if (hk.emission && (isGodMode || nextHaki.busoshoku >= 50)) nextHaki.emission = true;
    if (hk.internalDestruction && (isGodMode || nextHaki.busoshoku >= 75)) nextHaki.internalDestruction = true;
    if (hk.haoshokuCoating && (isGodMode || (nextHaki.haoshoku && nextHaki.haoshokuLevel >= 70))) {
      nextHaki.haoshokuCoating = true;
    }
  }

  // Techniques
  const nextTechniques = [...chronicle.protagonist.techniques];
  if (delta?.techniqueAdd?.length) {
    for (const tech of delta.techniqueAdd) {
      const clean = tech.trim();
      if (clean && !nextTechniques.includes(clean)) {
        nextTechniques.push(clean);
      }
    }
  }

  // Injuries
  let nextInjuries = chronicle.protagonist.injuries
    .map((inj) => {
      if (inj.monthsRemaining === null) return inj;
      return { ...inj, monthsRemaining: inj.monthsRemaining - Math.max(0, options.advanceMonths) };
    })
    .filter((inj) => inj.monthsRemaining === null || inj.monthsRemaining > 0);
  if (delta?.healInjuryNames?.length) {
    const healed = new Set(delta.healInjuryNames.map((n) => n.toLowerCase()));
    nextInjuries = nextInjuries.filter((i) => !healed.has(i.name.toLowerCase()));
  }
  if (delta?.newInjuries?.length) {
    nextInjuries = [
      ...nextInjuries,
      ...delta.newInjuries.map((inj) => ({
        id: buildId('inj'),
        name: inj.name,
        severity: inj.severity,
        effect: inj.effect,
        monthsRemaining: inj.monthsRemaining,
      })),
    ];
  }

  // Inventory
  let nextInventory = [...chronicle.protagonist.inventory];
  if (delta?.inventoryAdd?.length) {
    for (const item of delta.inventoryAdd) {
      const clean = item.trim();
      if (clean && !nextInventory.includes(clean)) nextInventory.push(clean);
    }
  }
  if (delta?.inventoryRemove?.length) {
    const removed = new Set(delta.inventoryRemove.map((i) => i.toLowerCase()));
    nextInventory = nextInventory.filter((i) => !removed.has(i.toLowerCase()));
  }

  // Vitals, Berries & Bounty
  const rawMaxHpDelta = isGodMode
    ? Math.round(delta?.maxHpDelta ?? 0)
    : !failedRoll && typeof delta?.maxHpDelta === 'number'
      ? clamp(Math.round(delta.maxHpDelta), 0, caps.maxHpCapacityDelta)
      : 0;
  const rawMaxStamDelta = isGodMode
    ? Math.round(delta?.maxStaminaDelta ?? 0)
    : !failedRoll && typeof delta?.maxStaminaDelta === 'number'
      ? clamp(Math.round(delta.maxStaminaDelta), 0, caps.maxStaminaCapacityDelta)
      : 0;

  const maxHpCap = isGodMode ? 9999 : 600;
  const maxStamCap = isGodMode ? 9999 : 600;
  const nextMaxHp =
    isGodMode && typeof delta?.setMaxHp === 'number'
      ? clamp(Math.round(delta.setMaxHp), 10, maxHpCap)
      : clamp(chronicle.protagonist.maxHp + rawMaxHpDelta, 20, maxHpCap);
  const nextMaxStamina =
    isGodMode && typeof delta?.setMaxStamina === 'number'
      ? clamp(Math.round(delta.setMaxStamina), 10, maxStamCap)
      : clamp(chronicle.protagonist.maxStamina + rawMaxStamDelta, 10, maxStamCap);
  const nextHp =
    isGodMode && typeof delta?.setHp === 'number'
      ? clamp(Math.round(delta.setHp), 0, nextMaxHp)
      : clamp(chronicle.protagonist.hp + Math.round(delta?.hpDelta ?? 0) + rawMaxHpDelta, 0, nextMaxHp);
  const nextStamina =
    isGodMode && typeof delta?.setStamina === 'number'
      ? clamp(Math.round(delta.setStamina), 0, nextMaxStamina)
      : clamp(
          chronicle.protagonist.stamina + Math.round(delta?.staminaDelta ?? 0) + rawMaxStamDelta,
          0,
          nextMaxStamina,
        );
  const nextBerries =
    isGodMode && typeof delta?.setBerries === 'number'
      ? Math.max(0, Math.round(delta.setBerries))
      : Math.max(0, Math.round(chronicle.protagonist.berries + (delta?.berriesDelta ?? 0)));
  const nextBounty =
    isGodMode && typeof delta?.setBounty === 'number'
      ? Math.max(0, Math.round(delta.setBounty))
      : Math.max(0, Math.round(chronicle.protagonist.bounty + (delta?.bountyDelta ?? 0)));

  if (nextBounty !== chronicle.protagonist.bounty) {
    autoConsequences.push(`Recompensa actualizada: ${formatBounty(nextBounty)}`);
  }

  const nextLocation =
    delta?.location?.trim() || update.location.trim() || chronicle.protagonist.location;
  const nextWanted =
    delta?.wantedStatus ||
    (nextBounty > 0 && chronicle.protagonist.wantedStatus === 'Sin recompensa'
      ? 'Vivo o Muerto'
      : chronicle.protagonist.wantedStatus);

  const nextProtagonist = {
    ...chronicle.protagonist,
    hp: nextHp,
    maxHp: nextMaxHp,
    stamina: nextStamina,
    maxStamina: nextMaxStamina,
    fatigue: clamp(chronicle.protagonist.fatigue + Math.round(delta?.fatigueDelta ?? 0), 0, 100),
    berries: nextBerries,
    bounty: nextBounty,
    wantedStatus: nextWanted,
    alias: delta?.alias?.trim() || chronicle.protagonist.alias,
    crewName: delta?.crewName?.trim() || chronicle.protagonist.crewName,
    shipName: delta?.shipName?.trim() || chronicle.protagonist.shipName,
    seaRegion: delta?.seaRegion?.trim() || chronicle.protagonist.seaRegion,
    reputation: delta?.reputation?.trim() || chronicle.protagonist.reputation,
    location: nextLocation,
    attributes: nextAttrs,
    devilFruit: nextFruit,
    haki: nextHaki,
    techniques: nextTechniques,
    injuries: nextInjuries,
    inventory: nextInventory,
  };

  // Clone characters
  let nextCharacters: CharacterSheet[] = chronicle.characters.map((c) => {
    if (c.isProtagonist) {
      return {
        ...c,
        alias: nextProtagonist.alias || c.alias,
        location: nextLocation,
        status: delta?.status ?? (nextProtagonist.hp <= 0 ? 'Herido grave' : c.status),
        bounty: nextBounty,
        wantedStatus: nextWanted,
        devilFruitName: nextFruit.hasFruit ? nextFruit.name : '',
        devilFruitType: nextFruit.hasFruit ? nextFruit.type : 'Ninguna',
        hakiSummary: getHakiSummary(nextHaki),
        signatureTechnique: nextTechniques[nextTechniques.length - 1] || c.signatureTechnique,
        relationships: c.relationships.map((r) => ({ ...r, history: [...r.history] })),
        arcNotes: [...c.arcNotes],
        memories: c.memories ? [...c.memories] : [],
      };
    }
    return {
      ...c,
      relationships: c.relationships.map((r) => ({ ...r, history: [...r.history] })),
      arcNotes: [...c.arcNotes],
      memories: c.memories ? [...c.memories] : [],
    };
  });

  const protagonist = nextCharacters.find((c) => c.isProtagonist);

  // Add new characters
  if (update.newCharacters?.length) {
    for (const nc of update.newCharacters) {
      if (nextCharacters.some((ex) => ex.name.toLowerCase() === nc.name.toLowerCase())) continue;
      const newId = buildId('char');
      const birthYear = nextDate.year - Math.max(1, Math.round(nc.approxAge || 20));
      const sheet: CharacterSheet = {
        id: newId,
        name: nc.name,
        role: nc.role,
        isProtagonist: false,
        isCrewMember: nc.role === 'Tripulación',
        race: nc.race || 'Humano',
        status: 'Vivo',
        birthYear,
        birthMonth: nextDate.month,
        origin: nc.origin,
        location: nextLocation,
        occupation: nc.occupation || 'Por descubrir',
        bounty: typeof nc.bounty === 'number' ? Math.max(0, Math.round(nc.bounty)) : 0,
        wantedStatus: nc.bounty && nc.bounty > 0 ? 'Vivo o Muerto' : 'Sin recompensa',
        devilFruitName: nc.devilFruitName || '',
        devilFruitType: nc.devilFruitType || 'Ninguna',
        hakiSummary: nc.hakiSummary || 'Desconocido',
        discipline: nc.discipline || 'Por descubrir',
        biography: `Presentado en ${nextLocation} durante ${update.eventTitle}.`,
        wantsConscious: 'Por descubrir en escena.',
        trueNeed: 'Por descubrir en escena.',
        realObstacle: 'Por establecer.',
        imaginedObstacle: 'Por establecer.',
        strengths: [],
        weaknesses: [],
        limits: 'Por revelar.',
        signatureTechnique: nc.signatureTechnique || 'Desconocida',
        relationships: protagonist
          ? [
              {
                targetId: protagonist.id,
                targetName: protagonist.name,
                label: nc.initialRelationLabel || resolveRelationshipLabel(nc.initialRelationScore),
                score: clamp(nc.initialRelationScore, -100, 100),
                history: [
                  {
                    dateLabel: shortDate,
                    delta: nc.initialRelationScore,
                    note: `Primer encuentro en ${nextLocation}.`,
                  },
                ],
              },
            ]
          : [],
        arcNotes: [`Presentado en ${shortDate}: ${update.eventTitle}.`],
        hiddenAgenda: nc.hiddenAgenda || 'Aún por revelar.',
        memories: [],
      };
      nextCharacters.push(sheet);
      if (protagonist) {
        protagonist.relationships.push({
          targetId: newId,
          targetName: nc.name,
          label: nc.initialRelationLabel || resolveRelationshipLabel(nc.initialRelationScore),
          score: clamp(nc.initialRelationScore, -100, 100),
          history: [
            {
              dateLabel: shortDate,
              delta: nc.initialRelationScore,
              note: `Primer encuentro en ${nextLocation}.`,
            },
          ],
        });
      }
    }
  }

  // Relationships
  if (update.relationshipUpdates?.length && protagonist) {
    for (const rel of update.relationshipUpdates) {
      const target = nextCharacters.find(
        (c) =>
          !c.isProtagonist &&
          ((rel.characterId && c.id === rel.characterId) ||
            (rel.characterName && c.name.toLowerCase() === rel.characterName.toLowerCase())),
      );
      if (!target) continue;
      const d = clamp(Math.round(rel.delta), -40, 40);
      let pLink = protagonist.relationships.find((r) => r.targetId === target.id);
      if (!pLink) {
        pLink = {
          targetId: target.id,
          targetName: target.name,
          label: rel.newLabel || resolveRelationshipLabel(d),
          score: d,
          history: [],
        };
        protagonist.relationships.push(pLink);
      } else {
        pLink.score = clamp(pLink.score + d, -100, 100);
        pLink.label = rel.newLabel || resolveRelationshipLabel(pLink.score);
      }
      pLink.history.push({ dateLabel: shortDate, delta: d, note: rel.note });

      let nLink = target.relationships.find((r) => r.targetId === protagonist.id);
      if (!nLink) {
        nLink = {
          targetId: protagonist.id,
          targetName: protagonist.name,
          label: rel.newLabel || resolveRelationshipLabel(d),
          score: d,
          history: [],
        };
        target.relationships.push(nLink);
      } else {
        nLink.score = clamp(nLink.score + d, -100, 100);
        nLink.label = rel.newLabel || resolveRelationshipLabel(nLink.score);
      }
      nLink.history.push({ dateLabel: shortDate, delta: d, note: rel.note });
    }
  }

  // Character arc updates
  if (update.characterArcUpdates?.length) {
    for (const au of update.characterArcUpdates) {
      const char = nextCharacters.find(
        (c) =>
          (au.characterId && c.id === au.characterId) ||
          (au.characterName && c.name.toLowerCase() === au.characterName.toLowerCase()),
      );
      if (!char) continue;
      if (au.arcNote) char.arcNotes.push(`${shortDate}: ${au.arcNote}`);
      if (au.hiddenAgenda) char.hiddenAgenda = au.hiddenAgenda;
      if (au.philosophy) char.philosophy = au.philosophy;
      if (au.strategyNote) char.strategyNote = au.strategyNote;
      if (au.location) char.location = au.location;
      if (au.status) char.status = au.status;
      if (typeof au.isCrewMember === 'boolean') {
        char.isCrewMember = au.isCrewMember;
        if (au.isCrewMember && !char.isProtagonist) char.role = 'Tripulación';
      }
      if (au.crewRole) char.crewRole = au.crewRole;
      if (typeof au.bounty === 'number') char.bounty = Math.max(0, Math.round(au.bounty));
      if (au.memory?.note?.trim()) {
        char.memories = [
          ...(char.memories ?? []),
          { id: buildId('mem'), dateLabel: shortDate, kind: au.memory.kind, note: au.memory.note.trim() },
        ];
      }
    }
  }

  // God Mode NPC buffs / removals
  if (isGodMode && Array.isArray(update.npcStatBuffs)) {
    for (const buff of update.npcStatBuffs) {
      const target = nextCharacters.find(
        (c) =>
          (buff.characterId && c.id === buff.characterId) ||
          (buff.characterName && c.name.toLowerCase() === buff.characterName.toLowerCase()),
      );
      if (!target) continue;
      if (typeof buff.bounty === 'number') target.bounty = Math.max(0, Math.round(buff.bounty));
      if (buff.devilFruitName !== undefined) target.devilFruitName = buff.devilFruitName;
      if (buff.hakiSummary) target.hakiSummary = buff.hakiSummary;
      if (buff.status) target.status = buff.status;
      if (buff.note?.trim()) target.arcNotes.push(`${shortDate} [Autoridad]: ${buff.note.trim()}`);
      autoConsequences.push(`${target.name}: ${buff.note}`);
    }
  }
  if (isGodMode && Array.isArray(update.removeCharacterNames) && update.removeCharacterNames.length > 0) {
    const removeSet = new Set(update.removeCharacterNames.map((n) => n.toLowerCase()));
    nextCharacters = nextCharacters.filter((c) => c.isProtagonist || !removeSet.has(c.name.toLowerCase()));
  }

  // Bible entries
  let nextBible = [...chronicle.bible];
  if (update.revealSecretTitles?.length) {
    const titles = new Set(update.revealSecretTitles.map((t) => t.toLowerCase()));
    nextBible = nextBible.map((entry) =>
      entry.category === 'secreto' && titles.has(entry.title.toLowerCase())
        ? { ...entry, discovered: true, reliability: entry.reliability ?? 'confirmado' }
        : entry,
    );
  }
  if (update.newBibleEntries?.length) {
    for (const entry of update.newBibleEntries) {
      if (nextBible.some((ex) => ex.title.toLowerCase() === entry.title.toLowerCase())) continue;
      nextBible.push({
        id: buildId('bible'),
        category: entry.category,
        title: entry.title,
        content: entry.content,
        establishedAt: nextDate,
        source: 'narrador',
        discovered: entry.category === 'secreto' ? Boolean(entry.discovered) : undefined,
        reliability: entry.reliability ?? (entry.category === 'secreto' ? 'incompleto' : 'confirmado'),
      });
    }
  }

  // Missions
  const nextMissions: MissionEntry[] = Array.isArray(chronicle.missions)
    ? chronicle.missions.map((m) => ({ ...m, progressNotes: [...m.progressNotes] }))
    : [];
  if (update.missionUpdates?.length) {
    for (const mu of update.missionUpdates) {
      const target = nextMissions.find(
        (m) =>
          (mu.missionId && m.id === mu.missionId) ||
          (mu.title && m.title.toLowerCase() === mu.title.toLowerCase()),
      );
      if (!target) continue;
      if (mu.status) target.status = mu.status;
      if (mu.nextStep) target.nextStep = mu.nextStep;
      if (mu.progressNote) target.progressNotes.push(`${shortDate}: ${mu.progressNote}`);
      target.updatedAt = nextDate;
    }
  }
  if (update.newMissions?.length) {
    for (const nm of update.newMissions) {
      if (nextMissions.some((m) => m.title.toLowerCase() === nm.title.toLowerCase())) continue;
      nextMissions.unshift({
        id: buildId('mis'),
        category: nm.category,
        status: 'activa',
        title: nm.title,
        summary: nm.summary,
        issuerOrCreditor: nm.issuerOrCreditor || 'Propio',
        rewardOrCost: nm.rewardOrCost || 'Por definir',
        deadline: nm.deadline,
        nextStep: nm.nextStep,
        progressNotes: [],
        createdAt: nextDate,
        updatedAt: nextDate,
      });
    }
  }

  // World pulses
  const newPulses: WorldPulse[] = Array.isArray(update.worldPulses)
    ? update.worldPulses
        .filter((wp) => wp && wp.headline && wp.detail)
        .map((wp) => ({
          id: buildId('wp'),
          date: nextDate,
          region: wp.region || 'Grand Line',
          headline: wp.headline,
          detail: wp.detail,
          actorNames: Array.isArray(wp.actorNames) ? wp.actorNames : [],
          visibility: wp.visibility || 'rumor',
        }))
    : [];
  const nextWorldPulses = [...(chronicle.worldPulses ?? []), ...newPulses];

  // Hidden events
  const nextHiddenEvents: HiddenWorldEvent[] = (chronicle.hiddenEvents ?? []).map((ev) => ({
    ...ev,
    involvedActors: [...ev.involvedActors],
  }));
  let hiddenIntersected = false;
  if (Array.isArray(update.hiddenEventUpdates)) {
    for (const hu of update.hiddenEventUpdates) {
      const target = nextHiddenEvents.find(
        (ev) =>
          (hu.eventId && ev.id === hu.eventId) ||
          (hu.title && ev.title.toLowerCase() === hu.title.toLowerCase()),
      );
      if (!target) continue;
      if (hu.status) target.status = hu.status;
      if (hu.summary) target.summary = hu.summary;
      if (hu.intersectedPlayer) {
        target.intersectedPlayer = true;
        hiddenIntersected = true;
      }
      if (hu.status === 'resuelto' && !target.resolvedAt) target.resolvedAt = nextDate;
    }
  }
  if (Array.isArray(update.newHiddenEvents)) {
    for (const nh of update.newHiddenEvents) {
      if (!nh?.title?.trim() || !nh?.summary?.trim()) continue;
      if (nextHiddenEvents.some((ev) => ev.title.toLowerCase() === nh.title.trim().toLowerCase())) continue;
      nextHiddenEvents.push({
        id: buildId('hev'),
        title: nh.title.trim(),
        region: nh.region?.trim() || 'Grand Line',
        summary: nh.summary.trim(),
        involvedActors: Array.isArray(nh.involvedActors) ? nh.involvedActors : [],
        status: nh.status || 'latente',
        startedAt: nextDate,
      });
    }
  }

  // Delayed consequences
  const nextDelayed: DelayedConsequence[] = (chronicle.delayedConsequences ?? []).map((dc) => ({ ...dc }));
  let consequenceTriggered = false;
  if (Array.isArray(update.delayedConsequenceUpdates)) {
    for (const du of update.delayedConsequenceUpdates) {
      const target = nextDelayed.find(
        (dc) =>
          (du.consequenceId && dc.id === du.consequenceId) ||
          (du.title && dc.title.toLowerCase() === du.title.toLowerCase()),
      );
      if (!target) continue;
      if (du.status === 'activada' && target.status !== 'activada') consequenceTriggered = true;
      if (du.status) target.status = du.status;
      if (du.resolutionNote) target.resolutionNote = du.resolutionNote;
    }
  }
  if (Array.isArray(update.newDelayedConsequences)) {
    for (const nd of update.newDelayedConsequences) {
      if (!nd?.title?.trim() || !nd?.seedEvent?.trim()) continue;
      if (nextDelayed.some((dc) => dc.title.toLowerCase() === nd.title.trim().toLowerCase())) continue;
      nextDelayed.push({
        id: buildId('dcs'),
        title: nd.title.trim(),
        sourceArc: nd.sourceArc,
        seedEvent: nd.seedEvent.trim(),
        expectedTrigger: nd.expectedTrigger?.trim() || 'Cuando el tiempo o las alianzas maduren.',
        dueDate:
          typeof nd.monthsUntilDue === 'number' && nd.monthsUntilDue > 0
            ? advanceDate(nextDate, nd.monthsUntilDue)
            : undefined,
        status: 'latente',
        createdAt: nextDate,
      });
    }
  }

  // Organizations
  const nextOrgs: OrganizationState[] = (chronicle.organizations ?? []).map((o) => ({
    ...o,
    leaders: [...o.leaders],
  }));
  let orgRepShifted = false;
  if (Array.isArray(update.organizationUpdates)) {
    for (const ou of update.organizationUpdates) {
      const target = nextOrgs.find(
        (o) =>
          (ou.organizationId && o.id === ou.organizationId) ||
          (ou.name && o.name.toLowerCase() === ou.name.toLowerCase()),
      );
      if (!target) continue;
      if (typeof ou.reputationDelta === 'number' && ou.reputationDelta !== 0) {
        const d = clamp(Math.round(ou.reputationDelta), -40, 40);
        target.reputationScore = clamp(target.reputationScore + d, -100, 100);
        target.reputationLabel = ou.reputationLabel?.trim() || resolveOrgReputationLabel(target.reputationScore);
        if (Math.abs(d) >= 8) orgRepShifted = true;
      }
      if (ou.longTermGoal?.trim()) target.longTermGoal = ou.longTermGoal.trim();
      if (ou.note?.trim()) target.lastNote = `${shortDate}: ${ou.note.trim()}`;
    }
  }
  if (Array.isArray(update.newOrganizations)) {
    for (const no of update.newOrganizations) {
      if (!no?.name?.trim()) continue;
      if (nextOrgs.some((o) => o.name.toLowerCase() === no.name.trim().toLowerCase())) continue;
      const rep = clamp(Math.round(no.reputationScore ?? 0), -100, 100);
      nextOrgs.push({
        id: buildId('org'),
        name: no.name.trim(),
        kind: no.kind || 'Original',
        leaders: Array.isArray(no.leaders) ? no.leaders : [],
        ideology: no.ideology || '',
        resources: no.resources || 'Moderados',
        influence: no.influence || 'Regional',
        longTermGoal: no.longTermGoal || '',
        reputationScore: rep,
        reputationLabel: no.reputationLabel?.trim() || resolveOrgReputationLabel(rep),
      });
    }
  }

  // Arcs
  const nextArcs: StoryArc[] = Array.isArray(chronicle.arcs)
    ? chronicle.arcs.map((a) => ({
        ...normalizeArc(a, chronicle.currentDate),
        keyCharacters: [...(a.keyCharacters ?? [])],
        unresolvedThreads: [...(a.unresolvedThreads ?? [])],
        divergenceLog: [...(a.divergenceLog ?? [])],
      }))
    : chronicle.currentArc
      ? [normalizeArc(chronicle.currentArc, chronicle.currentDate)]
      : [];
  let nextActiveArcId =
    chronicle.activeArcId ?? nextArcs.find((a) => a.status === 'activo')?.id ?? nextArcs[0]?.id;

  if (Array.isArray(update.arcUpdates)) {
    for (const au of update.arcUpdates) {
      const target = nextArcs.find(
        (a) =>
          (au.arcId && a.id === au.arcId) ||
          (au.title && a.title.toLowerCase() === au.title.toLowerCase()),
      );
      if (!target) continue;
      if (au.status) target.status = au.status;
      if (au.status === 'concluido' && !target.endedAt) target.endedAt = nextDate;
      if (au.canonStatus) target.canonStatus = au.canonStatus;
      if (au.phase) target.phase = au.phase;
      if (au.centralConflict) target.centralConflict = au.centralConflict;
      if (au.stakes) target.stakes = au.stakes;
      if (au.opposingForce) target.opposingForce = au.opposingForce;
      if (Array.isArray(au.unresolvedThreads)) target.unresolvedThreads = au.unresolvedThreads;
      if (au.outcome) target.outcome = au.outcome;
      if (au.divergenceNote) {
        const line = `${shortDate}: ${au.divergenceNote}`;
        if (!target.divergenceLog.includes(line)) target.divergenceLog.push(line);
        if (target.origin === 'canon' && target.canonStatus === 'En curso') {
          target.canonStatus = 'Desviado';
        }
        autoConsequences.push(`Desvío en «${target.title}»: ${au.divergenceNote}`);
      }
    }
  }
  if (Array.isArray(update.newArcs)) {
    for (const na of update.newArcs) {
      if (!na?.title?.trim()) continue;
      if (nextArcs.some((a) => a.title.toLowerCase() === na.title.trim().toLowerCase())) continue;
      const created = normalizeArc(
        {
          id: buildId('arc'),
          title: na.title.trim(),
          origin: na.origin || 'alternativo',
          status: na.status || 'activo',
          canonStatus: na.origin === 'canon' ? 'En curso' : 'Original',
          arcType: na.arcType || 'Exploración',
          phase: na.phase || 'Planteamiento',
          centralConflict: na.centralConflict || '',
          stakes: na.stakes || '',
          opposingForce: na.opposingForce || '',
          keyCharacters: na.keyCharacters ?? [],
          unresolvedThreads: na.unresolvedThreads ?? [],
          divergenceLog: [],
          startedAt: nextDate,
        },
        nextDate,
      );
      nextArcs.push(created);
      if (!nextActiveArcId) nextActiveArcId = created.id;
    }
  }

  const activeCandidate =
    nextArcs.find((a) => a.id === nextActiveArcId && a.status !== 'concluido') ??
    nextArcs.find((a) => a.status === 'activo') ??
    nextArcs[0];
  nextActiveArcId = activeCandidate?.id;

  const combinedConsequences = [
    ...update.consequencesShown,
    ...autoConsequences.filter((c) => !update.consequencesShown.includes(c)),
  ];

  const sceneId = buildId('scene');
  const nextScene = {
    id: sceneId,
    number: chronicle.scenes.length + 1,
    date: nextDate,
    location: nextLocation,
    sceneType: update.sceneType,
    sceneFormat: update.sceneFormat,
    title: update.sceneTitle,
    playerAction: options.playerAction,
    narrative: update.narrative,
    lines: update.lines,
    worldPulses: newPulses.length > 0 ? newPulses : undefined,
    directorNote: update.directorNote,
    roll: options.roll,
    consequencesShown: combinedConsequences,
    presentCharacterIds: update.presentCharacterIds.length
      ? update.presentCharacterIds
      : nextCharacters.filter((c) => c.location === nextLocation).map((c) => c.id),
    choices: update.choices.map((ch, idx) => ({
      ...ch,
      id: ch.id || `${sceneId}-opt-${idx + 1}`,
    })),
  };

  const nextEvent = {
    id: buildId('evt'),
    date: nextDate,
    sceneType: update.sceneType,
    location: nextLocation,
    title: update.eventTitle,
    summary: update.eventSummary,
    consequences: combinedConsequences,
    involvedCharacterIds: nextScene.presentCharacterIds,
    offscreenNote: update.offscreenNote,
    sceneId,
  };

  const nextRules: SimulationRules =
    isGodMode && update.setRuleOverrides
      ? { ...chronicle.rules, ...update.setRuleOverrides }
      : chronicle.rules;

  const hadRealProgress =
    isGodMode ||
    options.advanceMonths > 0 ||
    update.sceneType === 'Combate' ||
    update.sceneType === 'Clímax' ||
    nextBounty !== chronicle.protagonist.bounty ||
    (update.newCharacters?.length ?? 0) > 0 ||
    (update.newArcs?.length ?? 0) > 0 ||
    (update.arcUpdates?.some((a) => Boolean(a.divergenceNote) || a.status === 'concluido') ?? false) ||
    (update.revealSecretTitles?.length ?? 0) > 0 ||
    (update.missionUpdates?.some((m) => m.status === 'completada' || m.status === 'fallida') ?? false) ||
    hiddenIntersected ||
    consequenceTriggered ||
    orgRepShifted;

  const nextTurnsSinceProgress = hadRealProgress ? 0 : (chronicle.turnsSinceProgress ?? 0) + 1;
  const nextProcessedTurnIds = options.turnId
    ? [...(chronicle.processedTurnIds ?? []), options.turnId].slice(-100)
    : chronicle.processedTurnIds ?? [];

  let resultChronicle: Chronicle = {
    ...chronicle,
    updatedAt: new Date().toISOString(),
    currentDate: nextDate,
    arcs: nextArcs,
    activeArcId: nextActiveArcId,
    currentArc: activeCandidate,
    worldPulses: nextWorldPulses,
    hiddenEvents: nextHiddenEvents,
    delayedConsequences: nextDelayed,
    organizations: nextOrgs,
    turnsSinceProgress: nextTurnsSinceProgress,
    processedTurnIds: nextProcessedTurnIds,
    rules: nextRules,
    protagonist: nextProtagonist,
    characters: nextCharacters,
    missions: nextMissions,
    bible: nextBible,
    timeline: [...chronicle.timeline, nextEvent],
    scenes: [...chronicle.scenes, nextScene],
  };

  // Keep bountyRecords as single source of truth with immutable history
  const bountyChangedEntries: Array<{ characterId: string; newBounty: number; reason: string; wantedCondition?: typeof nextWanted }> = [];
  const prevPc = chronicle.characters.find((c) => c.isProtagonist);
  if (prevPc && nextBounty !== chronicle.protagonist.bounty) {
    bountyChangedEntries.push({
      characterId: prevPc.id,
      newBounty: nextBounty,
      reason: update.eventTitle
        ? `${update.eventTitle}: ${update.eventSummary.slice(0, 140)}`
        : 'Actualización de recompensa tras los sucesos de la travesía.',
      wantedCondition: nextWanted,
    });
  }
  if (update.characterArcUpdates?.length) {
    for (const au of update.characterArcUpdates) {
      if (typeof au.bounty !== 'number') continue;
      const match = nextCharacters.find(
        (c) =>
          (au.characterId && c.id === au.characterId) ||
          (au.characterName && c.name.toLowerCase() === au.characterName.toLowerCase()),
      );
      if (!match || match.isProtagonist) continue;
      const oldChar = chronicle.characters.find((c) => c.id === match.id);
      const safeNew = Math.max(0, Math.round(au.bounty));
      if (!oldChar || oldChar.bounty !== safeNew) {
        bountyChangedEntries.push({
          characterId: match.id,
          newBounty: safeNew,
          reason: au.arcNote || `${update.eventTitle} (${nextLocation}).`,
        });
      }
    }
  }
  if (isGodMode && Array.isArray(update.npcStatBuffs)) {
    for (const buff of update.npcStatBuffs) {
      if (typeof buff.bounty !== 'number') continue;
      const match = nextCharacters.find(
        (c) =>
          (buff.characterId && c.id === buff.characterId) ||
          (buff.characterName && c.name.toLowerCase() === buff.characterName.toLowerCase()),
      );
      if (!match) continue;
      const oldChar = chronicle.characters.find((c) => c.id === match.id);
      const safeNew = Math.max(0, Math.round(buff.bounty));
      if (!oldChar || oldChar.bounty !== safeNew) {
        bountyChangedEntries.push({
          characterId: match.id,
          newBounty: safeNew,
          reason: buff.note || 'Ajuste de recompensa por orden de autoridad.',
        });
      }
    }
  }

  // Register player-caused major events into worldEvents & newspaper when worthy
  const pcBountyChanged = nextBounty !== chronicle.protagonist.bounty;
  const isMajorPlayerEvent =
    pcBountyChanged ||
    update.sceneType === 'Clímax' ||
    (update.sceneType === 'Combate' && !isGodMode) ||
    (update.arcUpdates?.some((a) => Boolean(a.divergenceNote)) ?? false) ||
    (update.characterArcUpdates?.some((a) => a.isCrewMember === true) ?? false);

  let registeredEventId: string | undefined;
  if (isMajorPlayerEvent && update.eventTitle?.trim()) {
    const actorIds = nextScene.presentCharacterIds.filter((id) =>
      nextCharacters.some((c) => c.id === id),
    );
    const actorNames = actorIds
      .map((id) => nextCharacters.find((c) => c.id === id)?.name)
      .filter((n): n is string => Boolean(n));
    const category = pcBountyChanged
      ? 'recompensas'
      : update.sceneType === 'Clímax'
        ? 'piratas'
        : 'rivales';
    const importance =
      nextBounty >= 100_000_000 || (update.arcUpdates?.some((a) => Boolean(a.divergenceNote)) ?? false)
        ? 'mundial'
        : update.sceneType === 'Clímax' || pcBountyChanged
          ? 'regional'
          : 'local';

    const evResult = recordAndProcessWorldEvent(resultChronicle, {
      date: nextDate,
      region: nextProtagonist.seaRegion || 'Grand Line',
      location: nextLocation,
      category,
      importance,
      title: update.eventTitle.trim(),
      summary: update.eventSummary.trim() || update.eventTitle.trim(),
      actorIds,
      actorNames,
      involvesProtagonist: true,
      isPublicWorthy: pcBountyChanged || update.sceneType === 'Clímax' || importance === 'mundial',
      sourceType: 'turno_jugador',
      reliabilityOverride: 'confirmado',
    });
    resultChronicle = evResult.chronicle;
    registeredEventId = evResult.event.id;
  }

  for (const item of bountyChangedEntries) {
    resultChronicle = applyBountyUpdate(resultChronicle, {
      characterId: item.characterId,
      newBounty: item.newBounty,
      reason: item.reason,
      date: nextDate,
      eventId: registeredEventId,
      wantedCondition: item.wantedCondition,
    });
  }

  return syncBountyConsistency(resultChronicle);
}

export function createChronicleFromDraft(draft: CharacterDraft): Chronicle {
  const eraPreset = getTimelinePreset(draft.eraId || 'pre-zarpe');
  const startDate: StoryDate = {
    year: draft.startYear || eraPreset.year || 1522,
    month: clamp(Math.round(draft.startMonth || eraPreset.month || 1), 1, 12),
  };
  const birthYear = startDate.year - Math.round(draft.age);
  const pcId = 'char-pc';
  const shortDate = formatShortDate(startDate);
  const isPostTimeskip = startDate.year >= 1524 || (startDate.year === 1523 && startDate.month >= 10);

  // Devil Fruit — strictly ONLY if the player explicitly chose one!
  const ownsFruit =
    draft.hasDevilFruit &&
    draft.devilFruitChoice !== 'ninguna' &&
    draft.devilFruitChoice !== 'descubrir' &&
    Boolean(draft.devilFruitName.trim());

  const devilFruit: DevilFruitState = ownsFruit
    ? {
        hasFruit: true,
        name: draft.devilFruitName.trim(),
        type: draft.devilFruitType === 'Ninguna' ? 'Paramecia' : draft.devilFruitType,
        mastery: Math.max(0, Math.round(draft.devilFruitMastery || 10)),
        awakened: false,
        knownByProtagonist: true,
        description: draft.devilFruitDesc.trim() || 'Poder aún en exploración.',
        weaknesses:
          draft.devilFruitWeakness.trim() ||
          'Agua del mar, Kairoseki y pérdida de fuerza al sumergirse.',
      }
    : { ...DEFAULT_DEVIL_FRUIT };

  // Haki — strictly what the player configured; sin techo artificial de 100
  const hasConqueror = draft.haoshokuChoice === 'despierto' || draft.haoshokuChoice === 'latente';
  const haki: HakiMastery = {
    kenbunshoku: Math.max(0, Math.round(draft.kenbunshokuLevel || 0)),
    futureSight: Boolean(draft.futureSight && (draft.kenbunshokuLevel || 0) >= 60),
    busoshoku: Math.max(0, Math.round(draft.busoshokuLevel || 0)),
    emission: Boolean(draft.emission && (draft.busoshokuLevel || 0) >= 40),
    internalDestruction: Boolean(draft.internalDestruction && (draft.busoshokuLevel || 0) >= 65),
    haoshoku: hasConqueror,
    haoshokuLevel: hasConqueror
      ? Math.max(
          0,
          Math.round(
            draft.haoshokuLevel || (draft.haoshokuChoice === 'latente' ? 5 : 20),
          ),
        )
      : 0,
    haoshokuCoating: Boolean(
      draft.haoshokuCoating &&
        draft.haoshokuChoice === 'despierto' &&
        (draft.haoshokuLevel || 0) >= 65,
    ),
  };

  // Starting techniques (only explicit fruit/rokushiki techniques chosen by player)
  const initialTechniques: string[] = [];
  if (ownsFruit && draft.devilFruitTechniques?.trim()) {
    for (const t of draft.devilFruitTechniques.split(/[,;\n]/)) {
      const clean = t.trim();
      if (clean && !initialTechniques.includes(clean)) initialTechniques.push(clean);
    }
  }
  if (draft.rokushikiTrained && draft.rokushikiNotes?.trim()) {
    for (const t of draft.rokushikiNotes.split(/[,;\n]/)) {
      const clean = t.trim();
      if (clean && !initialTechniques.includes(clean)) initialTechniques.push(clean);
    }
  }

  const effectiveAffiliationLabel =
    draft.affiliation === 'Otra' && draft.customAffiliation.trim()
      ? draft.customAffiliation.trim()
      : draft.affiliation;
  const effectiveStyle =
    draft.customStyle?.trim() || draft.discipline;

  const startingBounty = Math.max(0, Math.round(draft.startingBounty || 0));
  const startingBerries = Math.max(0, Math.round(draft.startingBerries ?? 25000));
  const realObstacleText =
    draft.realObstacle.trim() ||
    (draft.canonRelationships.some((r) => r.relationKind === 'enemigos')
      ? 'Una rivalidad o cuenta pendiente abierta antes de zarpar.'
      : 'Reunir recursos, aliados e información para abrirse camino en los mares.');
  const trueNeedText =
    draft.trueNeed.trim() || 'Descubrir hasta dónde llegan sus principios cuando el mar lo ponga a prueba.';
  const imaginedObstacleText =
    draft.imaginedObstacle.trim() || 'Por revelarse a través de sus propias decisiones en escena.';

  const fullBioParts = [
    draft.biography.trim() ||
      `Originario de ${draft.origin.trim()}${
        draft.birthplace.trim() && draft.birthplace.trim() !== draft.origin.trim()
          ? ` (nacido en ${draft.birthplace.trim()})`
          : ''
      }.`,
    draft.parents.trim() ? `Padres: ${draft.parents.trim()}.` : '',
    draft.familyAndSiblings.trim() ? `Familiares / hermanos: ${draft.familyAndSiblings.trim()}.` : '',
    draft.motivation.trim() ? `Motivación: ${draft.motivation.trim()}.` : '',
  ].filter(Boolean);

  const protagonistSheet: CharacterSheet = {
    id: pcId,
    name: draft.name.trim(),
    alias: draft.alias.trim() || undefined,
    role: 'Protagonista',
    isProtagonist: true,
    race: draft.race.trim() || 'Humano',
    status: 'Vivo',
    birthYear,
    birthMonth: startDate.month,
    origin: draft.origin.trim(),
    location: draft.origin.trim(),
    occupation: draft.occupation.trim() || effectiveAffiliationLabel,
    bounty: startingBounty,
    wantedStatus: startingBounty > 0 ? 'Vivo o Muerto' : 'Sin recompensa',
    devilFruitName: devilFruit.hasFruit ? devilFruit.name : '',
    devilFruitType: devilFruit.hasFruit ? devilFruit.type : 'Ninguna',
    hakiSummary: getHakiSummary(haki),
    discipline: draft.rokushikiTrained ? `${effectiveStyle} · Rokushiki` : effectiveStyle,
    biography: fullBioParts.join(' '),
    wantsConscious: draft.wantsConscious.trim(),
    trueNeed: trueNeedText,
    realObstacle: realObstacleText,
    imaginedObstacle: imaginedObstacleText,
    strengths: draft.strengthNote.trim() ? [draft.strengthNote.trim()] : [],
    weaknesses: draft.weaknessNote.trim() ? [draft.weaknessNote.trim()] : [],
    limits: devilFruit.hasFruit
      ? devilFruit.weaknesses
      : draft.devilFruitChoice === 'descubrir'
        ? 'Sin Fruta del Diablo todavía (abierto a descubrir una en la aventura).'
        : 'Sin Fruta del Diablo; depende de su entrenamiento, ingenio y equipo.',
    signatureTechnique: initialTechniques[0] || 'Por desarrollar',
    relationships: [],
    arcNotes: [`Punto de partida en ${draft.origin.trim()} (${draft.eraLabel}).`],
    hiddenAgenda: 'Definido exclusivamente por las decisiones del jugador.',
    philosophy: draft.moralRedLines.trim()
      ? `Jamás haría: ${draft.moralRedLines.trim()}`
      : undefined,
    psychology: {
      temperament: draft.personality.trim() || 'Por definir en escena.',
      values: draft.motivation.trim() || draft.wantsConscious.trim(),
      insecurities: imaginedObstacleText,
      moralLimits: draft.moralRedLines.trim() || 'No fijados explícitamente aún.',
      socialStyle:
        draft.companionSetup === 'solo'
          ? 'Inicia su travesía en solitario.'
          : draft.companionSetup === 'tripulacion'
            ? `Navega con tripulación propia${draft.crewName.trim() ? ` (${draft.crewName.trim()})` : ''}.`
            : 'Inicia acompañado por aliados de confianza.',
    },
  };

  // Build ONLY the canon characters explicitly configured by the player — zero invented relations!
  const canonCharacters: CharacterSheet[] = [];
  for (const rel of draft.canonRelationships ?? []) {
    if (rel.relationKind === 'no_se_conocen' && !rel.knowsPersonally && !rel.details.trim()) {
      continue;
    }
    const catalogItem = CANON_CHARACTER_CATALOG.find(
      (c) => c.id === rel.canonId || c.name.toLowerCase() === rel.canonName.toLowerCase(),
    );

    const scoreByKind: Record<string, number> = {
      no_se_conocen: 0,
      amigos: 50,
      rivales: 5,
      enemigos: -55,
      familiares: 45,
      companeros: 60,
      deuda_historia: 15,
      personalizada: 10,
    };
    const score = rel.knowsPersonally ? (scoreByKind[rel.relationKind] ?? 0) : 0;
    const relationLabel =
      rel.relationKind === 'personalizada' && rel.customRelation.trim()
        ? rel.customRelation.trim()
        : rel.knowsPersonally
          ? CANON_RELATION_LABELS[rel.relationKind]
          : `Solo lo conoce de oídas (${CANON_RELATION_LABELS[rel.relationKind]})`;
    const detailNote = [
      rel.knowsPersonally ? 'Se conocen personalmente.' : 'Solo sabe de su existencia (sin encuentro previo).',
      rel.details.trim(),
    ]
      .filter(Boolean)
      .join(' ');

    const charId = catalogItem?.id ?? buildId('canon');
    const roleFromRelation: CharacterRole =
      rel.relationKind === 'familiares'
        ? 'Familia'
        : rel.relationKind === 'enemigos'
          ? 'Antagonista'
          : rel.relationKind === 'rivales'
            ? 'Rival'
            : rel.relationKind === 'amigos' || rel.relationKind === 'companeros'
              ? 'Aliado'
              : catalogItem?.defaultRole ?? 'Neutral';

    const charSheet: CharacterSheet = {
      id: charId,
      name: catalogItem?.name ?? rel.canonName,
      role: roleFromRelation,
      isProtagonist: false,
      race: catalogItem?.race ?? 'Humano',
      status:
        isPostTimeskip && catalogItem?.noteIfDeceasedPostMarineford && draft.canonMode === 'canon_estricto'
          ? 'Fallecido'
          : 'Vivo',
      birthYear: catalogItem?.birthYear ?? startDate.year - 22,
      birthMonth: catalogItem?.birthMonth ?? 1,
      origin: catalogItem?.origin ?? 'Desconocido',
      location: catalogItem
        ? getCanonCharacterLocationForPhase(catalogItem, eraPreset.phase)
        : 'En algún lugar de los mares',
      occupation: catalogItem?.group ?? 'Personaje canon',
      bounty: catalogItem ? (isPostTimeskip ? catalogItem.bountyPost : catalogItem.bountyPre) : 0,
      wantedStatus:
        catalogItem && (isPostTimeskip ? catalogItem.bountyPost : catalogItem.bountyPre) > 0
          ? 'Vivo o Muerto'
          : 'Sin recompensa',
      devilFruitName: catalogItem?.devilFruitName ?? '',
      devilFruitType: catalogItem?.devilFruitType ?? 'Ninguna',
      hakiSummary: catalogItem
        ? isPostTimeskip
          ? catalogItem.hakiPost
          : catalogItem.hakiPre
        : 'Por revelar',
      discipline: catalogItem?.discipline ?? 'Por descubrir',
      biography: `Vínculo fijado por el jugador al inicio: ${relationLabel}. ${detailNote}`,
      wantsConscious: catalogItem?.wants ?? 'Por descubrir en escena.',
      trueNeed: catalogItem?.need ?? 'Por descubrir en escena.',
      realObstacle: 'Su propio camino en los mares.',
      imaginedObstacle: 'Por descubrir.',
      strengths: [],
      weaknesses: [],
      limits: 'Sujeto a las reglas canónicas de la época.',
      signatureTechnique: catalogItem?.signatureTechnique ?? 'Por descubrir',
      relationships: [
        {
          targetId: pcId,
          targetName: protagonistSheet.name,
          label: relationLabel,
          score,
          history: [{ dateLabel: shortDate, delta: score, note: detailNote }],
        },
      ],
      arcNotes: [`Configurado en la creación: ${relationLabel}.`],
      hiddenAgenda: 'Sigue su propia agenda acorde a la cronología actual.',
      memories: rel.details.trim()
        ? [{ id: buildId('mem'), dateLabel: shortDate, kind: 'conversacion', note: rel.details.trim() }]
        : [],
    };
    canonCharacters.push(charSheet);
    protagonistSheet.relationships.push({
      targetId: charId,
      targetName: charSheet.name,
      label: relationLabel,
      score,
      history: [{ dateLabel: shortDate, delta: score, note: detailNote }],
    });
  }

  const initialArc: StoryArc = {
    id: buildId('arc'),
    title: `La salida desde ${draft.origin.trim()}`,
    origin: 'personal',
    status: 'activo',
    canonStatus: 'Original',
    arcType: 'Navegación',
    phase: 'Planteamiento',
    centralConflict: `Avanzar desde ${draft.origin.trim()} hacia su sueño mientras enfrenta: ${realObstacleText}`,
    stakes: draft.wantsConscious.trim(),
    opposingForce: 'Piratas, la Marina y los intereses propios de la época.',
    keyCharacters: [draft.name.trim()],
    unresolvedThreads: [realObstacleText],
    divergenceLog: [],
    startedAt: startDate,
  };

  // Build Bible entries that permanently anchor Module 14 player decisions
  const bibleEntries: Chronicle['bible'] = [
    {
      id: buildId('bible'),
      category: 'ambientacion',
      title: 'Era y modalidad de canon',
      content: `Crónica iniciada en ${draft.eraLabel} (${draft.seaRegion}). Modalidad: ${
        draft.canonMode === 'canon_estricto' ? 'Canon estricto' : 'Universo alternativo'
      }.`,
      establishedAt: startDate,
      source: 'jugador',
      reliability: 'confirmado',
    },
    {
      id: buildId('bible'),
      category: 'nota_jugador',
      title: 'Carta de identidad y límites del protagonista',
      content: [
        `Afiliación: ${effectiveAffiliationLabel} (${
          draft.companionSetup === 'solo'
            ? 'comienza solo'
            : draft.companionSetup === 'tripulacion'
              ? 'comienza con tripulación'
              : 'comienza con compañeros'
        }).`,
        draft.companionNotes.trim() ? `Acompañantes iniciales: ${draft.companionNotes.trim()}.` : '',
        draft.parents.trim() ? `Padres: ${draft.parents.trim()}.` : 'Padres: no especificados.',
        draft.familyAndSiblings.trim()
          ? `Hermanos / familia: ${draft.familyAndSiblings.trim()}.`
          : '',
        draft.personality.trim() ? `Personalidad: ${draft.personality.trim()}.` : '',
        draft.motivation.trim() ? `Motivación: ${draft.motivation.trim()}.` : '',
        draft.moralRedLines.trim() ? `Límites morales (jamás haría): ${draft.moralRedLines.trim()}.` : '',
        `Nivel inicial elegido: ${draft.powerTier}${
          draft.powerTierNote.trim() ? ` (${draft.powerTierNote.trim()})` : ''
        }.`,
        draft.devilFruitChoice === 'descubrir'
          ? 'Fruta del Diablo: NO tiene al iniciar, pero desea descubrir una durante la aventura.'
          : !ownsFruit
            ? 'Fruta del Diablo: NO tiene ninguna al iniciar.'
            : `Fruta del Diablo elegida: ${devilFruit.name} (${devilFruit.type}, dominio ${devilFruit.mastery}%).`,
      ]
        .filter(Boolean)
        .join(' '),
      establishedAt: startDate,
      source: 'jugador',
      reliability: 'confirmado',
    },
    {
      id: buildId('bible'),
      category: 'nota_jugador',
      title: 'Preferencias de aventura',
      content: `Conocer a los Sombrero de Paja: ${draft.adventurePrefs.meetStrawHats}. Formar tripulación propia: ${
        draft.adventurePrefs.formOwnCrew ? 'Sí' : 'No'
      }. Protagonismo canon: ${draft.adventurePrefs.canonProminence}. Pesos → Exploración ${
        draft.adventurePrefs.focusWeights.exploracion
      }/5, Combates ${draft.adventurePrefs.focusWeights.combates}/5, Política ${
        draft.adventurePrefs.focusWeights.politica
      }/5, Relaciones ${draft.adventurePrefs.focusWeights.relaciones}/5. Mundo especialmente peligroso: ${
        draft.adventurePrefs.dangerousWorld ? 'Sí' : 'No'
      }. Consecuencias permanentes: ${draft.adventurePrefs.permanentConsequences ? 'Sí' : 'No'}.`,
      establishedAt: startDate,
      source: 'jugador',
      reliability: 'confirmado',
    },
    {
      id: buildId('bible'),
      category: 'reglas',
      title: 'Reglas de los mares',
      content:
        'Las Frutas del Diablo otorgan habilidades extraordinarias pero anulan la capacidad de nadar y debilitan al contacto con el mar o el Kairoseki. El Haki exige entrenamiento real y voluntad inquebrantable.',
      establishedAt: startDate,
      source: 'canon',
      reliability: 'confirmado',
    },
  ];

  const answeredFollowUps = (draft.dynamicAnswers ?? []).filter((a) => a.answer.trim());
  if (answeredFollowUps.length > 0) {
    bibleEntries.push({
      id: buildId('bible'),
      category: 'nota_jugador',
      title: 'Respuestas de trasfondo profundo',
      content: answeredFollowUps
        .map((a) => `[${a.contextTag}] ${a.question} → ${a.answer.trim()}`)
        .join(' | '),
      establishedAt: startDate,
      source: 'jugador',
      reliability: 'confirmado',
    });
  }

  const openingSceneId = buildId('scene');
  const maxHp = 60 + draft.attributes.resistencia * 4;
  const maxStamina = 50 + draft.attributes.voluntad * 4;

  const companionOpeningLine =
    draft.companionSetup === 'solo'
      ? 'Llevás lo indispensable para empezar en solitario.'
      : draft.companionNotes.trim()
        ? `A tu lado están quienes elegiste para esta etapa: ${draft.companionNotes.trim()}.`
        : draft.companionSetup === 'tripulacion'
          ? `Tu tripulación${draft.crewName.trim() ? `, ${draft.crewName.trim()},` : ''} aguarda tu primera orden junto al muelle.`
          : 'Tus compañeros aguardan cerca mientras definís el próximo movimiento.';

  return {
    id: buildId('run'),
    title: `${draft.name.trim()} — Bitácora del Gran Azul`,
    eraLabel: draft.eraLabel,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    currentDate: startDate,
    currentArc: initialArc,
    arcs: [initialArc],
    activeArcId: initialArc.id,
    worldPulses: [
      {
        id: buildId('wp'),
        date: startDate,
        region: draft.seaRegion || 'East Blue',
        headline: 'Noticias del Periódico Mundial',
        detail: `${eraPreset.summary}`,
        actorNames: [],
        visibility: 'publico',
      },
    ],
    hiddenEvents: [
      {
        id: buildId('hev'),
        title: 'Movimiento silencioso en la región',
        region: draft.seaRegion || 'East Blue',
        summary: 'Las patrullas locales y los comerciantes del puerto observan cualquier movimiento inusual.',
        involvedActors: [],
        status: 'latente',
        startedAt: startDate,
      },
    ],
    delayedConsequences: [],
    organizations: [
      {
        id: 'org-marina',
        name: 'Marina',
        kind: 'Marina',
        leaders: ['Sengoku', 'Garp', 'Akainu', 'Aokiji', 'Kizaru'],
        ideology: 'Justicia y orden en los mares bajo el Gobierno Mundial.',
        resources: 'Acorazados, Den Den Mushi, Kairoseki y Almirantes.',
        influence: 'Mundial',
        longTermGoal: 'Mantener a raya la Gran Era de los Piratas.',
        reputationScore: draft.affiliation === 'Marina' ? 15 : startingBounty > 0 ? -25 : 0,
        reputationLabel:
          draft.affiliation === 'Marina'
            ? 'Recluta / Oficial'
            : startingBounty > 0
              ? 'Bajo vigilancia'
              : 'Desconocido',
      },
      {
        id: 'org-rev',
        name: 'Ejército Revolucionario',
        kind: 'Revolucionarios',
        leaders: ['Monkey D. Dragon'],
        ideology: 'Derrocar el dominio de los Tenryuubito.',
        resources: 'Redes clandestinas y bases secretas.',
        influence: 'Mundial (oculta)',
        longTermGoal: 'Liberar naciones oprimidas por el Gobierno Mundial.',
        reputationScore: draft.affiliation === 'Revolucionario' ? 25 : 0,
        reputationLabel: draft.affiliation === 'Revolucionario' ? 'Miembro' : 'Desconocido',
      },
    ],
    turnsSinceProgress: 0,
    processedTurnIds: [],
    adventurePreferences: { ...draft.adventurePrefs },
    creationProfile: {
      birthplace: draft.birthplace.trim() || undefined,
      parents: draft.parents.trim() || undefined,
      familyAndSiblings: draft.familyAndSiblings.trim() || undefined,
      personality: draft.personality.trim() || undefined,
      motivation: draft.motivation.trim() || undefined,
      moralRedLines: draft.moralRedLines.trim() || undefined,
      companionSetup: draft.companionSetup,
      companionNotes: draft.companionNotes.trim() || undefined,
      devilFruitChoice: draft.devilFruitChoice,
      powerTier: draft.powerTier,
      powerTierNote: draft.powerTierNote.trim() || undefined,
      rokushikiTrained: draft.rokushikiTrained,
      rokushikiNotes: draft.rokushikiNotes.trim() || undefined,
      dynamicAnswers: answeredFollowUps,
    },
    protagonist: {
      hp: maxHp,
      maxHp,
      stamina: maxStamina,
      maxStamina,
      fatigue: 0,
      berries: startingBerries,
      bounty: startingBounty,
      wantedStatus: startingBounty > 0 ? 'Vivo o Muerto' : 'Sin recompensa',
      alias: draft.alias.trim(),
      affiliation: draft.affiliation,
      crewName:
        draft.crewName.trim() ||
        (draft.companionSetup === 'solo' ? 'Sin tripulación' : 'Por nombrar'),
      shipName: draft.shipName.trim() || 'Sin barco',
      reputation:
        startingBounty > 0
          ? `Conocido (${formatBounty(startingBounty)})`
          : 'Desconocido en los mares',
      seaRegion: draft.seaRegion || 'East Blue',
      location: draft.origin.trim(),
      discipline: draft.discipline,
      attributes: { ...draft.attributes },
      devilFruit,
      haki,
      techniques: initialTechniques,
      injuries: [],
      inventory: ['Carta náutica regional', 'Ropa de viaje resistente', 'Bolsa de cuero'],
    },
    characters: [protagonistSheet, ...canonCharacters],
    missions: [
      {
        id: buildId('mis'),
        category: 'objetivo',
        status: 'activa',
        title: 'Primer paso en alta mar',
        summary: draft.wantsConscious.trim(),
        issuerOrCreditor: 'Propio',
        rewardOrCost: 'Libertad y rumbo propio',
        nextStep: 'Explorar el lugar, conseguir información o tomar la primera decisión.',
        progressNotes: [],
        createdAt: startDate,
        updatedAt: startDate,
      },
    ],
    bible: bibleEntries,
    timeline: [
      {
        id: buildId('evt'),
        date: startDate,
        sceneType: 'Cotidiana',
        location: draft.origin.trim(),
        title: `Comienza la travesía de ${draft.name.trim()}`,
        summary: `En ${draft.origin.trim()} (${draft.eraLabel}), ${draft.name.trim()} inicia su historia como ${effectiveAffiliationLabel}.`,
        consequences: ['Inicio del viaje'],
        involvedCharacterIds: [pcId],
        sceneId: openingSceneId,
      },
    ],
    scenes: [
      {
        id: openingSceneId,
        number: 1,
        date: startDate,
        location: draft.origin.trim(),
        sceneType: 'Cotidiana',
        sceneFormat: 'prosa_cinematografica',
        title: `Viento nuevo sobre ${draft.origin.trim()}`,
        narrative: [
          `La brisa salada golpea ${draft.origin.trim()} mientras las gaviotas sobrevuelan el horizonte de ${draft.seaRegion}. ${eraPreset.summary}`,
          `A tus ${Math.round(draft.age)} años, como ${effectiveAffiliationLabel}, perseguís una meta clara: ${draft.wantsConscious.trim()} ${companionOpeningLine}${
            devilFruit.hasFruit
              ? ` Tu ${devilFruit.name} late como una promesa peligrosa bajo la piel.`
              : ''
          }`,
        ],
        directorNote: {
          focus: 'Iniciar exactamente desde la identidad, cronología y límites definidos por el jugador.',
          tension: draft.adventurePrefs.dangerousWorld ? 'Moderada; el peligro acecha desde el primer día.' : 'Baja pero con promesa de conflicto inmediato.',
          stakes: 'Dar el primer paso sin imponer relaciones ni poderes no elegidos.',
        },
        consequencesShown: ['Inicio fiel a la ficha del jugador'],
        presentCharacterIds: [pcId],
        choices: [
          {
            id: `${openingSceneId}-c1`,
            label: 'Recorrer la taberna o el puerto en busca de rumores del Periódico Mundial.',
            intent: 'Social',
            risk: 'Bajo',
            attribute: 'carisma',
            advanceMonths: 0,
            requiresRoll: false,
          },
          {
            id: `${openingSceneId}-c2`,
            label: 'Inspeccionar los muelles para conseguir trabajo, información o un primer encargo.',
            intent: 'Exploración',
            risk: 'Moderado',
            attribute: 'percepcion',
            advanceMonths: 0,
            requiresRoll: true,
          },
          {
            id: `${openingSceneId}-c3`,
            label: 'Dedicar un mes a entrenar tus fundamentos antes de dar el siguiente salto.',
            intent: 'Entrenamiento',
            risk: 'Bajo',
            attribute: 'resistencia',
            advanceMonths: 1,
            requiresRoll: true,
          },
        ],
      },
    ],
    rules: {
      canonMode: draft.canonMode,
      tone: 'canon',
      lethality: draft.adventurePrefs.permanentConsequences ? 'alta' : 'media',
      powerProgression: 'estandar',
      sliceOfLifeFrequency:
        draft.adventurePrefs.focusWeights.relaciones >= 4 ? 'alta' : 'media',
      hiddenAgendaVisibility: 'oculta',
      diceMode: 'dificiles',
      responseSpeed: 'equilibrado',
    },
  };
}

export function serializeChronicle(chronicle: Chronicle): string {
  return JSON.stringify(chronicle, null, 2);
}

export function parseImportedChronicle(rawJson: string): Chronicle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('El archivo no contiene un JSON válido.');
  }
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !('protagonist' in parsed) ||
    !('characters' in parsed) ||
    !('scenes' in parsed)
  ) {
    throw new Error('El archivo no tiene la estructura de una crónica de Bitácora del Gran Azul.');
  }
  return migrateChronicle(ensureChronicleDefaults(parsed as Chronicle));
}
