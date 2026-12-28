import type {
  Attributes,
  CanonMode,
  CanonRelationKind,
  CharacterDraft,
  CharacterRole,
  DevilFruitChoice,
  DevilFruitType,
  DynamicFollowUpAnswer,
  FactionAffiliation,
  StartingPowerTier,
} from './types';

export interface TimelinePreset {
  id: string;
  label: string;
  shortLabel: string;
  year: number;
  month: number;
  phase: 'pre_zarpe' | 'east_blue' | 'paraiso' | 'marineford' | 'timeskip' | 'post_timeskip' | 'actual' | 'custom';
  defaultSea: string;
  summary: string;
}

export const ONE_PIECE_TIMELINE_PRESETS: TimelinePreset[] = [
  {
    id: 'pre-zarpe',
    label: 'Antes de que Luffy zarpe (Año 1522 · Mes 1)',
    shortLabel: 'Antes de que Luffy zarpe',
    year: 1522,
    month: 1,
    phase: 'pre_zarpe',
    defaultSea: 'East Blue',
    summary: 'Luffy sigue en Villa Foosha preparando su partida. El mundo desconoce aún a los Sombrero de Paja.',
  },
  {
    id: 'east-blue',
    label: 'Durante la saga East Blue (Año 1522 · Mes 2)',
    shortLabel: 'Saga East Blue',
    year: 1522,
    month: 2,
    phase: 'east_blue',
    defaultSea: 'East Blue',
    summary: 'Los primeros piratas novatos se hacen notar entre Shells Town, Baratie, Arlong Park y Loguetown.',
  },
  {
    id: 'arabasta',
    label: 'Durante Arabasta (Año 1522 · Mes 4)',
    shortLabel: 'Arabasta',
    year: 1522,
    month: 4,
    phase: 'paraiso',
    defaultSea: 'Grand Line (Paraíso)',
    summary: 'Baroque Works opera en las sombras mientras el reino desértico camina hacia una guerra civil.',
  },
  {
    id: 'skypiea',
    label: 'Durante Skypiea (Año 1522 · Mes 5)',
    shortLabel: 'Skypiea',
    year: 1522,
    month: 5,
    phase: 'paraiso',
    defaultSea: 'Mar Blanco (Skypiea)',
    summary: 'Rumores de islas en el cielo y la corriente Knock Up Stream sacuden Jaya mientras el Gobierno vigila.',
  },
  {
    id: 'water7-enies',
    label: 'Durante Water 7 y Enies Lobby (Año 1522 · Mes 6)',
    shortLabel: 'Water 7 / Enies Lobby',
    year: 1522,
    month: 6,
    phase: 'paraiso',
    defaultSea: 'Grand Line (Paraíso)',
    summary: 'CP9 se infiltra en Water 7 y el Aqua Laguna amenaza la capital de los carpinteros.',
  },
  {
    id: 'thriller-bark',
    label: 'Durante Thriller Bark (Año 1522 · Mes 7)',
    shortLabel: 'Thriller Bark',
    year: 1522,
    month: 7,
    phase: 'paraiso',
    defaultSea: 'Grand Line (Paraíso)',
    summary: 'El Triángulo Florian oculta un barco-isla fantasma bajo el mando del Shichibukai Gecko Moria.',
  },
  {
    id: 'pre-marineford',
    label: 'Antes de Marineford (Año 1522 · Mes 8)',
    shortLabel: 'Antes de Marineford',
    year: 1522,
    month: 8,
    phase: 'marineford',
    defaultSea: 'Grand Line (Paraíso)',
    summary: 'La Peor Generación se reúne en Sabaody y se anuncia la inminente ejecución de Portgas D. Ace.',
  },
  {
    id: 'post-marineford',
    label: 'Después de Marineford (Año 1522 · Mes 10)',
    shortLabel: 'Después de Marineford',
    year: 1522,
    month: 10,
    phase: 'marineford',
    defaultSea: 'Grand Line (Paraíso)',
    summary: 'La muerte de Barbablanca y la ascensión de Barbanegra alteran para siempre el equilibrio de los mares.',
  },
  {
    id: 'durante-timeskip',
    label: 'Durante el salto temporal (Año 1523 · Mes 6)',
    shortLabel: 'Durante el salto temporal',
    year: 1523,
    month: 6,
    phase: 'timeskip',
    defaultSea: 'Nuevo Mundo',
    summary: 'AÑO DE TRANSICIÓN: la Marina se endurece bajo Akainu, Barbanegra expande su territorio y muchos entrenan en silencio.',
  },
  {
    id: 'post-timeskip',
    label: 'Después del salto temporal (Año 1524 · Mes 9)',
    shortLabel: 'Después del salto temporal',
    year: 1524,
    month: 9,
    phase: 'post_timeskip',
    defaultSea: 'Grand Line (Paraíso)',
    summary: 'Sabaody vuelve a bullir con el regreso de tripulaciones endurecidas listas para entrar al Nuevo Mundo.',
  },
  {
    id: 'saga-actual',
    label: 'Durante la saga actual (Año 1525 · Mes 1)',
    shortLabel: 'Saga actual',
    year: 1525,
    month: 1,
    phase: 'actual',
    defaultSea: 'Nuevo Mundo',
    summary: 'Nuevos Emperadores gobiernan los mares, la caída de Wano sacudió el tablero mundial y Egghead enciende la crisis.',
  },
  {
    id: 'custom',
    label: 'Universo alternativo con cronología personalizada',
    shortLabel: 'Cronología personalizada',
    year: 1522,
    month: 1,
    phase: 'custom',
    defaultSea: 'East Blue',
    summary: 'Definí tu propio año, mes y punto de partida con libertad total sobre la línea temporal.',
  },
];

