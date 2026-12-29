export type DevilFruitType =
  | 'Ninguna'
  | 'Paramecia'
  | 'Zoan'
  | 'Zoan Antigua'
  | 'Zoan Mitológica'
  | 'Logia';

export type FightingDiscipline =
  | 'Pirata novato'
  | 'Espadachín'
  | 'Artes marciales'
  | 'Rokushiki'
  | 'Tirador'
  | 'Navegante / Clima'
  | 'Científico / Cyborg'
  | 'Marine'
  | 'Luchador libre';

export type WantedStatus =
  | 'Sin recompensa'
  | 'Vivo o Muerto'
  | 'Solo Vivo'
  | 'Desconocido';

export type FactionAffiliation =
  | 'Pirata'
  | 'Aventurero libre'
  | 'Pirata independiente'
  | 'Tripulación propia'
  | 'Marina'
  | 'Cazarrecompensas'
  | 'Revolucionario'
  | 'Civil'
  | 'Independiente'
  | 'Gobierno Mundial'
  | 'Otra';

export type DevilFruitChoice =
  | 'ninguna'
  | 'paramecia'
  | 'zoan'
  | 'zoan_mitologica'
  | 'logia'
  | 'descubrir'
  | 'original';

export type CompanionSetup = 'solo' | 'companeros' | 'tripulacion';

export type HaoshokuChoice = 'no' | 'latente' | 'despierto';

export type CanonRelationKind =
  | 'no_se_conocen'
  | 'amigos'
  | 'rivales'
  | 'enemigos'
  | 'familiares'
  | 'companeros'
  | 'deuda_historia'
  | 'personalizada';

export interface CanonRelationshipDraft {
  canonId: string;
  canonName: string;
  knowsPersonally: boolean;
  relationKind: CanonRelationKind;
  customRelation: string;
  details: string;
}

export type StartingPowerTier =
  | 'civil'
  | 'principiante'
  | 'experimentado'
  | 'usuario_haki'
  | 'usuario_fruta'
  | 'pirata_reconocido'
  | 'excepcional'
  | 'personalizado';

export interface AdventurePreferences {
  meetStrawHats: 'si' | 'quizas' | 'no';
  formOwnCrew: boolean;
  canonProminence: 'alta' | 'media' | 'baja';
  focusWeights: {
    exploracion: number; // 1..5
    combates: number; // 1..5
    politica: number; // 1..5
    relaciones: number; // 1..5
  };
  dangerousWorld: boolean;
  permanentConsequences: boolean;
}

export interface DynamicFollowUpAnswer {
  id: string;
  question: string;
  contextTag: string;
  answer: string;
  source?: 'auto' | 'ia';
}

export type CanonMode = 'canon_estricto' | 'universo_alternativo';

export type CharacterRole =
  | 'Protagonista'
  | 'Tripulación'
  | 'Familia'
  | 'Aliado'
  | 'Rival'
  | 'Mentor'
  | 'Neutral'
  | 'Marina / Gobierno'
  | 'Antagonista';

export type SceneType =
  | 'Cotidiana'
  | 'Entrenamiento'
  | 'Social'
  | 'Exploración'
  | 'Combate'
  | 'Clímax'
  | 'Elipsis';

export type BibleCategory =
  | 'ambientacion'
  | 'reglas'
  | 'conocido'
  | 'secreto'
  | 'nota_jugador';

export type InfoReliability =
  | 'confirmado'
  | 'incompleto'
  | 'antiguo'
  | 'manipulado'
  | 'falso'
  | 'rumor';

export type ActiveTab =
  | 'aventura'
  | 'mapa'
  | 'escena'
  | 'periodico'
  | 'carteles'
  | 'arcos'
  | 'misiones'
  | 'personajes'
  | 'biblia'
  | 'linea-temporal'
  | 'reglas';

export type MissionCategory = 'mision' | 'contrato' | 'deuda' | 'objetivo';

export type MissionStatus = 'activa' | 'en_riesgo' | 'completada' | 'fallida';

export interface MissionEntry {
  id: string;
  category: MissionCategory;
  status: MissionStatus;
  title: string;
  summary: string;
  issuerOrCreditor: string;
  rewardOrCost: string;
  deadline?: string;
  nextStep?: string;
  progressNotes: string[];
  createdAt: StoryDate;
  updatedAt: StoryDate;
}

export interface SceneLine {
  type: 'dialogue' | 'action';
  speaker?: string;
  tone?: string;
  text: string;
}

export interface StoryDate {
  year: number; // Calendario del Mar Azul (ej. 1522 pre-timeskip, 1524 post-timeskip)
  month: number; // 1..12
}

export interface Attributes {
  fuerza: number; // 1..20 (hasta 100 en Modo Dios)
  velocidad: number; // 1..20
  resistencia: number; // 1..20
  intelecto: number; // 1..20
  percepcion: number; // 1..20
  voluntad: number; // 1..20
  carisma: number; // 1..20
}

export type SceneFormat =
  | 'prosa_cinematografica'
  | 'escena_dialogo'
  | 'combate_tactico'
  | 'investigacion'
  | 'entrenamiento'
  | 'mundo_autonomo';

