import type {
  CharacterSheet,
  Chronicle,
  DirectorEvent,
  DirectorEventType,
  DirectorState,
  EventImportance,
  NewsCategory,
  StoryDate,
} from './types';
import { ISLANDS, findIsland } from './islands';
import { recordAndProcessWorldEvent } from './livingWorld';
import { formatBountyShort } from './bountySystem';
import { buildEncounterPromptContext } from './encounters';
import { canFightLethally } from './worldRelations';
import { buildCrewPromptContext } from './crewSystem';
import { buildIslandMapPromptContext } from './islandMap';
import { buildRivalsPromptContext } from './rivals';
import { buildSurprisesPromptContext } from './surprises';
import { buildPacingPromptContext } from './narrativePacing';
import { buildExecutionsPromptContext } from './executions';
import { buildRomancePromptContext } from './romance';

export const DIRECTOR_EVENT_LABELS: Record<DirectorEventType, string> = {
  encuentro_casual: 'Encuentro casual',
  aparicion_inesperada: 'Aparición inesperada',
  conflicto_npc: 'Conflicto entre NPC',
  llegada_tripulacion: 'Llegada de tripulación',
  operacion_marina: 'Operación de la Marina',
  descubrimiento: 'Descubrimiento',
  rumor: 'Rumor del puerto',
  reclutamiento: 'Oportunidad de reclutamiento',
  conflicto_local: 'Conflicto local',
  evento_mundial: 'Acontecimiento mundial',
  encuentro_rival: 'Encuentro con rival',
  evento_historico: 'Gran acontecimiento histórico',
};

export interface DirectorContextSnapshot {
  location: string;
  islandName: string;
  islandMarine: 'ninguna' | 'baja' | 'alta';
  islandIdentity: string;
  presentCharacters: CharacterSheet[];
  nearbyNotableCharacters: CharacterSheet[];
  rivalCharacters: CharacterSheet[];
  pendingActiveEvents: DirectorEvent[];
  pendingDelayedConsequences: number;
  marineActivity: number; // 0..100
  pirateYonkoActivity: number; // 0..100
  organizationGoals: string[];
  recentNewsHeadlines: string[];
  worldDay: number;
  turnsOnCurrentIsland: number;
  islandHeat: number;
  recentSignatures: Array<{ signature: string; type: DirectorEventType; day: number }>;
}

export interface DirectorRunOptions {
  daysElapsed?: number;
  trigger: 'turn' | 'explore' | 'travel' | 'days' | 'timeskip';
  random?: () => number;
  forceEvent?: boolean;
  preferredType?: DirectorEventType;
}

export interface DirectorRunResult {
  chronicle: Chronicle;
  triggeredEvents: DirectorEvent[];
  escalatedEvents: DirectorEvent[];
  note: string;
}

const MAX_ACTIVE_EVENTS = 5;
const MAX_RESOLVED_EVENTS = 40;
const MAX_RECENT_SIGNATURES = 40;
const SIGNATURE_COOLDOWN_DAYS = 14;
const TYPE_COOLDOWN_DAYS = 5;

export function ensureDirectorState(chronicle: Chronicle): DirectorState {
  const prev = chronicle.worldDirector;
  const fallbackIsland = findIsland(chronicle.protagonist.location)?.name ?? chronicle.protagonist.location;
  if (!prev) {
    return {
      worldDay: 1,
      islandHeat: 15,
      turnsOnCurrentIsland: 0,
      lastIsland: fallbackIsland,
      recentSignatures: [],
      activeEvents: [],
      resolvedEvents: [],
    };
  }
  return {
    worldDay: Number.isFinite(prev.worldDay) && prev.worldDay >= 1 ? Math.round(prev.worldDay) : 1,
    islandHeat: Number.isFinite(prev.islandHeat) ? Math.max(0, Math.min(100, Math.round(prev.islandHeat))) : 15,
    turnsOnCurrentIsland:
      Number.isFinite(prev.turnsOnCurrentIsland) && prev.turnsOnCurrentIsland >= 0
        ? Math.round(prev.turnsOnCurrentIsland)
        : 0,
    lastIsland: prev.lastIsland || fallbackIsland,
    recentSignatures: Array.isArray(prev.recentSignatures) ? prev.recentSignatures.slice(-MAX_RECENT_SIGNATURES) : [],
    activeEvents: Array.isArray(prev.activeEvents) ? prev.activeEvents.slice(0, MAX_ACTIVE_EVENTS) : [],
    resolvedEvents: Array.isArray(prev.resolvedEvents) ? prev.resolvedEvents.slice(-MAX_RESOLVED_EVENTS) : [],
    lastCombatSummary: prev.lastCombatSummary,
    lastTickNote: prev.lastTickNote,
    notorietyStreak: typeof prev.notorietyStreak === 'number' ? Math.max(0, Math.round(prev.notorietyStreak)) : 0,
    bestNotorietyStreak:
      typeof prev.bestNotorietyStreak === 'number' ? Math.max(0, Math.round(prev.bestNotorietyStreak)) : 0,
    streakLastDay: prev.streakLastDay,
    extraEditionAlert: prev.extraEditionAlert,
    lastCombatKey: prev.lastCombatKey,
    activeEncounter: prev.activeEncounter,
    recentEncounterSignatures: Array.isArray(prev.recentEncounterSignatures)
      ? prev.recentEncounterSignatures.slice(-30)
      : [],
    resolvedEncounters: Array.isArray(prev.resolvedEncounters) ? prev.resolvedEncounters.slice(-25) : [],
    crewEvents: Array.isArray(prev.crewEvents) ? prev.crewEvents.slice(-30) : [],
    islandMap: prev.islandMap && typeof prev.islandMap === 'object' ? prev.islandMap : undefined,
    mapRotationDay: typeof prev.mapRotationDay === 'number' ? prev.mapRotationDay : undefined,
    surpriseEvents: Array.isArray(prev.surpriseEvents) ? prev.surpriseEvents.slice(-18) : [],
    recentSurpriseSignatures: Array.isArray(prev.recentSurpriseSignatures)
      ? prev.recentSurpriseSignatures.slice(-35)
      : [],
    lastSurpriseDay: typeof prev.lastSurpriseDay === 'number' ? prev.lastSurpriseDay : undefined,
    pacingState: prev.pacingState,
    executions: Array.isArray(prev.executions) ? prev.executions.slice(-12) : [],
  };
}