export interface CanonCharacterCatalogItem {
  id: string;
  name: string;
  group: 'Sombrero de Paja' | 'Leyendas y Yonko' | 'Marina y Revolucionarios' | 'Supernovas y Aliados';
  birthYear: number; // En Año 1522, Luffy tiene 17 años
  birthMonth: number;
  race: string;
  origin: string;
  defaultRole: CharacterRole;
  discipline: string;
  devilFruitName: string;
  devilFruitType: DevilFruitType | 'Ninguna' | 'Desconocida';
  bountyPre: number;
  bountyPost: number;
  hakiPre: string;
  hakiPost: string;
  locationByPhase: Partial<Record<TimelinePreset['phase'], string>>;
  signatureTechnique: string;
  wants: string;
  need: string;
  noteIfDeceasedPostMarineford?: boolean;
}

export const CANON_CHARACTER_CATALOG: CanonCharacterCatalogItem[] = [
  {
    id: 'canon-luffy',
    name: 'Monkey D. Luffy',
    group: 'Sombrero de Paja',
    birthYear: 1505,
    birthMonth: 5,
    race: 'Humano',
    origin: 'Villa Foosha',
    defaultRole: 'Aliado',
    discipline: 'Artes marciales',
    devilFruitName: 'Gomu Gomu no Mi',
    devilFruitType: 'Paramecia',
    bountyPre: 0,
    bountyPost: 400000000,
    hakiPre: 'Sin despertar',
    hakiPost: 'Los tres tipos básicos (avanzando)',
    locationByPhase: {
      pre_zarpe: 'Villa Foosha',
      east_blue: 'East Blue (en viaje)',
      paraiso: 'Grand Line (Paraíso)',
      marineford: 'Marineford / Amazon Lily',
      timeskip: 'Isla Rusukaina',
      post_timeskip: 'Sabaody / Isla Gyojin',
      actual: 'Nuevo Mundo',
    },
    signatureTechnique: 'Gomu Gomu no Pistol',
    wants: 'Convertirse en el Rey de los Piratas.',
    need: 'Proteger a quienes ama sin cargar todo solo.',
  },
  {
    id: 'canon-zoro',
    name: 'Roronoa Zoro',
    group: 'Sombrero de Paja',
    birthYear: 1503,
    birthMonth: 11,
    race: 'Humano',
    origin: 'Villa Shimotsuki',
    defaultRole: 'Rival',
    discipline: 'Espadachín',
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    bountyPre: 0,
    bountyPost: 120000000,
    hakiPre: 'Sin despertar',
    hakiPost: 'Busoshoku y Kenbunshoku',
    locationByPhase: {
      pre_zarpe: 'East Blue (cazando recompensas)',
      east_blue: 'East Blue',
      paraiso: 'Grand Line (Paraíso)',
      marineford: 'Isla Kuraigana',
      timeskip: 'Isla Kuraigana',
      post_timeskip: 'Sabaody / Nuevo Mundo',
      actual: 'Nuevo Mundo',
    },
    signatureTechnique: 'Santoryu: Oni Giri',
    wants: 'Ser el mejor espadachín del mundo.',
    need: 'Equilibrar su orgullo con la confianza hacia su tripulación.',
  },
  {
    id: 'canon-nami',
    name: 'Nami',
    group: 'Sombrero de Paja',
    birthYear: 1504,
    birthMonth: 7,
    race: 'Humano',
    origin: 'Villa Cocoyasi',
    defaultRole: 'Aliado',
    discipline: 'Navegante / Clima',
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    bountyPre: 0,
    bountyPost: 16000000,
    hakiPre: 'Ninguno',
    hakiPost: 'Ninguno',
    locationByPhase: {
      pre_zarpe: 'Villa Cocoyasi / East Blue',
      east_blue: 'East Blue',
      paraiso: 'Grand Line (Paraíso)',
      marineford: 'Weatheria',
      timeskip: 'Weatheria',
      post_timeskip: 'Sabaody / Nuevo Mundo',
      actual: 'Nuevo Mundo',
    },
    signatureTechnique: 'Clima-Tact',
    wants: 'Trazar un mapa completo del mundo.',
    need: 'Permitirse depender de otros cuando la carga la supera.',
  },
  {
    id: 'canon-sanji',
    name: 'Sanji',
    group: 'Sombrero de Paja',
    birthYear: 1503,
    birthMonth: 3,
    race: 'Humano',
    origin: 'North Blue',
    defaultRole: 'Aliado',
    discipline: 'Artes marciales',
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    bountyPre: 0,
    bountyPost: 77000000,
    hakiPre: 'Ninguno',
    hakiPost: 'Kenbunshoku y Busoshoku',
    locationByPhase: {
      pre_zarpe: 'Baratie',
      east_blue: 'Baratie',
      paraiso: 'Grand Line (Paraíso)',
      marineford: 'Reino Kamabakka',
      timeskip: 'Reino Kamabakka',
      post_timeskip: 'Sabaody / Nuevo Mundo',
      actual: 'Nuevo Mundo',
    },
    signatureTechnique: 'Diable Jambe',
    wants: 'Encontrar el All Blue.',
    need: 'Aceptar su propio valor sin sacrificarse innecesariamente.',
  },
  {
    id: 'canon-shanks',
    name: 'Shanks',
    group: 'Leyendas y Yonko',
    birthYear: 1485,
    birthMonth: 3,
    race: 'Humano',
    origin: 'West Blue',
    defaultRole: 'Mentor',
    discipline: 'Espadachín',
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    bountyPre: 4048900000,
    bountyPost: 4048900000,
    hakiPre: 'Maestro de los tres tipos de Haki',
    hakiPost: 'Maestro de los tres tipos de Haki',
    locationByPhase: {
      pre_zarpe: 'Nuevo Mundo (Red Force)',
      east_blue: 'Nuevo Mundo',
      paraiso: 'Nuevo Mundo',
      marineford: 'Nuevo Mundo / Marineford',
      timeskip: 'Nuevo Mundo',
      post_timeskip: 'Nuevo Mundo',
      actual: 'Nuevo Mundo',
    },
    signatureTechnique: 'Kamusari',
    wants: 'Mantener el equilibrio hasta la llegada de la nueva era.',
    need: 'Sostener el peso de las decisiones que dejó abiertas.',
  },
  {
    id: 'canon-ace',
    name: 'Portgas D. Ace',
    group: 'Supernovas y Aliados',
    birthYear: 1502,
    birthMonth: 1,
    race: 'Humano',
    origin: 'Baterilla / East Blue',
    defaultRole: 'Aliado',
    discipline: 'Luchador libre',
    devilFruitName: 'Mera Mera no Mi',
    devilFruitType: 'Logia',
    bountyPre: 550000000,
    bountyPost: 550000000,
    hakiPre: 'Haoshoku latente y dominio sólido de su Logia',
    hakiPost: 'Fallecido en el canon tras Marineford',
    locationByPhase: {
      pre_zarpe: 'Grand Line (Piratas Spade)',
      east_blue: 'Grand Line',
      paraiso: 'Grand Line (Barbablanca)',
      marineford: 'Impel Down / Marineford',
      timeskip: 'Marineford (según canon)',
      post_timeskip: 'Marineford (según canon)',
      actual: 'Marineford (según canon)',
    },
    signatureTechnique: 'Hiken',
    wants: 'Encontrar una respuesta sobre si merece vivir.',
    need: 'Reconocer que su existencia ya es amada sin demostrar nada.',
    noteIfDeceasedPostMarineford: true,
  },
  {
    id: 'canon-sabo',
    name: 'Sabo',
    group: 'Marina y Revolucionarios',
    birthYear: 1502,
    birthMonth: 3,
    race: 'Humano',
    origin: 'Reino de Goa',
    defaultRole: 'Aliado',
    discipline: 'Artes marciales',
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    bountyPre: 602000000,
    bountyPost: 602000000,
    hakiPre: 'Busoshoku (Ryusoken) y Kenbunshoku',
    hakiPost: 'Busoshoku avanzado y Kenbunshoku',
    locationByPhase: {
      pre_zarpe: 'Baltigo (Ejército Revolucionario)',
      east_blue: 'Baltigo',
      paraiso: 'Grand Line (misión secreta)',
      marineford: 'Baltigo (sin recuerdos aún)',
      timeskip: 'Baltigo',
      post_timeskip: 'Nuevo Mundo',
      actual: 'Nuevo Mundo',
    },
    signatureTechnique: 'Ryusoken',
    wants: 'Derrocar el dominio injusto de los Tenryuubito.',
    need: 'Reconciliar su deber revolucionario con sus lazos de hermano.',
  },
  {
    id: 'canon-law',
    name: 'Trafalgar D. Water Law',
    group: 'Supernovas y Aliados',
    birthYear: 1498,
    birthMonth: 10,
    race: 'Humano',
    origin: 'Flevance (North Blue)',
    defaultRole: 'Rival',
    discipline: 'Espadachín',
    devilFruitName: 'Ope Ope no Mi',
    devilFruitType: 'Paramecia',
    bountyPre: 200000000,
    bountyPost: 440000000,
    hakiPre: 'Control táctico de fruta',
    hakiPost: 'Busoshoku y Kenbunshoku sólidos',
    locationByPhase: {
      pre_zarpe: 'North Blue',
      east_blue: 'North Blue / Grand Line',
      paraiso: 'Grand Line (Paraíso)',
      marineford: 'Archipiélago Sabaody',
      timeskip: 'Nuevo Mundo (Punk Hazard)',
      post_timeskip: 'Punk Hazard / Dressrosa',
      actual: 'Nuevo Mundo',
    },
    signatureTechnique: 'ROOM: Shambles',
    wants: 'Vengar la muerte de Rosinante y descubrir la voluntad de la D.',
    need: 'Aprender a vivir más allá de su venganza.',
  },
  {
    id: 'canon-hancock',
    name: 'Boa Hancock',
    group: 'Supernovas y Aliados',
    birthYear: 1493,
    birthMonth: 9,
    race: 'Humano',
    origin: 'Amazon Lily',
    defaultRole: 'Neutral',
    discipline: 'Artes marciales',
    devilFruitName: 'Mero Mero no Mi',
    devilFruitType: 'Paramecia',
    bountyPre: 80000000,
    bountyPost: 80000000,
    hakiPre: 'Los tres tipos de Haki',
    hakiPost: 'Los tres tipos de Haki',
    locationByPhase: {
      pre_zarpe: 'Amazon Lily (Calm Belt)',
      east_blue: 'Amazon Lily',
      paraiso: 'Amazon Lily',
      marineford: 'Amazon Lily / Marineford',
      timeskip: 'Amazon Lily',
      post_timeskip: 'Amazon Lily',
      actual: 'Amazon Lily',
    },
    signatureTechnique: 'Mero Mero Mellow',
    wants: 'Proteger a su nación y ocultar su pasado como esclava.',
    need: 'Dejar caer la coraza de orgullo frente a quienes confía.',
  },
  {
    id: 'canon-garp',
    name: 'Monkey D. Garp',
    group: 'Marina y Revolucionarios',
    birthYear: 1446,
    birthMonth: 5,
    race: 'Humano',
    origin: 'Reino de Goa (East Blue)',
    defaultRole: 'Marina / Gobierno',
    discipline: 'Artes marciales',
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    bountyPre: 0,
    bountyPost: 0,
    hakiPre: 'Busoshoku y Haoshoku legendarios',
    hakiPost: 'Busoshoku y Haoshoku legendarios',
    locationByPhase: {
      pre_zarpe: 'East Blue / Cuartel General',
      east_blue: 'Cuartel General de la Marina',
      paraiso: 'Cuartel General / Water 7',
      marineford: 'Marineford',
      timeskip: 'Cuartel General (instructor)',
      post_timeskip: 'Cuartel General',
      actual: 'Nuevo Mundo',
    },
    signatureTechnique: 'Galaxy Impact',
    wants: 'Proteger a los inocentes sin servir a los Dragones Celestiales.',
    need: 'Asumir la brecha entre su familia y su uniforme.',
  },
  {
    id: 'canon-dragon',
    name: 'Monkey D. Dragon',
    group: 'Marina y Revolucionarios',
    birthYear: 1469,
    birthMonth: 10,
    race: 'Humano',
    origin: 'Reino de Goa',
    defaultRole: 'Neutral',
    discipline: 'Luchador libre',
    devilFruitName: 'Desconocida',
    devilFruitType: 'Desconocida',
    bountyPre: 0,
    bountyPost: 0,
    hakiPre: 'Desconocido (altamente temido)',
    hakiPost: 'Desconocido (altamente temido)',
    locationByPhase: {
      pre_zarpe: 'Baltigo',
      east_blue: 'Loguetown / Baltigo',
      paraiso: 'Baltigo',
      marineford: 'Baltigo',
      timeskip: 'Baltigo',
      post_timeskip: 'Baltigo',
      actual: 'Isla Kamabakka',
    },
    signatureTechnique: 'Desconocida',
    wants: 'Derribar el sistema del Gobierno Mundial.',
    need: 'No perder su humanidad mientras calcula guerras.',
  },
  {
    id: 'canon-mihawk',
    name: 'Dracule Mihawk',
    group: 'Leyendas y Yonko',
    birthYear: 1481,
    birthMonth: 3,
    race: 'Humano',
    origin: 'Desconocido',
    defaultRole: 'Rival',
    discipline: 'Espadachín',
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    bountyPre: 0,
    bountyPost: 0,
    hakiPre: 'Kenbunshoku y Busoshoku de élite',
    hakiPost: 'Kenbunshoku y Busoshoku de élite',
    locationByPhase: {
      pre_zarpe: 'Isla Kuraigana / Grand Line',
      east_blue: 'East Blue (Baratie)',
      paraiso: 'Isla Kuraigana',
      marineford: 'Marineford',
      timeskip: 'Isla Kuraigana',
      post_timeskip: 'Isla Kuraigana',
      actual: 'Nuevo Mundo',
    },
    signatureTechnique: 'Tajo de Yoru',
    wants: 'Encontrar un espadachín que lo supere sin trucos.',
    need: 'Romper su aislamiento tras tantos años en la cima.',
  },
  {
    id: 'canon-blackbeard',
    name: 'Marshall D. Teach (Barbanegra)',
    group: 'Leyendas y Yonko',
    birthYear: 1484,
    birthMonth: 8,
    race: 'Humano',
    origin: 'Desconocido',
    defaultRole: 'Antagonista',
    discipline: 'Luchador libre',
    devilFruitName: 'Por revelar',
    devilFruitType: 'Desconocida',
    bountyPre: 0,
    bountyPost: 2247600000,
    hakiPre: 'Fuerte oculto en la tripulación de Barbablanca',
    hakiPost: 'Busoshoku y Kenbunshoku',
    locationByPhase: {
      pre_zarpe: 'Moby Dick (Barbablanca)',
      east_blue: 'Moby Dick',
      paraiso: 'Grand Line (cazando a Ace)',
      marineford: 'Impel Down / Marineford',
      timeskip: 'Nuevo Mundo (conquistando territorios)',
      post_timeskip: 'Isla Hachinosu',
      actual: 'Isla Hachinosu',
    },
    signatureTechnique: 'Yami Yami / Gura Gura (según época)',
    wants: 'Conquistar el mundo y el One Piece a toda costa.',
    need: 'Ninguna redención; confía únicamente en su ambición y destino.',
  },
  {
    id: 'canon-kaido',
    name: 'Kaido',
    group: 'Leyendas y Yonko',
    birthYear: 1465,
    birthMonth: 5,
    race: 'Oni',
    origin: 'Reino de Vodka',
    defaultRole: 'Antagonista',
    discipline: 'Luchador libre',
    devilFruitName: 'Uo Uo no Mi, modelo Seiryu',
    devilFruitType: 'Zoan Mitológica',
    bountyPre: 4611100000,
    bountyPost: 4611100000,
    hakiPre: 'Maestro absoluto de los tres tipos de Haki',
    hakiPost: 'Maestro absoluto de los tres tipos de Haki',
    locationByPhase: {
      pre_zarpe: 'País de Wano (Onigashima)',
      east_blue: 'País de Wano',
      paraiso: 'País de Wano',
      marineford: 'Nuevo Mundo',
      timeskip: 'País de Wano',
      post_timeskip: 'País de Wano',
      actual: 'Desconocido (según canon)',
    },
    signatureTechnique: 'Raimei Hakke',
    wants: 'Desatar la mayor guerra que el mundo haya visto.',
    need: 'Encontrar un rival digno de la muerte que busca.',
  },
  {
    id: 'canon-bigmom',
    name: 'Charlotte Linlin (Big Mom)',
    group: 'Leyendas y Yonko',
    birthYear: 1456,
    birthMonth: 2,
    race: 'Humano',
    origin: 'Elbaph (criada allí)',
    defaultRole: 'Antagonista',
    discipline: 'Luchador libre',
    devilFruitName: 'Soru Soru no Mi',
    devilFruitType: 'Paramecia',
    bountyPre: 4388000000,
    bountyPost: 4388000000,
    hakiPre: 'Maestro de los tres tipos de Haki',
    hakiPost: 'Maestro de los tres tipos de Haki',
    locationByPhase: {
      pre_zarpe: 'Totto Land (Whole Cake Island)',
      east_blue: 'Totto Land',
      paraiso: 'Totto Land',
      marineford: 'Totto Land',
      timeskip: 'Totto Land',
      post_timeskip: 'Totto Land',
      actual: 'Desconocido (según canon)',
    },
    signatureTechnique: 'Ikoku Sovereignty',
    wants: 'Reunir a todas las razas en su mesa y hallar el One Piece.',
    need: 'Superar sus vacíos infantiles de afecto y control.',
  },
  {
    id: 'canon-whitebeard',
    name: 'Edward Newgate (Barbablanca)',
    group: 'Leyendas y Yonko',
    birthYear: 1450,
    birthMonth: 4,
    race: 'Humano',
    origin: 'Isla Sphinx',
    defaultRole: 'Neutral',
    discipline: 'Luchador libre',
    devilFruitName: 'Gura Gura no Mi',
    devilFruitType: 'Paramecia',
    bountyPre: 5046000000,
    bountyPost: 5046000000,
    hakiPre: 'Maestro de los tres tipos de Haki',
    hakiPost: 'Fallecido en el canon en Marineford',
    locationByPhase: {
      pre_zarpe: 'Nuevo Mundo (Moby Dick)',
      east_blue: 'Nuevo Mundo',
      paraiso: 'Nuevo Mundo',
      marineford: 'Marineford',
      timeskip: 'Isla Sphinx (según canon)',
      post_timeskip: 'Isla Sphinx (según canon)',
      actual: 'Isla Sphinx (según canon)',
    },
    signatureTechnique: 'Temblor de Murakumogiri',
    wants: 'Una familia unida y en paz.',
    need: 'Dejar que la nueva generación proteja el legado.',
    noteIfDeceasedPostMarineford: true,
  },
];