export interface DevilFruitState {
  hasFruit: boolean;
  name: string; // e.g., "Gomu Gomu no Mi", "Mera Mera no Mi", o ""
  type: DevilFruitType;
  mastery: number; // 0..100
  awakened: boolean;
  knownByProtagonist: boolean;
  description: string;
  weaknesses: string;
}

export interface HakiMastery {
  kenbunshoku: number; // Observación 0..100
  futureSight: boolean;
  busoshoku: number; // Armadura 0..100
  emission: boolean; // Ryuo / emisión externa
  internalDestruction: boolean; // Destrucción interna
  haoshoku: boolean; // Haki del Conquistador (raro)
  haoshokuLevel: number; // 0..100
  haoshokuCoating: boolean; // Recubrimiento del Rey
}

export type ArcOrigin = 'canon' | 'alternativo' | 'personal';

export type ArcStatus = 'activo' | 'latente' | 'concluido';

export type CanonDivergenceStatus =
  | 'En curso'
  | 'Fiel al canon'
  | 'Desviado'
  | 'Roto / Alternativo'
  | 'Original';

export interface StoryArc {
  id: string;
  title: string;
  origin: ArcOrigin;
  status: ArcStatus;
  canonRef?: string;
  canonPremise?: string;
  canonStatus: CanonDivergenceStatus;
  arcType:
    | 'Investigación'
    | 'Exploración'
    | 'Política'
    | 'Supervivencia'
    | 'Navegación'
    | 'Conspiración'
    | 'Entrenamiento'
    | 'Conflicto personal'
    | 'Guerra / Clímax';
  phase: 'Planteamiento' | 'Escalada' | 'Revelación' | 'Crisis' | 'Desenlace';
  centralConflict: string;
  stakes: string;
  opposingForce: string;
  keyCharacters: string[];
  unresolvedThreads: string[];
  divergenceLog: string[];
  outcome?: string;
  startedAt: StoryDate;
  endedAt?: StoryDate;
}

export interface WorldPulse {
  id: string;
  date: StoryDate;
  region: string;
  headline: string;
  detail: string;
  actorNames: string[];
  visibility: 'publico' | 'rumor' | 'oculto';
  eventId?: string;
  articleId?: string;
}

export type NewsCategory =
  | 'piratas'
  | 'recompensas'
  | 'yonko'
  | 'marina'
  | 'gobierno'
  | 'revolucionarios'
  | 'reinos'
  | 'guerra'
  | 'desaparicion'
  | 'alianza'
  | 'canon'
  | 'original'
  | 'rivales';

export type EventImportance = 'menor' | 'local' | 'regional' | 'mundial' | 'historico';

export type PublicationState = 'sin_publicar' | 'pendiente' | 'publicado' | 'suprimido';

export type PosterStatus =
  | 'Sin recompensa'
  | 'Activo'
  | 'Congelado'
  | 'Capturado'
  | 'Fallecido'
  | 'Cancelado';

export type ThreatTier =
  | 'Civil'
  | 'Menor'
  | 'Novato'
  | 'Peligroso'
  | 'Supernova'
  | 'Comandante'
  | 'Leyenda'
  | 'Emperador';

export interface WorldEventOutcome {
  winnerId?: string;
  loserId?: string;
  loserStatus?: CharacterSheet['status'];
  titleGranted?: { characterId: string; title: string; isYonkoSeat?: boolean; replacedId?: string };
  bountyMultipliers?: Array<{ characterId: string; multiplier: number; minFloor?: number; reason: string }>;
  reputationChanges?: Array<{ organizationId?: string; organizationName: string; delta: number; note: string }>;
  locationChange?: Array<{ characterId: string; location: string }>;
  memoryNote?: string;
}

export interface WorldEvent {
  id: string;
  date: StoryDate;
  region: string;
  location: string;
  category: NewsCategory;
  importance: EventImportance;
  title: string;
  summary: string;
  actorIds: string[];
  actorNames: string[];
  organizationNames?: string[];
  involvesProtagonist: boolean;
  isPublicWorthy: boolean;
  sourceType: 'simulacion_mundo' | 'turno_jugador' | 'canon' | 'migracion';
  publicationState: PublicationState;
  reliabilityOverride?: InfoReliability;
  outcome?: WorldEventOutcome;
}

export interface NewspaperArticle {
  id: string;
  eventId: string;
  editionNumber: number;
  paperName: string;
  headline: string;
  subtitle: string;
  body: string;
  category: NewsCategory;
  importance: EventImportance;
  reliability: InfoReliability;
  source: string;
  eventDate: StoryDate;
  publishedDate: StoryDate;
  region: string;
  involvedCharacterIds: string[];
  involvedCharacterNames: string[];
  featuredBountyIds: string[];
  involvesProtagonist: boolean;
  publicationStatus: 'publicado' | 'pendiente' | 'censurado';
  portraitCharacterId?: string;
}

export interface BountyChangeEntry {
  id: string;
  date: StoryDate;
  previousBounty: number;
  newBounty: number;
  reason: string;
  eventId?: string;
  posterStatus: PosterStatus;
  wantedCondition: WantedStatus;
}

export interface BountyRecord {
  characterId: string;
  currentBounty: number;
  previousBounty: number;
  wantedCondition: WantedStatus;
  posterStatus: PosterStatus;
  threatTier: ThreatTier;
  powerRating: number;
  reputationScore: number;
  lastUpdatedDate: StoryDate;
  lastReason: string;
  lastEventId?: string;
  history: BountyChangeEntry[];
}