/** Analiza las 12 señales del mundo antes de seleccionar cualquier evento. */
export function analyzeWorldContext(chronicle: Chronicle): DirectorContextSnapshot {
  const state = ensureDirectorState(chronicle);
  const location = chronicle.protagonist.location || 'Loguetown';
  const island = findIsland(location);
  const islandName = island?.name ?? location;
  const islandLower = islandName.toLowerCase();

  const livingOthers = chronicle.characters.filter((c) => !c.isProtagonist && c.status === 'Vivo');
  const presentCharacters = livingOthers.filter((c) =>
    c.location.toLowerCase().includes(islandLower),
  );
  const nearbyNotableCharacters = livingOthers.filter(
    (c) =>
      !c.location.toLowerCase().includes(islandLower) &&
      (c.isYonko || c.bounty >= 50_000_000 || c.role === 'Rival' || c.role === 'Marina / Gobierno'),
  );
  const rivalCharacters = livingOthers.filter(
    (c) => c.role === 'Rival' || c.role === 'Antagonista' || (c.memories ?? []).some((m) => m.kind === 'derrota' || m.kind === 'humillacion'),
  );

  const marineBonus = island?.marine === 'alta' ? 40 : island?.marine === 'baja' ? 20 : 5;
  const marineActivity = Math.min(
    100,
    marineBonus +
      Math.round(state.islandHeat * 0.45) +
      (chronicle.protagonist.bounty >= 30_000_000 ? 18 : 0),
  );

  const yonkoCount = (chronicle.yonkoSeats ?? []).length;
  const pirateYonkoActivity = Math.min(
    100,
    30 + yonkoCount * 10 + (chronicle.newspaperArticles ?? []).slice(-6).filter((a) => a.category === 'yonko' || a.category === 'piratas').length * 8,
  );

  return {
    location,
    islandName,
    islandMarine: island?.marine ?? 'ninguna',
    islandIdentity: island?.identity ?? 'isla poco cartografiada',
    presentCharacters,
    nearbyNotableCharacters,
    rivalCharacters,
    pendingActiveEvents: state.activeEvents,
    pendingDelayedConsequences: (chronicle.delayedConsequences ?? []).filter((d) => d.status !== 'resuelta').length,
    marineActivity,
    pirateYonkoActivity,
    organizationGoals: (chronicle.organizations ?? []).slice(0, 6).map((o) => `${o.name}: ${o.longTermGoal}`),
    recentNewsHeadlines: (chronicle.newspaperArticles ?? []).slice(-6).map((a) => a.headline),
    worldDay: state.worldDay,
    turnsOnCurrentIsland: state.turnsOnCurrentIsland,
    islandHeat: state.islandHeat,
    recentSignatures: state.recentSignatures,
  };
}

function isOnCooldown(
  signature: string,
  type: DirectorEventType,
  day: number,
  recent: DirectorState['recentSignatures'],
): boolean {
  for (const rec of recent) {
    const delta = Math.abs(day - rec.day);
    if (rec.signature === signature && delta < SIGNATURE_COOLDOWN_DAYS) return true;
    if (rec.type === type && delta < TYPE_COOLDOWN_DAYS) return true;
  }
  return false;
}

/** Valida un evento candidato antes de mutar el estado de la partida. */
export function validateDirectorEvent(ev: DirectorEvent, chronicle: Chronicle): boolean {
  if (!ev || !ev.id || !ev.signature || !ev.title.trim() || !ev.summary.trim() || !ev.location.trim()) {
    return false;
  }
  if (!(ev.type in DIRECTOR_EVENT_LABELS)) return false;
  if (!Number.isFinite(ev.priorityScore) || ev.priorityScore <= 0) return false;
  // Ningún personaje fallecido o capturado puede protagonizar un evento activo del Director
  for (const id of ev.actorIds) {
    const ch = chronicle.characters.find((x) => x.id === id);
    if (!ch || ch.status === 'Fallecido' || ch.status === 'Capturado') return false;
  }
  const state = ensureDirectorState(chronicle);
  if (state.activeEvents.some((a) => a.signature === ev.signature || a.id === ev.id)) return false;
  if (isOnCooldown(ev.signature, ev.type, state.worldDay, state.recentSignatures)) return false;
  return true;
}

function pickOne<T>(items: T[], rng: () => number): T | undefined {
  if (!items.length) return undefined;
  return items[Math.floor(rng() * items.length) % items.length];
}