export const AFFILIATION_OPTIONS: Array<{
  value: FactionAffiliation;
  label: string;
  desc: string;
}> = [
  { value: 'Pirata', label: 'Pirata', desc: 'Libertad en alta mar, bandera propia y riesgo de recompensa.' },
  { value: 'Marina', label: 'Marine', desc: 'Uniforme del Gobierno Mundial, rango y justicia propia.' },
  { value: 'Revolucionario', label: 'Revolucionario', desc: 'Operaciones clandestinas contra los Dragones Celestiales.' },
  { value: 'Cazarrecompensas', label: 'Cazarrecompensas', desc: 'Cobrar carteles de SE BUSCA sin rendir cuentas a ningún rey.' },
  { value: 'Civil', label: 'Civil', desc: 'Habitante de una isla cuya vida cambia al involucrarse con los mares.' },
  { value: 'Independiente', label: 'Independiente', desc: 'Viajero, comerciante, médico o aventurero sin bando fijo.' },
  { value: 'Otra', label: 'Otra opción personalizada', desc: 'Definí tu propia afiliación libremente.' },
];

export const DEVIL_FRUIT_CHOICES: Array<{
  value: DevilFruitChoice;
  label: string;
  desc: string;
  fruitType?: DevilFruitType;
}> = [
  { value: 'ninguna', label: 'No tiene Fruta del Diablo', desc: 'Puede nadar con normalidad y dependerá de su estilo y Haki.' },
  { value: 'descubrir', label: 'Quiere descubrir una durante la aventura', desc: 'Comienza sin fruta; podrás hallarla, robarla o ganarla en escena.' },
  { value: 'paramecia', label: 'Sí, una Paramecia', desc: 'Poderes únicos sobre el cuerpo, objetos o entorno.', fruitType: 'Paramecia' },
  { value: 'zoan', label: 'Sí, una Zoan (normal o antigua)', desc: 'Transformación animal o prehistórica con gran físico.', fruitType: 'Zoan' },
  { value: 'zoan_mitologica', label: 'Sí, una Zoan mitológica', desc: 'Criatura legendaria extremadamente rara con poderes adicionales.', fruitType: 'Zoan Mitológica' },
  { value: 'logia', label: 'Sí, una Logia', desc: 'Control e intangibilidad elemental (vulnerable a Haki y contadores).', fruitType: 'Logia' },
  { value: 'original', label: 'Sí, quiero crear una fruta original', desc: 'Inventá nombre, categoría, reglas, límites y técnicas.' },
];