export interface PortraitVisualSpec {
  seed: number;
  archetype:
    | 'pirata'
    | 'capitan'
    | 'emperador'
    | 'espadachin'
    | 'marine'
    | 'revolucionario'
    | 'cazarrecompensas'
    | 'medico'
    | 'navegante'
    | 'civil';
  hairStyle: 'despeinado' | 'corto' | 'largo' | 'puntas' | 'rasta' | 'coleta' | 'rapado' | 'ondulado';
  hairColor: string;
  skinTone: string;
  eyeStyle: 'fiero' | 'sereno' | 'sonriente' | 'astuto' | 'cansado' | 'intenso';
  expression: 'sonrisa' | 'serio' | 'desafiante' | 'calma' | 'burla';
  hat: 'ninguno' | 'paja' | 'vaquero' | 'tricornio' | 'gorra_marine' | 'bandana' | 'capucha' | 'corona';
  hatColor: string;
  scar: 'ninguna' | 'ojo' | 'mejilla' | 'cruz' | 'ceja';
  facialHair: 'ninguno' | 'barba' | 'bigote' | 'perilla' | 'barba_larga';
  accessory: 'ninguno' | 'parche' | 'gafas' | 'collar' | 'pendientes' | 'cuernos' | 'cicatriz_pecho';
  coatStyle: 'abrigo_capitan' | 'chaleco' | 'capa' | 'uniforme_marine' | 'kimono' | 'gabardina' | 'tunica';
  coatColor: string;
  aura: 'ninguna' | 'fuego' | 'humo' | 'relampago' | 'oscuridad' | 'haki' | 'viento' | 'hielo' | 'mar';
  bgTone: 'sepia' | 'marino' | 'tormenta' | 'brasa' | 'carmesi' | 'ambar';
}

export interface PortraitAsset {
  characterId: string;
  kind: 'static' | 'svg_spec' | 'uploaded';
  imageUrl?: string;
  spec?: PortraitVisualSpec;
  sourceLabel: string;
  alt: string;
  generatedAt: string;
  revision: number;
}

export type DirectorEventType =
  | 'encuentro_casual'
  | 'aparicion_inesperada'
  | 'conflicto_npc'
  | 'llegada_tripulacion'
  | 'operacion_marina'
  | 'descubrimiento'
  | 'rumor'
  | 'reclutamiento'
  | 'conflicto_local'
  | 'evento_mundial'
  | 'encuentro_rival'
  | 'evento_historico';

export type DirectorEventStatus =
  | 'activo'
  | 'escalando'
  | 'resuelto'
  | 'ignorado'
  | 'oculto';

export interface DirectorEvent {
  id: string;
  signature: string;
  type: DirectorEventType;
  title: string;
  summary: string;
  motivation: string;
  region: string;
  location: string;
  date: StoryDate;
  dayStamp: number;
  priorityScore: number;
  visibility: 'publico' | 'rumor' | 'oculto';
  involvesProtagonist: boolean;
  actorIds: string[];
  actorNames: string[];
  status: DirectorEventStatus;
  turnsRemaining: number;
  escalationNote: string;
  consequenceSummary?: string;
  suggestedAction: string;
  worldEventId?: string;
  ignoredOutcome?: string;
  attended?: boolean;
}

export type EncounterType =
  | 'canon'
  | 'pirata_original'
  | 'posible_nakama'
  | 'reencuentro'
  | 'rival'
  | 'enemigo'
  | 'comerciante_habitante'
  | 'misterioso'
  | 'discusion_npc'
  | 'involucrado_evento';

export type EncounterStance =
  | 'amistoso'
  | 'curioso'
  | 'desconfiado'
  | 'negociador'
  | 'hostil'
  | 'evasivo'
  | 'neutral';

export interface EncounterOption {
  id: string;
  label: string;
  intent: 'conversar' | 'negociar' | 'desafiar' | 'observar' | 'ayudar' | 'marcharse';
  relationDelta: number;
  memoryNote: string;
  outcomeText: string;
  berriesDelta?: number;
  recruitsCrew?: boolean;
  triggersCombat?: boolean;
  enemyPower?: number;
  enemyAi?: 'bruto' | 'tactico' | 'cobarde' | 'duelista' | 'comandante' | 'emboscador';
}

export interface ActiveEncounter {
  id: string;
  signature: string;
  templateId: string;
  type: EncounterType;
  title: string;
  location: string;
  region: string;
  date: StoryDate;
  dayStamp: number;
  actorIds: string[];
  actorNames: string[];
  stance: EncounterStance;
  isCanon: boolean;
  relatedEventId?: string;
  context: string;
  environment: string;
  presentation: string;
  personality: string;
  dialogue: string;
  reactions: string;
  possibleConsequences: string;
  options: EncounterOption[];
  status: 'activo' | 'resuelto' | 'ignorado';
  outcomeSummary?: string;
}

export interface ExtraEditionAlert {
  id: string;
  eventId?: string;
  headline: string;
  subtitle: string;
  bountyCharId?: string;
  createdAtDay: number;
  dismissed?: boolean;
}