function makeDirId(prefix = 'dir'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function mapTypeToCategory(type: DirectorEventType): NewsCategory {
  switch (type) {
    case 'operacion_marina':
      return 'marina';
    case 'evento_historico':
      return 'yonko';
    case 'evento_mundial':
      return 'gobierno';
    case 'encuentro_rival':
    case 'conflicto_npc':
      return 'rivales';
    case 'llegada_tripulacion':
      return 'piratas';
    case 'conflicto_local':
      return 'reinos';
    default:
      return 'original';
  }
}

function mapTypeToImportance(type: DirectorEventType): EventImportance {
  if (type === 'evento_historico') return 'historico';
  if (type === 'evento_mundial') return 'mundial';
  if (type === 'operacion_marina' || type === 'conflicto_npc' || type === 'llegada_tripulacion') return 'regional';
  if (type === 'encuentro_rival' || type === 'conflicto_local') return 'local';
  return 'menor';
}

function buildCandidateEvents(
  chronicle: Chronicle,
  ctx: DirectorContextSnapshot,
  rng: () => number,
): DirectorEvent[] {
  const candidates: DirectorEvent[] = [];
  const date: StoryDate = { ...chronicle.currentDate };
  const heroName = chronicle.characters.find((c) => c.isProtagonist)?.name || 'el protagonista';
  const day = ctx.worldDay;
  const islandDef = findIsland(ctx.islandName);
  const otherIslands = ISLANDS.filter((i) => i.name.toLowerCase() !== ctx.islandName.toLowerCase());
  const remoteIsland = pickOne(otherIslands, rng)?.name ?? 'Sabaody';

  const localNpc = pickOne(ctx.presentCharacters.filter((c) => !c.isCrewMember), rng);
  const localCrewCandidate = pickOne(
    ctx.presentCharacters.filter((c) => !c.isCrewMember && c.role !== 'Antagonista' && c.role !== 'Marina / Gobierno'),
    rng,
  );
  const rival = pickOne(ctx.rivalCharacters.filter((c) => !c.isCrewMember), rng);
  const distantPirates = ctx.nearbyNotableCharacters.filter((c) => c.role !== 'Marina / Gobierno' && !c.isCrewMember);
  const distantA = pickOne(distantPirates, rng);
  const distantB = pickOne(distantPirates.filter((c) => c.id !== distantA?.id), rng);
  const marineActor = pickOne(
    chronicle.characters.filter((c) => c.status === 'Vivo' && c.role === 'Marina / Gobierno'),
    rng,
  );
  const yonkoActor = pickOne(
    (chronicle.yonkoSeats ?? [])
      .map((id) => chronicle.characters.find((c) => c.id === id && c.status === 'Vivo'))
      .filter((c): c is CharacterSheet => Boolean(c)),
    rng,
  );
  const hiddenOrg = pickOne(chronicle.organizations ?? [], rng);

  // 1. encuentro_casual
  if (localNpc) {
    const sig = `encuentro_casual:${localNpc.id}:${ctx.islandName}`;
    candidates.push({
      id: makeDirId('ec'),
      signature: sig,
      type: 'encuentro_casual',
      title: `Cruce casual con ${localNpc.name} en ${ctx.islandName}`,
      summary: `Mientras recorre ${ctx.islandName}, ${heroName} ve a ${localNpc.name} negociando suministros cerca del muelle.`,
      motivation: localNpc.wantsConscious || 'Atender sus propios asuntos en la isla.',
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      location: ctx.islandName,
      date,
      dayStamp: day,
      priorityScore: 34 + (ctx.turnsOnCurrentIsland >= 2 ? 12 : 0),
      visibility: 'publico',
      involvesProtagonist: false,
      actorIds: [localNpc.id],
      actorNames: [localNpc.name],
      status: 'activo',
      turnsRemaining: 2,
      escalationNote: `${localNpc.name} terminará sus compras y seguirá su ruta.`,
      ignoredOutcome: `${localNpc.name} abandonó el muelle tras cerrar su trato sin esperar a nadie.`,
      suggestedAction: `Acercarte a conversar con ${localNpc.name} sobre sus planes en ${ctx.islandName}.`,
    });
  }

  // 2. aparicion_inesperada (can be distant or local unexpected arrival)
  const surprise = pickOne(ctx.nearbyNotableCharacters.filter((c) => !c.isYonko && !c.isCrewMember), rng);
  if (surprise) {
    const sig = `aparicion_inesperada:${surprise.id}`;
    candidates.push({
      id: makeDirId('ai'),
      signature: sig,
      type: 'aparicion_inesperada',
      title: `Silueta inesperada: ${surprise.name} atraca sin aviso`,
      summary: `Una pequeña embarcación con el emblema de ${surprise.name} entra al puerto de ${ctx.islandName} en medio de la neblina.`,
      motivation: surprise.wantsConscious || 'Buscar un respiro o un contacto secreto.',
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      location: ctx.islandName,
      date,
      dayStamp: day,
      priorityScore: 42 + (ctx.islandHeat >= 35 ? 14 : 0),
      visibility: 'publico',
      involvesProtagonist: false,
      actorIds: [surprise.id],
      actorNames: [surprise.name],
      status: 'activo',
      turnsRemaining: 2,
      escalationNote: `${surprise.name} no permanecerá anclado demasiado tiempo.`,
      ignoredOutcome: `${surprise.name} partió al caer la noche dejando rumores en las tabernas.`,
      suggestedAction: `Investigar qué trajo a ${surprise.name} hasta ${ctx.islandName}.`,
    });
  }

  // 3. conflicto_npc (off-island so the world lives outside the protagonist!)
  if (distantA && distantB && canFightLethally(chronicle, distantA, distantB)) {
    const sig = `conflicto_npc:${[distantA.id, distantB.id].sort().join('-')}`;
    candidates.push({
      id: makeDirId('cn'),
      signature: sig,
      type: 'conflicto_npc',
      title: `Tensión armada entre ${distantA.name} y ${distantB.name} en ${remoteIsland}`,
      summary: `Dos facciones chocan en los muelles de ${remoteIsland}: ${distantA.name} disputa un territorio y una pista clave frente a ${distantB.name}.`,
      motivation: `${distantA.name}: ${distantA.wantsConscious || 'expandir su influencia'}.`,
      region: 'Grand Line',
      location: remoteIsland,
      date,
      dayStamp: day,
      priorityScore: 48 + Math.round(ctx.pirateYonkoActivity * 0.25),
      visibility: 'rumor',
      involvesProtagonist: false,
      actorIds: [distantA.id, distantB.id],
      actorNames: [distantA.name, distantB.name],
      status: 'activo',
      turnsRemaining: 2,
      escalationNote: 'Si nadie interviene, el choque estallará y saldrá en el periódico.',
      ignoredOutcome: `${distantA.name} y ${distantB.name} se batieron en ${remoteIsland}; los ecos del combate sacudieron la región.`,
      suggestedAction: `Preguntar en el puerto por el choque entre ${distantA.name} y ${distantB.name} en ${remoteIsland}.`,
    });
  }

  // 4. llegada_tripulacion
  if (distantA) {
    const targetIsland = rng() < 0.55 ? remoteIsland : ctx.islandName;
    const sig = `llegada_tripulacion:${distantA.id}:${targetIsland}`;
    candidates.push({
      id: makeDirId('lt'),
      signature: sig,
      type: 'llegada_tripulacion',
      title: `Llega la flota de ${distantA.name} a ${targetIsland}`,
      summary: `Velas desconocidas aparecen en el horizonte de ${targetIsland}: la tripulación de ${distantA.name} busca abastecimiento y noticias de Grand Line.`,
      motivation: distantA.wantsConscious || 'Reponer provisiones y vigilar rivales.',
      region: 'Grand Line',
      location: targetIsland,
      date,
      dayStamp: day,
      priorityScore: 38 + (targetIsland === ctx.islandName ? 10 : 6),
      visibility: 'publico',
      involvesProtagonist: false,
      actorIds: [distantA.id],
      actorNames: [distantA.name],
      status: 'activo',
      turnsRemaining: 2,
      escalationNote: 'Los marineros locales observan con cautela sus movimientos.',
      ignoredOutcome: `La tripulación de ${distantA.name} reabasteció su nave en ${targetIsland} y zarpó dejando deudas en la taberna.`,
      suggestedAction: `Averiguar las intenciones de la tripulación de ${distantA.name}.`,
    });
  }

  // 5. operacion_marina
  if (marineActor) {
    const opLoc = ctx.islandHeat >= 40 ? ctx.islandName : remoteIsland;
    const sig = `operacion_marina:${marineActor.id}:${opLoc}`;
    candidates.push({
      id: makeDirId('om'),
      signature: sig,
      type: 'operacion_marina',
      title: `Despliegue naval de ${marineActor.name} en ${opLoc}`,
      summary: `Acorazados de la Marina estrechan el control sobre los puertos de ${opLoc}. ${marineActor.name} exige revisar toda embarcación que haya cruzado el último mes.`,
      motivation: marineActor.wantsConscious || 'Contener la actividad pirata y hacer cumplir la ley.',
      region: opLoc === ctx.islandName ? chronicle.protagonist.seaRegion || 'Grand Line' : 'Grand Line',
      location: opLoc,
      date,
      dayStamp: day,
      priorityScore: 30 + Math.round(ctx.marineActivity * 0.55),
      visibility: 'publico',
      involvesProtagonist: false,
      actorIds: [marineActor.id],
      actorNames: [marineActor.name],
      status: 'activo',
      turnsRemaining: 2,
      escalationNote: 'El cerco se apretará si la calma no vuelve pronto.',
      ignoredOutcome: `${marineActor.name} impuso un bloqueo temporal en ${opLoc} e interrogó a comerciantes locales.`,
      suggestedAction: `Observar el movimiento de la flota de ${marineActor.name} o buscar una ruta alternativa.`,
    });
  }

  // 6. descubrimiento
  const undiscovered = islandDef?.places.filter(
    (p, idx) => idx >= 2 && !(chronicle.discovered ?? []).includes(`${islandDef.name}:${p}`),
  );
  if (undiscovered && undiscovered.length > 0) {
    const spot = undiscovered[0];
    const sig = `descubrimiento:${ctx.islandName}:${spot}`;
    candidates.push({
      id: makeDirId('ds'),
      signature: sig,
      type: 'descubrimiento',
      title: `Rastro oculto hacia ${spot}`,
      summary: `Un mapa rasgado y las marcas en un muro viejo sugieren un camino poco conocido hacia ${spot} dentro de ${ctx.islandName}.`,
      motivation: 'El terreno esconde secretos de navegantes anteriores.',
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      location: ctx.islandName,
      date,
      dayStamp: day,
      priorityScore: 36 + ctx.turnsOnCurrentIsland * 10,
      visibility: 'publico',
      involvesProtagonist: false,
      actorIds: [],
      actorNames: [],
      status: 'activo',
      turnsRemaining: 3,
      escalationNote: 'Otros buscadores podrían encontrarlo si esperas demasiado.',
      ignoredOutcome: `El acceso a ${spot} quedó cubierto de nuevo por la marea y un grupo local reclamó el botín menor.`,
      suggestedAction: `Explorar el rastro que conduce a ${spot} en ${ctx.islandName}.`,
    });
  }

  // 7. rumor (can spawn an occult/hidden hook or tavern clue)
  const hiddenRoll = rng() < 0.35;
  const rumorTarget = remoteIsland;
  const sigRumor = `rumor:${rumorTarget}:${hiddenOrg?.id ?? 'mar'}`;
  candidates.push({
    id: makeDirId('rm'),
    signature: sigRumor,
    type: 'rumor',
    title: hiddenRoll
      ? `Movimiento clandestino en ${rumorTarget}`
      : `Murmullos en la taberna sobre ${rumorTarget}`,
    summary: hiddenRoll
      ? `Agentes vinculados a ${hiddenOrg?.name ?? 'una facción desconocida'} operan fuera de la vista pública en ${rumorTarget}.`
      : `Marineros borrachos cuentan que en ${rumorTarget} apareció un comprador dispuesto a pagar millones por información antigua.`,
    motivation: hiddenOrg?.longTermGoal || 'Mover piezas sin atraer a la Marina.',
    region: 'Grand Line',
    location: rumorTarget,
    date,
    dayStamp: day,
    priorityScore: 28 + Math.round(ctx.pendingDelayedConsequences * 6) + (ctx.turnsOnCurrentIsland >= 1 ? 8 : 0),
    visibility: hiddenRoll ? 'oculto' : 'rumor',
    involvesProtagonist: false,
    actorIds: [],
    actorNames: hiddenOrg ? [hiddenOrg.name] : [],
    status: hiddenRoll ? 'oculto' : 'activo',
    turnsRemaining: 3,
    escalationNote: 'Con los días podría confirmarse como un incidente real.',
    ignoredOutcome: `El asunto en ${rumorTarget} maduró en las sombras antes de que nadie lo verificara.`,
    suggestedAction: `Tirar del hilo del rumor sobre ${rumorTarget} en las tabernas locales.`,
  });

  // 8. reclutamiento
  if (localCrewCandidate) {
    const sig = `reclutamiento:${localCrewCandidate.id}`;
    candidates.push({
      id: makeDirId('rc'),
      signature: sig,
      type: 'reclutamiento',
      title: `${localCrewCandidate.name} busca un barco con rumbo firme`,
      summary: `${localCrewCandidate.name} (${localCrewCandidate.occupation}) parece estar harto de esperar en ${ctx.islandName} y escucha ofertas de tripulaciones audaces.`,
      motivation: localCrewCandidate.wantsConscious || 'Zarpar hacia un objetivo más grande.',
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      location: ctx.islandName,
      date,
      dayStamp: day,
      priorityScore: 32 + (chronicle.characters.filter((c) => c.isCrewMember).length < 4 ? 16 : 0),
      visibility: 'publico',
      involvesProtagonist: false,
      actorIds: [localCrewCandidate.id],
      actorNames: [localCrewCandidate.name],
      status: 'activo',
      turnsRemaining: 2,
      escalationNote: 'Otra banda podría ofrecerle puesto antes que vos.',
      ignoredOutcome: `${localCrewCandidate.name} aceptó embarcarse con una goleta mercante y zarpó de ${ctx.islandName}.`,
      suggestedAction: `Proponerle una conversación o una prueba a ${localCrewCandidate.name} para sumarse a la tripulación.`,
    });
  }

  // 9. conflicto_local
  const localFlavor = islandDef?.events[(day + ctx.turnsOnCurrentIsland) % (islandDef.events.length || 1)] ?? 'disputa en los muelles';
  const sigLocal = `conflicto_local:${ctx.islandName}:${localFlavor}`;
  candidates.push({
    id: makeDirId('cl'),
    signature: sigLocal,
    type: 'conflicto_local',
    title: `Estalla tensión en ${ctx.islandName}: ${localFlavor}`,
    summary: `Los vecinos y mercaderes de ${ctx.islandName} discuten acaloradamente por «${localFlavor}». Nadie busca obligarte a pelear, pero el ambiente se caldea.`,
    motivation: 'La población local defiende sus intereses y seguridad.',
    region: chronicle.protagonist.seaRegion || 'Grand Line',
    location: ctx.islandName,
    date,
    dayStamp: day,
    priorityScore: 35 + ctx.turnsOnCurrentIsland * 8 + Math.round(ctx.islandHeat * 0.2),
    visibility: 'publico',
    involvesProtagonist: false,
    actorIds: [],
    actorNames: [],
    status: 'activo',
    turnsRemaining: 2,
    escalationNote: 'El conflicto seguirá su curso incluso si nadie interviene.',
    ignoredOutcome: `El incidente («${localFlavor}») se resolvió entre las facciones locales de ${ctx.islandName}, dejando a varios puertos en alerta.`,
    suggestedAction: `Acercarte a ver qué ocurre con «${localFlavor}» en ${ctx.islandName}.`,
  });

  // 10. evento_mundial (outside protagonist)
  if (hiddenOrg) {
    const sig = `evento_mundial:${hiddenOrg.id}:${remoteIsland}`;
    candidates.push({
      id: makeDirId('em'),
      signature: sig,
      type: 'evento_mundial',
      title: `Maniobra de ${hiddenOrg.name} sacude ${remoteIsland}`,
      summary: `Fuentes portuarias reportan que ${hiddenOrg.name} ejecutó una operación estratégica en ${remoteIsland} alineada con sus objetivos de largo plazo.`,
      motivation: hiddenOrg.longTermGoal,
      region: 'Grand Line',
      location: remoteIsland,
      date,
      dayStamp: day,
      priorityScore: 38 + Math.round(ctx.pirateYonkoActivity * 0.35),
      visibility: 'rumor',
      involvesProtagonist: false,
      actorIds: [],
      actorNames: [hiddenOrg.name],
      status: 'activo',
      turnsRemaining: 2,
      escalationNote: 'El impacto político no tardará en aparecer en el periódico.',
      ignoredOutcome: `La maniobra de ${hiddenOrg.name} en ${remoteIsland} se consumó con eco en los despachos internacionales.`,
      suggestedAction: `Leer las noticias y evaluar cómo afecta el movimiento de ${hiddenOrg.name} a tu ruta.`,
    });
  }

  // 11. encuentro_rival
  if (rival) {
    const rivalLoc = findIsland(rival.location)?.name ?? ctx.islandName;
    const isHere = rivalLoc.toLowerCase() === ctx.islandName.toLowerCase();
    const bountyNote = rival.bounty > 0 ? ` (${formatBountyShort(rival.bounty)})` : '';
    const sig = `encuentro_rival:${rival.id}:${rivalLoc}`;
    candidates.push({
      id: makeDirId('er'),
      signature: sig,
      type: 'encuentro_rival',
      title: isHere
        ? `Tu rival ${rival.name}${bountyNote} ronda ${ctx.islandName}`
        : `Noticias de tu rival ${rival.name} en ${rivalLoc}`,
      summary: isHere
        ? `${rival.name} se deja ver sin ocultarse en ${ctx.islandName}. No necesariamente busca pelea hoy, pero la rivalidad en el aire es innegable.`
        : `${rival.name} fue visto ganando notoriedad en ${rivalLoc}, avanzando rápido en sus propios objetivos.`,
      motivation: rival.wantsConscious || 'Superar a la nueva generación y hacerse un nombre.',
      region: 'Grand Line',
      location: rivalLoc,
      date,
      dayStamp: day,
      priorityScore: 44 + (isHere ? 14 : 6) + (ctx.islandHeat >= 30 ? 8 : 0),
      visibility: 'publico',
      involvesProtagonist: false,
      actorIds: [rival.id],
      actorNames: [rival.name],
      status: 'activo',
      turnsRemaining: 2,
      escalationNote: `${rival.name} continuará su travesía te cruces o no con él.`,
      ignoredOutcome: `${rival.name} cerró un negocio clave en ${rivalLoc} y elevó su fama en los muelles.`,
      suggestedAction: isHere
        ? `Plantarte frente a ${rival.name} y medir qué tramaba en ${ctx.islandName}.`
        : `Seguir la pista de los movimientos de ${rival.name} en ${rivalLoc}.`,
    });
  }

  // 12. evento_historico (rare high-priority world event)
  if (yonkoActor && ctx.pirateYonkoActivity >= 55) {
    const sig = `evento_historico:${yonkoActor.id}:${date.year}-${date.month}`;
    candidates.push({
      id: makeDirId('eh'),
      signature: sig,
      type: 'evento_historico',
      title: `Gran movimiento imperial de ${yonkoActor.name}`,
      summary: `Las corrientes del Nuevo Mundo se agitan: informes de inteligencia aseguran que ${yonkoActor.name} reunió a sus capitanes para una declaración que cambiará el equilibrio de poder.`,
      motivation: yonkoActor.wantsConscious || 'Defender su trono y redefinir el equilibrio de los mares.',
      region: 'Nuevo Mundo',
      location: 'Nuevo Mundo',
      date,
      dayStamp: day,
      priorityScore: day >= 10 || ctx.islandHeat >= 50 ? 62 : 24,
      visibility: 'rumor',
      involvesProtagonist: false,
      actorIds: [yonkoActor.id],
      actorNames: [yonkoActor.name],
      status: 'activo',
      turnsRemaining: 3,
      escalationNote: 'Un acontecimiento así puede alterar portadas enteras del Diario Económico Mundial.',
      ignoredOutcome: `El decreto de ${yonkoActor.name} en el Nuevo Mundo puso en alerta máxima a la Marina y a las bandas rivales.`,
      suggestedAction: `Buscar un ejemplar del periódico para conocer el anuncio de ${yonkoActor.name}.`,
    });
  }

  return candidates;
}

function finalizeIgnoredOrExpiredEvent(
  chronicle: Chronicle,
  ev: DirectorEvent,
  reason: 'ignorado' | 'resuelto',
): Chronicle {
  const outcomeText =
    ev.ignoredOutcome ||
    ev.escalationNote ||
    `El acontecimiento «${ev.title}» siguió su curso en ${ev.location} sin tu intervención.`;

  const resolved: DirectorEvent = {
    ...ev,
    status: reason,
    turnsRemaining: 0,
    consequenceSummary: outcomeText,
  };

  let next = chronicle;
  const shouldPublish =
    ev.visibility !== 'oculto' &&
    ['operacion_marina', 'conflicto_npc', 'evento_mundial', 'evento_historico', 'llegada_tripulacion'].includes(ev.type);

  if (shouldPublish) {
    const pub = recordAndProcessWorldEvent(next, {
      date: { ...next.currentDate },
      region: ev.region,
      location: ev.location,
      category: mapTypeToCategory(ev.type),
      importance: mapTypeToImportance(ev.type),
      title: ev.title,
      summary: outcomeText,
      actorIds: ev.actorIds,
      actorNames: ev.actorNames,
      involvesProtagonist: ev.involvesProtagonist,
      isPublicWorthy: true,
      sourceType: 'simulacion_mundo',
      reliabilityOverride: ev.visibility === 'rumor' ? 'rumor' : 'confirmado',
    });
    next = pub.chronicle;
    resolved.worldEventId = pub.event.id;
  }

  // Persist short memory on involved named characters so future meetings reflect it
  if (ev.actorIds.length > 0) {
    const dateLabel = `Año ${next.currentDate.year} · Mes ${next.currentDate.month}`;
    next = {
      ...next,
      characters: next.characters.map((ch) => {
        if (!ev.actorIds.includes(ch.id)) return ch;
        return {
          ...ch,
          memories: [
            ...(ch.memories ?? []),
            {
              id: `mem-${ev.id}-${ch.id}`,
              dateLabel,
              kind: 'conversacion' as const,
              note: outcomeText,
            },
          ].slice(-20),
        };
      }),
    };
  }

  // Mirror secret/hidden events cleanly into chronicle.hiddenEvents
  if (ev.visibility === 'oculto') {
    const already = (next.hiddenEvents ?? []).some((h) => h.id === `hd-${ev.id}`);
    if (!already) {
      next = {
        ...next,
        hiddenEvents: [
          ...(next.hiddenEvents ?? []),
          {
            id: `hd-${ev.id}`,
            title: ev.title,
            region: ev.region,
            summary: outcomeText,
            involvedActors: ev.actorNames,
            status: 'en_curso' as const,
            startedAt: ev.date,
          },
        ].slice(-12),
      };
    }
  }

  const prevState = ensureDirectorState(next);
  const heatBump = ev.type === 'operacion_marina' || ev.type === 'conflicto_local' ? 4 : 2;
  return {
    ...next,
    worldDirector: {
      ...prevState,
      islandHeat: Math.min(100, prevState.islandHeat + heatBump),
      activeEvents: prevState.activeEvents.filter((a) => a.id !== ev.id),
      resolvedEvents: [...prevState.resolvedEvents, resolved].slice(-MAX_RESOLVED_EVENTS),
      lastTickNote: `${resolved.title}: ${outcomeText}`,
    },
  };
}

/**
 * Ejecuta un ciclo autónomo del Director del Mundo (0 llamadas a Gemini).
 * Separa estrictamente la selección y validación del evento de su presentación narrativa.
 */
export function runWorldDirector(chronicle: Chronicle, options: DirectorRunOptions): DirectorRunResult {
  const rng = options.random ?? Math.random;
  const days = Math.max(0, Math.min(30, Math.round(options.daysElapsed ?? (options.trigger === 'days' ? 3 : options.trigger === 'timeskip' ? 14 : 1))));
  const state = ensureDirectorState(chronicle);
  const currentIsland = findIsland(chronicle.protagonist.location)?.name ?? chronicle.protagonist.location;
  const changedIsland = currentIsland.toLowerCase() !== state.lastIsland.toLowerCase();

  const nextDay = state.worldDay + days;
  const nextTurnsOnIsland = changedIsland
    ? 0
    : options.trigger === 'explore' || options.trigger === 'turn'
      ? state.turnsOnCurrentIsland + 1
      : state.turnsOnCurrentIsland;
  const heatDecay = changedIsland ? 12 : Math.floor(days / 2) * 2;
  const nextHeat = Math.max(5, Math.min(100, state.islandHeat - heatDecay));
  // Punto 3: La racha de notoriedad se enfría si pasan más de 10 días sin combates/hazañas
  const streakExpired =
    (state.notorietyStreak ?? 0) > 0 &&
    typeof state.streakLastDay === 'number' &&
    nextDay - state.streakLastDay >= 10;
  const nextStreak = streakExpired ? 0 : state.notorietyStreak ?? 0;

  let next: Chronicle = {
    ...chronicle,
    worldDirector: {
      ...state,
      worldDay: nextDay,
      lastIsland: currentIsland,
      turnsOnCurrentIsland: nextTurnsOnIsland,
      islandHeat: nextHeat,
      notorietyStreak: nextStreak,
    },
  };

  // Step 1: Progress existing active events (player ignoring them causes real world evolution!)
  const escalatedEvents: DirectorEvent[] = [];
  const remainingActive: DirectorEvent[] = [];
  const toResolve: DirectorEvent[] = [];
  const decrement = Math.max(1, Math.ceil(days / 2));

  for (const ev of ensureDirectorState(next).activeEvents) {
    if (ev.attended) {
      remainingActive.push(ev);
      continue;
    }
    const left = ev.turnsRemaining - decrement;
    if (left <= 0) {
      toResolve.push(ev);
    } else {
      const updated: DirectorEvent = {
        ...ev,
        turnsRemaining: left,
        status: ev.visibility === 'oculto' ? 'oculto' : 'escalando',
      };
      remainingActive.push(updated);
      escalatedEvents.push(updated);
    }
  }

  next = {
    ...next,
    worldDirector: {
      ...ensureDirectorState(next),
      activeEvents: remainingActive,
    },
  };

  for (const expired of toResolve) {
    next = finalizeIgnoredOrExpiredEvent(next, expired, 'ignorado');
  }

  // Step 2: Decide whether a new event should fire (never spam absurdly!)
  const activeCount = ensureDirectorState(next).activeEvents.length;
  const ctx = analyzeWorldContext(next);
  const triggerChance = options.forceEvent
    ? 1
    : options.trigger === 'days'
      ? 0.92
      : options.trigger === 'timeskip'
        ? 1
        : options.trigger === 'explore'
          ? 0.72
          : options.trigger === 'travel'
            ? 0.78
            : 0.42;

  const triggeredEvents: DirectorEvent[] = [];
  const maxNew = options.trigger === 'days' && days >= 5 ? 2 : options.trigger === 'timeskip' ? 2 : 1;

  if (activeCount < MAX_ACTIVE_EVENTS && rng() <= triggerChance) {
    let candidates = buildCandidateEvents(next, ctx, rng).filter((ev) => validateDirectorEvent(ev, next));
    if (options.preferredType) {
      const matched = candidates.filter((ev) => ev.type === options.preferredType);
      if (matched.length > 0) candidates = matched;
    }
    // Sort strictly by contextual priorityScore (+ tiny deterministic variance)
    candidates.sort((a, b) => b.priorityScore + rng() * 6 - (a.priorityScore + rng() * 6));

    for (const chosen of candidates) {
      if (triggeredEvents.length >= maxNew) break;
      if (ensureDirectorState(next).activeEvents.length >= MAX_ACTIVE_EVENTS) break;
      if (!validateDirectorEvent(chosen, next)) continue;

      const cur = ensureDirectorState(next);
      // Mirror hidden event immediately to hiddenEvents (never exposed as public card!)
      if (chosen.visibility === 'oculto') {
        next = {
          ...next,
          hiddenEvents: [
            ...(next.hiddenEvents ?? []),
            {
              id: `hd-${chosen.id}`,
              title: chosen.title,
              region: chosen.region,
              summary: chosen.summary,
              involvedActors: chosen.actorNames,
              status: 'latente' as const,
              startedAt: chosen.date,
            },
          ].slice(-12),
        };
      }

      // Immediately publish big global/historic news events so the world feels explosive
      let worldEventId: string | undefined;
      if (chosen.visibility !== 'oculto' && (chosen.type === 'evento_historico' || chosen.type === 'evento_mundial')) {
        const pub = recordAndProcessWorldEvent(next, {
          date: chosen.date,
          region: chosen.region,
          location: chosen.location,
          category: mapTypeToCategory(chosen.type),
          importance: mapTypeToImportance(chosen.type),
          title: chosen.title,
          summary: chosen.summary,
          actorIds: chosen.actorIds,
          actorNames: chosen.actorNames,
          involvesProtagonist: chosen.involvesProtagonist,
          isPublicWorthy: true,
          sourceType: 'simulacion_mundo',
          reliabilityOverride: chosen.visibility === 'rumor' ? 'rumor' : 'confirmado',
        });
        next = pub.chronicle;
        worldEventId = pub.event.id;
      }

      const savedEvent: DirectorEvent = { ...chosen, worldEventId };
      // Punto 3: Si se dispara un evento mundial o histórico, levantar alerta de Edición Extra
      const nextExtra =
        chosen.visibility !== 'oculto' &&
        (chosen.type === 'evento_historico' || chosen.type === 'evento_mundial')
          ? {
              id: `extra-${savedEvent.id}`,
              eventId: worldEventId,
              headline: savedEvent.title,
              subtitle: savedEvent.summary,
              createdAtDay: cur.worldDay,
              dismissed: false,
            }
          : cur.extraEditionAlert;
      next = {
        ...next,
        worldDirector: {
          ...cur,
          activeEvents: [...cur.activeEvents, savedEvent].slice(0, MAX_ACTIVE_EVENTS),
          recentSignatures: [
            ...cur.recentSignatures,
            { signature: savedEvent.signature, type: savedEvent.type, day: cur.worldDay },
          ].slice(-MAX_RECENT_SIGNATURES),
          islandHeat: Math.min(
            100,
            cur.islandHeat + (savedEvent.type === 'operacion_marina' || savedEvent.type === 'conflicto_local' ? 6 : 2),
          ),
          extraEditionAlert: nextExtra,
        },
      };
      triggeredEvents.push(savedEvent);
    }
  }

  const finalState = ensureDirectorState(next);
  const publicTriggered = triggeredEvents.filter((e) => e.visibility !== 'oculto');
  const note = publicTriggered.length
    ? `Día ${finalState.worldDay}: ${publicTriggered.map((e) => e.title).join(' · ')}`
    : toResolve.length
      ? `Día ${finalState.worldDay}: el mundo siguió su curso (${toResolve.map((e) => e.title).join(' · ')}).`
      : `Día ${finalState.worldDay} en ${currentIsland}. El mar permanece en calma tensa.`;

  return {
    chronicle: {
      ...next,
      worldDirector: {
        ...finalState,
        lastTickNote: note,
      },
    },
    triggeredEvents,
    escalatedEvents,
    note,
  };
}

/** Marca un evento del Director como atendido por el jugador y lo archiva limpiamente. */
export function markDirectorEventAttended(chronicle: Chronicle, eventId: string): Chronicle {
  const state = ensureDirectorState(chronicle);
  const target = state.activeEvents.find((e) => e.id === eventId);
  if (!target) return chronicle;

  const heroName = chronicle.characters.find((c) => c.isProtagonist)?.name || 'El protagonista';
  const archived: DirectorEvent = {
    ...target,
    attended: true,
    status: 'resuelto',
    turnsRemaining: 0,
    consequenceSummary: `${heroName} intervino en este acontecimiento.`,
  };

  return {
    ...chronicle,
    worldDirector: {
      ...state,
      activeEvents: state.activeEvents.filter((e) => e.id !== eventId),
      resolvedEvents: [...state.resolvedEvents, archived].slice(-MAX_RESOLVED_EVENTS),
      lastTickNote: `Atendiendo: ${target.title}`,
    },
  };
}

/** Permite ignorar un evento explícitamente y hace que el mundo resuelva sus consecuencias. */
export function ignoreDirectorEvent(chronicle: Chronicle, eventId: string): Chronicle {
  const state = ensureDirectorState(chronicle);
  const target = state.activeEvents.find((e) => e.id === eventId);
  if (!target) return chronicle;
  return finalizeIgnoredOrExpiredEvent(chronicle, target, 'ignorado');
}

/** Oculta la alerta de Edición Extra una vez vista por el jugador. */
export function dismissExtraEditionAlert(chronicle: Chronicle): Chronicle {
  const state = ensureDirectorState(chronicle);
  if (!state.extraEditionAlert) return chronicle;
  return {
    ...chronicle,
    worldDirector: {
      ...state,
      extraEditionAlert: { ...state.extraEditionAlert, dismissed: true },
    },
  };
}

/** Construye contexto compacto para el narrador Gemini (sin hacer llamadas extra). */
export function buildDirectorPromptContext(chronicle: Chronicle): string {
  const state = ensureDirectorState(chronicle);
  const lines: string[] = [
    `Día mundial: ${state.worldDay} · Calor/tensión local en ${state.lastIsland}: ${state.islandHeat}/100 · Turnos en esta isla: ${state.turnsOnCurrentIsland} · Racha de notoriedad: x${state.notorietyStreak ?? 0}`,
  ];

  const encCtx = buildEncounterPromptContext(chronicle);
  if (encCtx) lines.push(encCtx);

  const mapCtx = buildIslandMapPromptContext(chronicle);
  if (mapCtx) lines.push(mapCtx);

  const crewCtx = buildCrewPromptContext(chronicle);
  if (crewCtx) lines.push(crewCtx);

  const rivalsCtx = buildRivalsPromptContext(chronicle);
  if (rivalsCtx) lines.push(rivalsCtx);

  const surprisesCtx = buildSurprisesPromptContext(chronicle);
  if (surprisesCtx) lines.push(surprisesCtx);

  const pacingCtx = buildPacingPromptContext(chronicle);
  if (pacingCtx) lines.push(pacingCtx);

  const execCtx = buildExecutionsPromptContext(chronicle);
  if (execCtx) lines.push(execCtx);

  const romCtx = buildRomancePromptContext(chronicle);
  if (romCtx) lines.push(romCtx);

  if (state.lastCombatSummary) {
    const cs = state.lastCombatSummary;
    lines.push(
      `ÚLTIMO COMBATE RESUELTO (OBLIGATORIO RESPETARLO EN LA NARRACIÓN, NO LO IGNORES NI DIGAS QUE NO OCURRIÓ): ${cs.summary} Resultado: ${cs.result.toUpperCase()}. Botín: +${cs.berriesEarned} Berries. Cambio de recompensa: +${cs.bountyDelta} Berries (total ${cs.newBounty}). Calor local +${cs.heatDelta}.${cs.publishedHeadline ? ` Titular en periódico: «${cs.publishedHeadline}».` : ''}`,
    );
  }

  const publicActive = state.activeEvents.filter((e) => e.visibility !== 'oculto');
  if (publicActive.length > 0) {
    lines.push('Acontecimientos activos del Director del Mundo (pueden tejerse sin forzar combate):');
    for (const ev of publicActive.slice(0, 4)) {
      lines.push(
        `- [${DIRECTOR_EVENT_LABELS[ev.type]} · ${ev.location} · ${ev.status}] ${ev.title}: ${ev.summary} (Motivación: ${ev.motivation})`,
      );
    }
  }

  const recentResolved = state.resolvedEvents.slice(-3);
  if (recentResolved.length > 0) {
    lines.push('Ecos recientes (eventos resueltos o ignorados con consecuencias reales):');
    for (const ev of recentResolved) {
      lines.push(`- ${ev.title} (${ev.status}): ${ev.consequenceSummary ?? ev.summary}`);
    }
  }

  const hidden = state.activeEvents.filter((e) => e.visibility === 'oculto');
  if (hidden.length > 0) {
    lines.push('Tramas ocultas (NO las reveles abiertamente salvo si el protagonista las descubre):');
    for (const ev of hidden.slice(0, 2)) {
      lines.push(`- ${ev.title} en ${ev.location}: ${ev.summary}`);
    }
  }

  return lines.join('\n');
}