export const CANON_RELATION_LABELS: Record<CanonRelationKind, string> = {
  no_se_conocen: 'No se conocen',
  amigos: 'Son amigos',
  rivales: 'Son rivales',
  enemigos: 'Son enemigos',
  familiares: 'Son familiares',
  companeros: 'Fueron compañeros',
  deuda_historia: 'Existe una deuda o historia compartida',
  personalizada: 'Otra relación personalizada',
};

export interface PowerTierOption {
  value: StartingPowerTier;
  label: string;
  desc: string;
  suggestedAttrs: Attributes;
  suggestedBounty: number;
  suggestedBerries: number;
}

export const POWER_TIER_OPTIONS: PowerTierOption[] = [
  {
    value: 'civil',
    label: 'Persona normal sin entrenamiento',
    desc: 'Físico común; sobrevivir en los mares exige ingenio, ayuda y prudencia.',
    suggestedAttrs: { fuerza: 7, velocidad: 7, resistencia: 7, intelecto: 10, percepcion: 9, voluntad: 9, carisma: 9 },
    suggestedBounty: 0,
    suggestedBerries: 15000,
  },
  {
    value: 'principiante',
    label: 'Principiante con entrenamiento',
    desc: 'Bases sólidas de combate o navegación; ideal para empezar en East Blue.',
    suggestedAttrs: { fuerza: 10, velocidad: 10, resistencia: 10, intelecto: 10, percepcion: 10, voluntad: 11, carisma: 10 },
    suggestedBounty: 0,
    suggestedBerries: 25000,
  },
  {
    value: 'experimentado',
    label: 'Luchador experimentado',
    desc: 'Ha sobrevivido a duelos reales y conoce el peso del miedo y la fatiga.',
    suggestedAttrs: { fuerza: 13, velocidad: 12, resistencia: 12, intelecto: 11, percepcion: 12, voluntad: 13, carisma: 10 },
    suggestedBounty: 0,
    suggestedBerries: 120000,
  },
  {
    value: 'usuario_haki',
    label: 'Usuario de Haki',
    desc: 'Respetado en Grand Line; domina al menos una forma básica de voluntad.',
    suggestedAttrs: { fuerza: 14, velocidad: 13, resistencia: 13, intelecto: 12, percepcion: 14, voluntad: 15, carisma: 11 },
    suggestedBounty: 0,
    suggestedBerries: 300000,
  },
  {
    value: 'usuario_fruta',
    label: 'Usuario de Fruta del Diablo',
    desc: 'Sus combates giran en torno al ingenio y las limitaciones de su poder.',
    suggestedAttrs: { fuerza: 12, velocidad: 13, resistencia: 12, intelecto: 12, percepcion: 12, voluntad: 13, carisma: 11 },
    suggestedBounty: 0,
    suggestedBerries: 150000,
  },
  {
    value: 'pirata_reconocido',
    label: 'Pirata reconocido',
    desc: 'Tu nombre ya circula en el Periódico Mundial y la Marina te tiene en la mira.',
    suggestedAttrs: { fuerza: 14, velocidad: 14, resistencia: 14, intelecto: 12, percepcion: 13, voluntad: 14, carisma: 13 },
    suggestedBounty: 30000000,
    suggestedBerries: 500000,
  },
  {
    value: 'excepcional',
    label: 'Personaje excepcionalmente poderoso',
    desc: 'A la altura de veteranos del Nuevo Mundo; los enemigos escalan en consecuencia.',
    suggestedAttrs: { fuerza: 17, velocidad: 16, resistencia: 17, intelecto: 14, percepcion: 16, voluntad: 18, carisma: 15 },
    suggestedBounty: 300000000,
    suggestedBerries: 2000000,
  },
  {
    value: 'personalizado',
    label: 'Nivel personalizado',
    desc: 'Definí vos mismo el trasfondo de poder, atributos, Berries y recompensa.',
    suggestedAttrs: { fuerza: 11, velocidad: 11, resistencia: 11, intelecto: 11, percepcion: 11, voluntad: 11, carisma: 11 },
    suggestedBounty: 0,
    suggestedBerries: 50000,
  },
];