export interface CombatOutcomeRecord {
  id: string;
  enemyName: string;
  enemyPower: number;
  enemyCount: number;
  result: 'victoria' | 'derrota' | 'huida' | 'objetivo';
  terrain: string;
  war: boolean;
  fallenCrew: string[];
  fledParticipants?: string[];
  interventions?: string[];
  objective?: string;
  streakAtWin?: number;
  streakBonusBerries?: number;
  berriesEarned: number;
  bountyDelta: number;
  newBounty: number;
  heatDelta: number;
  worldEventId?: string;
  publishedHeadline?: string;
  summary: string;
  date: StoryDate;
}

export interface DirectorState {
  worldDay: number;
  islandHeat: number; // 0..100
  turnsOnCurrentIsland: number;
  lastIsland: string;
  recentSignatures: Array<{ signature: string; type: DirectorEventType; day: number }>;
  activeEvents: DirectorEvent[];
  resolvedEvents: DirectorEvent[];
  lastCombatSummary?: CombatOutcomeRecord;
  lastTickNote?: string;
  // Punto 3: Rachas de notoriedad, Edición Extra y control anti-duplicado de combates
  notorietyStreak?: number;
  bestNotorietyStreak?: number;
  streakLastDay?: number;
  extraEditionAlert?: ExtraEditionAlert;
  lastCombatKey?: string;
  // Sistema de Encuentros con Identidad
  activeEncounter?: ActiveEncounter;
  recentEncounterSignatures?: Array<{
    signature: string;
    type: EncounterType;
    templateId: string;
    day: number;
  }>;
  resolvedEncounters?: ActiveEncounter[];
  // Sistema de Tripulación Autónoma
  crewEvents?: CrewEvent[];
  // Mapa Vivo de Islas con calor, peligro y oportunidades rotativas
  islandMap?: Record<string, IslandDynamicState>;
  mapRotationDay?: number;
  // Sistema de Sorpresas Dinámicas
  surpriseEvents?: SurpriseEvent[];
  recentSurpriseSignatures?: Array<{ signature: string; type: SurpriseType; day: number }>;
  lastSurpriseDay?: number;
  // Sistema de Ritmo Narrativo Adaptativo
  pacingState?: NarrativePacingState;
  // Capturas y ejecuciones públicas de la Marina con intervención del jugador
  executions?: ExecutionNotice[];
}

export type ExecutionStatus = 'programada' | 'rescatado' | 'ejecutado' | 'fuga';

export interface ExecutionNotice {
  id: string;
  prisonerId: string;
  prisonerName: string;
  prisonerBounty: number;
  capturedBy: string;
  location: string; // Marineford, Loguetown, Impel Down...
  daysLeft: number;
  status: ExecutionStatus;
  reason: string;
  date: StoryDate;
  worldEventId?: string;
  outcomeNote?: string;
}

export type RomanceStage =
  | 'ninguno'
  | 'atraccion'
  | 'confianza'
  | 'noviazgo'
  | 'pareja'
  | 'matrimonio'
  | 'complicado';

export interface RomanceMilestone {
  id: string;
  dateLabel: string;
  kind: 'cita' | 'confesion' | 'beso' | 'intimidad' | 'promesa' | 'conflicto';
  note: string;
}

export interface RomanceVignette {
  title: string;
  paragraphs: string[];
  dateLabel: string;
  kind: 'cita' | 'confesion' | 'beso' | 'intimidad' | 'promesa';
}

export interface RomanceState {
  stage: RomanceStage;
  score: number; // 0..100
  chemistryNote: string;
  kissesCount: number;
  intimateMomentsCount: number;
  history: RomanceMilestone[];
  lastVignette?: RomanceVignette;
}

export type SurpriseType =
  | 'aparicion_inesperada'
  | 'llegada_barco'
  | 'personaje_reconocible'
  | 'encuentro_rival'
  | 'descubrimiento'
  | 'rumor_importante'
  | 'conflicto_inesperado'
  | 'ataque_persecucion'
  | 'oportunidad_reclutamiento'
  | 'cambio_local'
  | 'noticia_sorprendente'
  | 'reencuentro'
  | 'problema_pasado';

export type SurprisePolarity = 'positiva' | 'neutral' | 'negativa';

export interface SurpriseEvent {
  id: string;
  signature: string;
  type: SurpriseType;
  polarity: SurprisePolarity;
  title: string;
  summary: string;
  contextNote: string;
  location: string;
  actorIds: string[];
  actorNames: string[];
  consequenceSummary: string;
  berriesDelta?: number;
  heatDelta?: number;
  discoveryNote?: string;
  worldEventId?: string;
  triggersCombat?: boolean;
  date: StoryDate;
  dayStamp: number;
  dismissed?: boolean;
}

export type RivalryKind = 'amistosa' | 'competitiva' | 'ideologica' | 'personal';

export type RivalTrajectory = 'en_ascenso' | 'estancado' | 'herido' | 'retirado' | 'desaparecido';

export interface RivalEvolutionEntry {
  id: string;
  dateLabel: string;
  dayStamp: number;
  location: string;
  kind: 'entrenamiento' | 'viaje' | 'reclutamiento' | 'combate' | 'recompensa' | 'alianza' | 'derrota' | 'retiro' | 'reencuentro';
  summary: string;
}

