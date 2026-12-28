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
  | 'escena'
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
  shipUpgrades?: string[];
  discovered?: string[];
  npcs?: import('./world').Npc[];
  pendingCombat?: import('./combat').PendingCombat;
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