export function createEmptyCharacterDraft(): CharacterDraft {
  const defaultEra = ONE_PIECE_TIMELINE_PRESETS[0];
  return {
    name: '',
    alias: '',
    age: 17,
    race: 'Humano',
    birthplace: '',
    origin: '',
    parents: '',
    familyAndSiblings: '',
    personality: '',
    motivation: '',
    moralRedLines: '',
    occupation: '',
    seaRegion: defaultEra.defaultSea,
    affiliation: 'Independiente',
    customAffiliation: '',
    companionSetup: 'solo',
    companionNotes: '',
    crewName: '',
    shipName: '',
    eraId: defaultEra.id,
    eraLabel: defaultEra.label,
    startYear: defaultEra.year,
    startMonth: defaultEra.month,
    canonMode: 'canon_estricto',
    discipline: 'Luchador libre',
    customStyle: '',
    devilFruitChoice: 'ninguna',
    hasDevilFruit: false,
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    devilFruitDesc: '',
    devilFruitWeakness: 'Agua del mar y Kairoseki.',
    devilFruitTechniques: '',
    devilFruitMastery: 10,
    kenbunshokuLevel: 0,
    futureSight: false,
    busoshokuLevel: 0,
    emission: false,
    internalDestruction: false,
    haoshokuChoice: 'no',
    haoshokuLevel: 0,
    haoshokuCoating: false,
    rokushikiTrained: false,
    rokushikiNotes: '',
    startingHaki: 'Ninguno',
    canonRelationships: [],
    powerTier: 'principiante',
    powerTierNote: '',
    startingBounty: 0,
    startingBerries: 25000,
    adventurePrefs: {
      meetStrawHats: 'quizas',
      formOwnCrew: true,
      canonProminence: 'media',
      focusWeights: {
        exploracion: 4,
        combates: 4,
        politica: 3,
        relaciones: 4,
      },
      dangerousWorld: true,
      permanentConsequences: true,
    },
    dynamicAnswers: [],
    biography: '',
    wantsConscious: '',
    trueNeed: '',
    realObstacle: '',
    imaginedObstacle: '',
    strengthNote: '',
    weaknessNote: '',
    attributes: {
      fuerza: 10,
      velocidad: 10,
      resistencia: 10,
      intelecto: 10,
      percepcion: 10,
      voluntad: 11,
      carisma: 10,
    },
  };
}