export interface RivalProfile {
  appearance: string;
  personality: string;
  backstory: string;
  dream: string;
  organization: string;
  crewName: string;
  crewMembers: string[];
  skills: string[];
  experience: number; // 0..1200+
  experienceTier: 'Novato' | 'Emergente' | 'Veterano' | 'Temido' | 'Leyenda';
  currentGoal: string;
  rivalryKind: RivalryKind;
  motivation: string;
  resources: number; // 0..100
  talent: number; // 0.6..1.5
  trajectory: RivalTrajectory;
  rivalries: string[]; // names of other rivals or protagonist
  statusNote: string;
  wins: number;
  losses: number;
  lastUpdatedDay: number;
  lastSeenByPlayerDay?: number;
  evolutionHistory: RivalEvolutionEntry[];
}

export type NarrativeBeat =
  | 'exploracion'
  | 'conversacion'
  | 'humor'
  | 'descubrimiento'
  | 'misterio'
  | 'tension'
  | 'sorpresa'
  | 'combate'
  | 'consecuencia'
  | 'descanso';

export interface NarrativePacingState {
  currentBeat: NarrativeBeat;
  recommendedNextBeat: NarrativeBeat;
  intensity: number; // 0..100
  recentBeats: NarrativeBeat[];
  turnsSinceCombat: number;
  turnsSinceQuiet: number;
  turnsSinceSurprise: number;
  emotionalTone: string;
  foreshadowingHook?: string;
  directorGuidance: string;
}

export type CrewEventKind =
  | 'conversacion'
  | 'propuesta_viaje'
  | 'comentario_evento'
  | 'discusion_interna'
  | 'amistad'
  | 'desacuerdo'
  | 'entrenamiento'
  | 'estrategia'
  | 'pedido_ayuda'
  | 'iniciativa'
  | 'aventura_individual';

export interface CrewOpinion {
  score: number; // -100..100
  opinion: string;
}

export interface CrewProfile {
  personality: string;
  dream: string;
  currentGoal: string;
  fears: string[];
  opinions: string[];
  likes: string[];
  motivation: string;
  morale: number; // 0..100
  trainingLevel: number; // 0..100
  trainingFocus: string;
  currentActivity: string;
  skillHighlights: string[];
  crewOpinions: Record<string, CrewOpinion>; // keyed by other crewmate id
  evolutionLog: string[];
}

export interface CrewEvent {
  id: string;
  kind: CrewEventKind;
  title: string;
  summary: string;
  actorIds: string[];
  actorNames: string[];
  suggestedIsland?: string;
  discoveryNote?: string;
  berriesDelta?: number;
  moraleDelta?: number;
  date: StoryDate;
  dayStamp: number;
  resolved?: boolean;
}

export type IslandOpportunityKind =
  | 'tesoro'
  | 'reputacion'
  | 'entrenamiento'
  | 'reclutamiento'
  | 'informacion'
  | 'comercio'
  | 'objeto_raro'
  | 'alianza';

export type IslandDangerLevel = 'Tranquila' | 'Tensa' | 'Peligrosa' | 'Zona Roja';

export interface IslandOpportunity {
  id: string;
  kind: IslandOpportunityKind;
  title: string;
  description: string;
  rewardSummary: string;
  risk: 'Bajo' | 'Moderado' | 'Alto';
  berriesReward?: number;
  statBoost?: keyof Attributes;
  daysLeft: number;
  completed?: boolean;
}

export interface IslandDynamicState {
  islandName: string;
  heat: number; // 0..100
  dangerLevel: IslandDangerLevel;
  reason: string;
  opportunity: IslandOpportunity;
  updatedAtDay: number;
}

export interface HiddenWorldEvent {
  id: string;
  title: string;
  region: string;
  summary: string;
  involvedActors: string[];
  status: 'latente' | 'en_curso' | 'cruzado' | 'resuelto';
  startedAt: StoryDate;
  resolvedAt?: StoryDate;
  intersectedPlayer?: boolean;
}

export interface DelayedConsequence {
  id: string;
  title: string;
  sourceArc?: string;
  seedEvent: string;
  expectedTrigger: string;
  dueDate?: StoryDate;
  status: 'latente' | 'activada' | 'resuelta';
  resolutionNote?: string;
  createdAt: StoryDate;
}

export interface OrganizationState {
  id: string;
  name: string;
  kind:
    | 'Marina'
    | 'Gobierno Mundial'
    | 'Piratas / Yonko'
    | 'Shichibukai'
    | 'Revolucionarios'
    | 'Cipher Pol'
    | 'Crimen'
    | 'Reino'
    | 'Original';
  leaders: string[];
  ideology: string;
  resources: string;
  influence: string;
  longTermGoal: string;
  weaknesses?: string;
  allies?: string[];
  enemies?: string[];
  reputationScore: number; // -100..100
  reputationLabel: string;
  lastNote?: string;
}

export interface CharacterPsychology {
  temperament: string;
  values: string;
  insecurities: string;
  moralLimits: string;
  socialStyle: string;
}

export interface CharacterMemory {
  id: string;
  dateLabel: string;
  kind:
    | 'promesa'
    | 'traicion'
    | 'derrota'
    | 'victoria'
    | 'humillacion'
    | 'sacrificio'
    | 'deuda'
    | 'conversacion';
  note: string;
}