/**
 * Generates context-dependent follow-up questions strictly from what the player actually chose.
 * Never assumes unapproved facts, parents, fruits, or canon relationships.
 */
export function buildSmartFollowUpQuestions(draft: CharacterDraft): Array<{
  id: string;
  contextTag: string;
  question: string;
}> {
  const qs: Array<{ id: string; contextTag: string; question: string }> = [];
  const combinedOriginText = `${draft.parents} ${draft.familyAndSiblings} ${draft.biography} ${draft.canonRelationships
    .map((r) => `${r.canonName} ${r.relationKind} ${r.customRelation} ${r.details}`)
    .join(' ')}`.toLowerCase();

  const hasCanonRel = (id: string, keyword: string) =>
    combinedOriginText.includes(keyword) ||
    draft.canonRelationships.some((r) => r.canonId === id && r.relationKind !== 'no_se_conocen');

  // Specific canon bloodlines / ties
  if (hasCanonRel('canon-shanks', 'shanks')) {
    qs.push({
      id: 'q-shanks-crew',
      contextTag: 'Lazo con Shanks',
      question:
        '¿Qué relación tenés con la tripulación de los Piratas del Pelirrojo (por ejemplo, Benn Beckman, Yasopp o Lucky Roux), y tu vínculo con Shanks es público o secreto?',
    });
  }
  if (hasCanonRel('canon-garp', 'garp') || hasCanonRel('canon-dragon', 'dragon')) {
    qs.push({
      id: 'q-monkey-d',
      contextTag: 'Familia Monkey / Marina',
      question:
        '¿Conocés el peso del nombre Monkey o la «D.» frente al Gobierno Mundial? ¿Tu parentesco es secreto o ya te trajo problemas?',
    });
  }
  if (hasCanonRel('canon-luffy', 'luffy')) {
    qs.push({
      id: 'q-luffy-bond',
      contextTag: 'Lazo con Luffy',
      question:
        '¿Qué hecho concreto selló tu relación con Luffy (una promesa, un duelo, un favor o un malentendido)?',
    });
  }
  if (hasCanonRel('canon-ace', 'ace')) {
    qs.push({
      id: 'q-ace-fate',
      contextTag: 'Lazo con Ace',
      question:
        '¿Sabés que Ace es hijo de Gol D. Roger o lo desconocés en este momento de la historia? ¿Qué estarías dispuesto a arriesgar por él?',
    });
  }
  if (hasCanonRel('canon-law', 'law') || hasCanonRel('canon-law', 'corazón')) {
    qs.push({
      id: 'q-law-tie',
      contextTag: 'Lazo con Law',
      question:
        '¿Tu historia con Law se cruza con los Piratas Heart, Flevance o una alianza puramente táctica?',
    });
  }
  if (hasCanonRel('canon-mihawk', 'mihawk')) {
    qs.push({
      id: 'q-mihawk-duel',
      contextTag: 'Lazo con Mihawk',
      question:
        '¿Cómo juzgás tu estilo frente a Yoru? ¿Mihawk te reconoce como un aprendiz, un rival lejano o ni siquiera recuerda tu nombre?',
    });
  }
  if (
    hasCanonRel('canon-kaido', 'kaido') ||
    hasCanonRel('canon-bigmom', 'big mom') ||
    hasCanonRel('canon-bigmom', 'linlin') ||
    hasCanonRel('canon-whitebeard', 'barbablanca') ||
    hasCanonRel('canon-blackbeard', 'barbanegra')
  ) {
    qs.push({
      id: 'q-yonko-shadow',
      contextTag: 'Sombra de un Yonko',
      question:
        'Al cruzarte con la órbita de un Emperador del Mar, ¿qué esperan de vos sus comandantes y qué precio te cobrarían si fallás o desobedecés?',
    });
  }
  if (combinedOriginText.includes('roger')) {
    qs.push({
      id: 'q-roger-secret',
      contextTag: 'Legado de Roger',
      question:
        '¿Tu relación con el legado del Rey de los Piratas es completamente secreta? ¿Quién, si acaso alguien, sospecha la verdad?',
    });
  }
  if (combinedOriginText.includes('tenryuubito') || combinedOriginText.includes('dragón celestial')) {
    qs.push({
      id: 'q-cd-origin',
      contextTag: 'Nobles Mundiales',
      question:
        '¿Conservás algún privilegio o contacto en Mariejois, o rompiste por completo con los Dragones Celestiales y te persiguen por ello?',
    });
  }

  // Affiliation follow-ups
  if (draft.affiliation === 'Marina') {
    qs.push({
      id: 'q-marine-justice',
      contextTag: 'Camino en la Marina',
      question:
        '¿Cuál es tu rango inicial, bajo qué superior o base servís, y qué tipo de Justicia defendés (Absoluta, Moral, Perezosa o propia)?',
    });
  } else if (draft.affiliation === 'Revolucionario') {
    qs.push({
      id: 'q-rev-cell',
      contextTag: 'Ejército Revolucionario',
      question:
        '¿Actuás como agente encubierto o en una célula abierta? ¿Con qué comandante reportás directamente?',
    });
  } else if (draft.affiliation === 'Pirata') {
    qs.push({
      id: 'q-pirate-code',
      contextTag: 'Código pirata',
      question:
        '¿Qué clase de pirata sos (saqueador, explorador, protector de islas o ambicioso de poder) y cómo es la bandera que querés alzar?',
    });
  } else if (draft.affiliation === 'Cazarrecompensas') {
    qs.push({
      id: 'q-bounty-code',
      contextTag: 'Cazarrecompensas',
      question:
        '¿Cazás únicamente piratas crueles o aceptás cualquier cartel con tal de cobrar Berries? ¿Trabajás con la Marina o por tu cuenta?',
    });
  }

  // Companions
  if (draft.companionSetup !== 'solo') {
    qs.push({
      id: 'q-companions-detail',
      contextTag: draft.companionSetup === 'tripulacion' ? 'Tu tripulación' : 'Tus compañeros',
      question:
        'Contanos brevemente quiénes te acompañan desde el primer día: ¿cómo se conocieron, qué puesto cumplen y cuál es la mayor fricción entre ustedes?',
    });
  }

  // Devil Fruit follow-up (ONLY if player explicitly owns one!)
  if (draft.hasDevilFruit && draft.devilFruitChoice !== 'ninguna' && draft.devilFruitChoice !== 'descubrir') {
    qs.push({
      id: 'q-fruit-origin',
      contextTag: `Fruta: ${draft.devilFruitName || 'propia'}`,
      question:
        '¿Cómo conseguiste esta Fruta del Diablo, quién más sabe que la poseés y qué situación cotidiana te aterra por no poder nadar?',
    });
  }

  // Haki follow-up (ONLY if player chose starting Haki)
  if (draft.kenbunshokuLevel > 0 || draft.busoshokuLevel > 0 || draft.haoshokuChoice !== 'no') {
    qs.push({
      id: 'q-haki-awakening',
      contextTag: 'Origen de tu Haki',
      question:
        '¿Cómo despertaste o aprendiste tu Haki (entrenamiento con un mentor, una batalla al borde de la muerte o instinto puro)?',
    });
  }

  // High bounty follow-up
  if (draft.startingBounty > 0) {
    qs.push({
      id: 'q-bounty-reason',
      contextTag: 'Recompensa inicial',
      question:
        '¿Qué incidente o delito llevó al Gobierno Mundial a fijar tu recompensa actual en Berries?',
    });
  }

  // Always offer 1 narrative hook if few questions matched
  if (qs.length < 2) {
    qs.push({
      id: 'q-first-spark',
      contextTag: 'Detonante de partida',
      question:
        '¿Qué acontecimiento inmediato te obliga a moverte hoy mismo desde tu isla de origen y no esperar un mes más?',
    });
  }

  return qs;
}

export function getCanonCharacterLocationForPhase(
  item: CanonCharacterCatalogItem,
  phase: TimelinePreset['phase'],
): string {
  return item.locationByPhase[phase] ?? item.origin;
}

export function getTimelinePreset(eraId: string): TimelinePreset {
  return ONE_PIECE_TIMELINE_PRESETS.find((t) => t.id === eraId) ?? ONE_PIECE_TIMELINE_PRESETS[0];
}

export function validateCreatorStep(step: number, draft: CharacterDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (step === 1) {
    if (!draft.name.trim() || draft.name.trim().length < 2) {
      errors.name = 'Escribí el nombre del protagonista.';
    }
    if (!Number.isFinite(draft.age) || draft.age < 5 || draft.age > 120) {
      errors.age = 'Indicá una edad válida (5 a 120 años).';
    }
    if (!draft.origin.trim()) {
      errors.origin = 'Indicá la isla o pueblo de origen.';
    }
    if (!draft.wantsConscious.trim()) {
      errors.wantsConscious = 'Definí el sueño o meta principal.';
    }
    if (!draft.personality.trim()) {
      errors.personality = 'Describí brevemente su personalidad.';
    }
  }
  if (step === 2) {
    if (draft.affiliation === 'Otra' && !draft.customAffiliation.trim()) {
      errors.customAffiliation = 'Escribí el nombre de tu afiliación personalizada.';
    }
  }
  if (step === 3) {
    const needsFruitDetails =
      draft.hasDevilFruit &&
      draft.devilFruitChoice !== 'ninguna' &&
      draft.devilFruitChoice !== 'descubrir';
    if (needsFruitDetails && !draft.devilFruitName.trim()) {
      errors.devilFruitName = 'Indicá el nombre de tu Fruta del Diablo.';
    }
    if (needsFruitDetails && !draft.devilFruitDesc.trim()) {
      errors.devilFruitDesc = 'Describí qué hace tu fruta y cómo se usa.';
    }
  }
  if (step === 5) {
    for (const rel of draft.canonRelationships) {
      if (rel.relationKind === 'personalizada' && !rel.customRelation.trim()) {
        errors[`canon-${rel.canonId}`] = `Describí la relación personalizada con ${rel.canonName}.`;
      }
    }
  }
  if (step === 6) {
    if (!Number.isFinite(draft.startYear) || draft.startYear < 1400 || draft.startYear > 1700) {
      errors.startYear = 'Elegí un año coherente (ej. 1500–1530).';
    }
  }
  return errors;
}

export function getCanonicalEraCanonModeDefault(phase: TimelinePreset['phase']): CanonMode {
  return phase === 'custom' ? 'universo_alternativo' : 'canon_estricto';
}