export interface Injury {
  id: string;
  name: string;
  severity: 'Leve' | 'Moderada' | 'Grave' | 'Permanente';
  effect: string;
  monthsRemaining: number | null; // null = permanente
}

export interface RelationshipChange {
  dateLabel: string;
  delta: number;
  note: string;
}

export interface RelationshipLink {
  targetId: string;
  targetName: string;
  label: string;
  score: number; // -100..100
  history: RelationshipChange[];
}

export interface CharacterSheet {
  id: string;
  name: string;
  alias?: string;
  role: CharacterRole;
  isProtagonist: boolean;
  isCrewMember?: boolean;
  crewRole?: string;
  race?: string;
  status: 'Vivo' | 'Desaparecido' | 'Herido grave' | 'Capturado' | 'Fallecido';
  birthYear: number;
  birthMonth: number;
  origin: string;
  location: string;
  occupation: string;
  bounty: number; // En Berries (0 = sin recompensa)
  wantedStatus?: WantedStatus;
  devilFruitName: string; // "" si no tiene o "Desconocida" si aún no se sabe
  devilFruitType: DevilFruitType | 'Desconocida';
  hakiSummary: string; // ej. "Sin despertar", "Kenbunshoku básico", "Los 3 tipos"
  discipline: string; // ej. "Espadachín", "Artes marciales", "Rokushiki"
  biography: string;
  wantsConscious: string;
  trueNeed: string;
  realObstacle: string;
  imaginedObstacle: string;
  strengths: string[];
  weaknesses: string[];
  limits: string;
  signatureTechnique: string;
  relationships: RelationshipLink[];
  arcNotes: string[];
  hiddenAgenda: string;
  philosophy?: string;
  strategyNote?: string;
  psychology?: CharacterPsychology;
  memories?: CharacterMemory[];
  lastSeenEventId?: string;
  powerRating?: number; // 1..100 (poder real; distinto de recompensa)
  reputationScore?: number; // 0..100 (fama pública percibida)
  threatScore?: number; // 0..100 (peligro político/militar percibido por el Gobierno)
  isYonko?: boolean;
  isCanon?: boolean;
  portraitId?: string; // Referencia separada hacia chronicle.portraits[characterId]
  crewProfile?: CrewProfile; // Perfil autónomo profundo para nakamas
  rivalProfile?: RivalProfile; // Perfil persistente y evolutivo para rivales
  romance?: RomanceState; // Vínculo sentimental maduro y consensuado
}

export interface BibleEntry {
  id: string;
  category: BibleCategory;
  title: string;
  content: string;
  establishedAt: StoryDate;
  source: 'canon' | 'narrador' | 'jugador';
  discovered?: boolean;
  reliability?: InfoReliability;
}

export interface TimelineEvent {
  id: string;
  date: StoryDate;
  sceneType: SceneType;
  location: string;
  title: string;
  summary: string;
  consequences: string[];
  involvedCharacterIds: string[];
  offscreenNote?: string;
  sceneId?: string;
}

export interface SceneChoice {
  id: string;
  label: string;
  intent: SceneType;
  risk: 'Bajo' | 'Moderado' | 'Alto';
  attribute?: keyof Attributes;
  advanceMonths: number;
  requiresRoll: boolean;
}

export interface DiceRollResult {
  attribute: keyof Attributes;
  attributeValue: number;
  masteryBonus: number;
  die: number;
  total: number;
  difficulty: number;
  margin: number;
  tier: 'Crítico legendario' | 'Éxito' | 'Éxito con costo' | 'Fallo' | 'Complicación grave';
  context: string;
}

export interface SceneRecord {
  id: string;
  number: number;
  date: StoryDate;
  location: string;
  sceneType: SceneType;
  sceneFormat?: SceneFormat;
  title: string;
  playerAction?: string;
  narrative: string[];
  lines?: SceneLine[];
  worldPulses?: WorldPulse[];
  directorNote?: {
    focus: string;
    tension: string;
    stakes: string;
  };
  roll?: DiceRollResult;
  consequencesShown: string[];
  presentCharacterIds: string[];
  choices: SceneChoice[];
}

export interface SimulationRules {
  freeMode?: boolean;
  canonMode: CanonMode;
  tone: 'realista' | 'canon' | 'aventura';
  lethality: 'alta' | 'media' | 'moderada';
  powerProgression: 'lenta' | 'estandar' | 'prodigio';
  sliceOfLifeFrequency: 'alta' | 'media' | 'baja';
  hiddenAgendaVisibility: 'oculta' | 'al_descubrir' | 'director';
  diceMode: 'dificiles' | 'siempre' | 'nunca';
  responseSpeed?: 'rapido' | 'equilibrado' | 'profundo';
}

export interface ProtagonistState {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  fatigue: number; // 0..100
  berries: number;
  bounty: number; // Recompensa del Gobierno Mundial en Berries
  wantedStatus: WantedStatus;
  alias: string; // Apodo del cartel SE BUSCA
  affiliation: FactionAffiliation;
  crewName: string;
  shipName: string;
  reputation: string;
  seaRegion: string; // East Blue, Grand Line (Paraíso), Nuevo Mundo...
  location: string;
  discipline: FightingDiscipline;
  attributes: Attributes;
  devilFruit: DevilFruitState;
  haki: HakiMastery;
  techniques: string[];
  injuries: Injury[];
  inventory: string[];
}

export interface Chronicle {
  id: string;
  title: string;
  eraLabel: string;
  createdAt: string;
  updatedAt: string;
  currentDate: StoryDate;
  currentArc?: StoryArc;
  arcs?: StoryArc[];
  activeArcId?: string;
  worldPulses?: WorldPulse[];
  hiddenEvents?: HiddenWorldEvent[];
  delayedConsequences?: DelayedConsequence[];
  organizations?: OrganizationState[];
  turnsSinceProgress?: number;
  processedTurnIds?: string[];
  adventurePreferences?: AdventurePreferences;
  creationProfile?: {
    birthplace?: string;
    parents?: string;
    familyAndSiblings?: string;
    personality?: string;
    motivation?: string;
    moralRedLines?: string;
    companionSetup?: CompanionSetup;
    companionNotes?: string;
    devilFruitChoice?: DevilFruitChoice;
    powerTier?: StartingPowerTier;
    powerTierNote?: string;
    rokushikiTrained?: boolean;
    rokushikiNotes?: string;
    dynamicAnswers?: DynamicFollowUpAnswer[];
  };
  dayOfMonth?: number;
  canonStage?: number;
  canonDelay?: number;
  achievements?: string[];
  shipUpgrades?: string[];
  discovered?: string[];
  npcs?: import('./world').Npc[];
  pendingCombat?: import('./combat').PendingCombat;
  schemaVersion?: number;
  worldEvents?: WorldEvent[];
  newspaperArticles?: NewspaperArticle[];
  newspaperEdition?: number;
  bountyRecords?: Record<string, BountyRecord>;
  portraits?: Record<string, PortraitAsset>;
  yonkoSeats?: string[];
  worldDirector?: DirectorState;
  protagonist: ProtagonistState;
  characters: CharacterSheet[];
  missions: MissionEntry[];
  bible: BibleEntry[];
  timeline: TimelineEvent[];
  scenes: SceneRecord[];
  rules: SimulationRules;
}

export interface CharacterDraft {
  name: string;
  alias: string;
  age: number;
  race: string;
  birthplace: string;
  origin: string;
  parents: string;
  familyAndSiblings: string;
  personality: string;
  motivation: string;
  moralRedLines: string;
  seaRegion: string;
  occupation: string;
  affiliation: FactionAffiliation;
  customAffiliation: string;
  companionSetup: CompanionSetup;
  companionNotes: string;
  crewName: string;
  shipName: string;
  eraId: string;
  eraLabel: string;
  startYear: number;
  startMonth: number;
  canonMode: CanonMode;
  discipline: FightingDiscipline;
  customStyle: string;
  devilFruitChoice: DevilFruitChoice;
  hasDevilFruit: boolean;
  devilFruitName: string;
  devilFruitType: DevilFruitType;
  devilFruitDesc: string;
  devilFruitWeakness: string;
  devilFruitTechniques: string;
  devilFruitMastery: number;
  kenbunshokuLevel: number;
  futureSight: boolean;
  busoshokuLevel: number;
  emission: boolean;
  internalDestruction: boolean;
  haoshokuChoice: HaoshokuChoice;
  haoshokuLevel: number;
  haoshokuCoating: boolean;
  rokushikiTrained: boolean;
  rokushikiNotes: string;
  startingHaki: 'Ninguno' | 'Latente' | 'Básico (Observación/Armadura)' | 'Conquistador latente';
  canonRelationships: CanonRelationshipDraft[];
  powerTier: StartingPowerTier;
  powerTierNote: string;
  startingBounty: number;
  startingBerries: number;
  adventurePrefs: AdventurePreferences;
  dynamicAnswers: DynamicFollowUpAnswer[];
  biography: string;
  wantsConscious: string;
  trueNeed: string;
  realObstacle: string;
  imaginedObstacle: string;
  strengthNote: string;
  weaknessNote: string;
  attributes: Attributes;
}

export interface TurnUpdatePayload {
  sceneTitle: string;
  sceneType: SceneType;
  sceneFormat?: SceneFormat;
  location: string;
  narrative: string[];
  lines?: SceneLine[];
  directorNote: {
    focus: string;
    tension: string;
    stakes: string;
  };
  consequencesShown: string[];
  eventTitle: string;
  eventSummary: string;
  offscreenNote?: string;
  currentArcUpdate?: Partial<StoryArc>;
  newArcs?: Array<{
    title: string;
    origin: ArcOrigin;
    status?: ArcStatus;
    canonRef?: string;
    canonPremise?: string;
    arcType: StoryArc['arcType'];
    phase?: StoryArc['phase'];
    centralConflict: string;
    stakes: string;
    opposingForce: string;
    keyCharacters?: string[];
    unresolvedThreads?: string[];
  }>;
  arcUpdates?: Array<{
    arcId?: string;
    title?: string;
    status?: ArcStatus;
    canonStatus?: CanonDivergenceStatus;
    phase?: StoryArc['phase'];
    centralConflict?: string;
    stakes?: string;
    opposingForce?: string;
    unresolvedThreads?: string[];
    divergenceNote?: string;
    outcome?: string;
  }>;
  worldPulses?: Array<{
    region: string;
    headline: string;
    detail: string;
    actorNames?: string[];
    visibility: 'publico' | 'rumor' | 'oculto';
  }>;
  newHiddenEvents?: Array<{
    title: string;
    region: string;
    summary: string;
    involvedActors?: string[];
    status?: HiddenWorldEvent['status'];
  }>;
  hiddenEventUpdates?: Array<{
    eventId?: string;
    title?: string;
    status: HiddenWorldEvent['status'];
    summary?: string;
    intersectedPlayer?: boolean;
  }>;
  newDelayedConsequences?: Array<{
    title: string;
    sourceArc?: string;
    seedEvent: string;
    expectedTrigger: string;
    monthsUntilDue?: number;
  }>;
  delayedConsequenceUpdates?: Array<{
    consequenceId?: string;
    title?: string;
    status: DelayedConsequence['status'];
    resolutionNote?: string;
  }>;
  newOrganizations?: Array<{
    name: string;
    kind: OrganizationState['kind'];
    leaders?: string[];
    ideology: string;
    resources?: string;
    influence?: string;
    longTermGoal: string;
    weaknesses?: string;
    allies?: string[];
    enemies?: string[];
    reputationScore?: number;
    reputationLabel?: string;
  }>;
  organizationUpdates?: Array<{
    organizationId?: string;
    name?: string;
    reputationDelta?: number;
    reputationLabel?: string;
    longTermGoal?: string;
    note?: string;
  }>;
  presentCharacterIds: string[];
  choices: SceneChoice[];
  isAuthorityOrder?: boolean;
  removeCharacterNames?: string[];
  setRuleOverrides?: Partial<SimulationRules>;
  npcStatBuffs?: Array<{
    characterId?: string;
    characterName?: string;
    note: string;
    bounty?: number;
    devilFruitName?: string;
    hakiSummary?: string;
    status?: CharacterSheet['status'];
  }>;
  protagonistDelta?: {
    hpDelta?: number;
    maxHpDelta?: number;
    staminaDelta?: number;
    maxStaminaDelta?: number;
    fatigueDelta?: number;
    berriesDelta?: number;
    bountyDelta?: number;
    setHp?: number;
    setMaxHp?: number;
    setStamina?: number;
    setMaxStamina?: number;
    setBerries?: number;
    setBounty?: number;
    wantedStatus?: WantedStatus;
    alias?: string;
    crewName?: string;
    shipName?: string;
    seaRegion?: string;
    reputation?: string;
    location?: string;
    status?: CharacterSheet['status'];
    inventoryAdd?: string[];
    inventoryRemove?: string[];
    techniqueAdd?: string[];
    attributeChanges?: Partial<Attributes>;
    setAttributes?: Partial<Attributes>;
    devilFruitChanges?: {
      hasFruit?: boolean;
      name?: string;
      type?: DevilFruitType;
      masteryDelta?: number;
      setMastery?: number;
      awakened?: boolean;
      description?: string;
      weaknesses?: string;
    };
    hakiChanges?: {
      kenbunshokuDelta?: number;
      busoshokuDelta?: number;
      haoshokuLevelDelta?: number;
      haoshoku?: boolean;
      futureSight?: boolean;
      emission?: boolean;
      internalDestruction?: boolean;
      haoshokuCoating?: boolean;
    };
    newInjuries?: Array<{
      name: string;
      severity: Injury['severity'];
      effect: string;
      monthsRemaining: number | null;
    }>;
    healInjuryNames?: string[];
  };
  relationshipUpdates?: Array<{
    characterId?: string;
    characterName?: string;
    delta: number;
    newLabel?: string;
    note: string;
  }>;
  characterArcUpdates?: Array<{
    characterId?: string;
    characterName?: string;
    arcNote?: string;
    hiddenAgenda?: string;
    philosophy?: string;
    strategyNote?: string;
    location?: string;
    status?: CharacterSheet['status'];
    isCrewMember?: boolean;
    crewRole?: string;
    bounty?: number;
    memory?: {
      kind: CharacterMemory['kind'];
      note: string;
    };
  }>;
  newCharacters?: Array<{
    name: string;
    role: CharacterRole;
    approxAge: number;
    origin: string;
    occupation?: string;
    race?: string;
    bounty?: number;
    devilFruitName?: string;
    devilFruitType?: DevilFruitType | 'Desconocida';
    hakiSummary?: string;
    discipline?: string;
    signatureTechnique?: string;
    hiddenAgenda?: string;
    initialRelationScore: number;
    initialRelationLabel: string;
  }>;
  newBibleEntries?: Array<{
    category: BibleCategory;
    title: string;
    content: string;
    discovered?: boolean;
    reliability?: InfoReliability;
  }>;
  revealSecretTitles?: string[];
  newMissions?: Array<{
    category: MissionCategory;
    title: string;
    summary: string;
    issuerOrCreditor: string;
    rewardOrCost: string;
    deadline?: string;
    nextStep?: string;
  }>;
  missionUpdates?: Array<{
    missionId?: string;
    title?: string;
    status?: MissionStatus;
    progressNote?: string;
    nextStep?: string;
  }>;
}
