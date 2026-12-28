import type { StoryArc, StoryDate } from './types';

export interface CanonArcTemplate {
  canonRef: string;
  title: string;
  eraLabel: string;
  arcType: StoryArc['arcType'];
  canonPremise: string;
  centralConflict: string;
  stakes: string;
  opposingForce: string;
  keyCharacters: string[];
  unresolvedThreads: string[];
  divergenceHooks: string[];
}

export const CANON_ARC_TEMPLATES: CanonArcTemplate[] = [
  {
    canonRef: 'op-east-blue',
    title: 'Saga del East Blue — Romance Dawn y Arlong Park',
    eraLabel: 'Año 1522 · East Blue',
    arcType: 'Navegación',
    canonPremise:
      'Luffy zarpa de Villa Foosha con su sombrero de paja para reunir tripulación, cruzar la corrupción de Shells Town, Baratie y liberar Villa Cocoyasi del dominio de Arlong antes de dirigirse a Loguetown.',
    centralConflict:
      'Piratas locales, capitanes corruptos de la Marina y la banda de Gyojin de Arlong oprimen el mar más tranquilo del mundo mientras nacen las futuras leyendas.',
    stakes:
      'Libertad de las aldeas del East Blue, primeras recompensas en Berries y el destino de los navegantes que sueñan con Grand Line.',
    opposingForce: 'Morgan, Buggy, Kuro, Don Krieg y los Piratas de Arlong.',
    keyCharacters: ['Monkey D. Luffy', 'Roronoa Zoro', 'Nami', 'Shanks', 'Arlong'],
    unresolvedThreads: [
      'La deuda de Nami y el control de Arlong en Conomi',
      'La partida de los primeros novatos hacia Reverse Mountain',
    ],
    divergenceHooks: [
      'Intervenir en Shells Town o Baratie antes de Luffy',
      'Reclutar a un miembro canon o formar una tripulación rival en el East Blue',
    ],
  },
  {
    canonRef: 'op-loguetown',
    title: 'Loguetown — La Ciudad del Principio y el Fin',
    eraLabel: 'Año 1522 · East Blue',
    arcType: 'Exploración',
    canonPremise:
      'Último puerto antes de Reverse Mountain y lugar donde ejecutaron a Gol D. Roger. El capitán Smoker vigila la plaza con su Logia de humo mientras piratas y cazarrecompensas se cruzan en la tormenta.',
    centralConflict:
      'Cruzar un puerto vigilado por la Marina sin ser capturado mientras los viejos enemigos de East Blue buscan revancha bajo una tormenta eléctrica.',
    stakes:
      'El paso hacia Grand Line, espadas de grado y la primera colisión directa contra un usuario Logia.',
    opposingForce: 'Capitán Smoker, Tashigi y emboscadas piratas en la plaza.',
    keyCharacters: ['Smoker', 'Tashigi', 'Monkey D. Dragon', 'Buggy'],
    unresolvedThreads: [
      'El misterio del patíbulo y la voluntad de los D.',
      'Cruzar la corriente ascendente de Reverse Mountain',
    ],
    divergenceHooks: [
      'Afrontar a Smoker con estrategia o Kairoseki antes de entrar a Grand Line',
      'Descubrir la presencia de Dragon en la tormenta',
    ],
  },
  {
    canonRef: 'op-arabasta',
    title: 'Arabasta — La conspiración de Baroque Works',
    eraLabel: 'Año 1522 · Grand Line (Paraíso)',
    arcType: 'Conspiración',
    canonPremise:
      'El Shichibukai Crocodile manipula una sequía artificial y a una organización secreta de agentes para empujar al reino de Arabasta a una guerra civil y apoderarse de un arma ancestral.',
    centralConflict:
      'Desenmascarar la traición del héroe nacional antes de que el ejército real y los rebeldes se destruyan mutuamente en Alubarna.',
    stakes:
      'El trono de Arabasta, el Poneglyph de la cripta real y la caída de un Shichibukai.',
    opposingForce: 'Crocodile (Mr. 0), Baroque Works y la bomba de la plaza.',
    keyCharacters: ['Crocodile', 'Nefertari Vivi', 'Nico Robin', 'Portgas D. Ace', 'Smoker'],
    unresolvedThreads: [
      'El robo de la lluvia con Dance Powder',
      'La ubicación real del Poneglyph y Pluton',
    ],
    divergenceHooks: [
      'Aliarse con Ace o los rebeldes de Koza desde el desierto',
      'Detener a Crocodile sin que el Gobierno encubra la autoría',
    ],
  },
  {
    canonRef: 'op-skypiea',
    title: 'Skypiea — La Campana de Oro en el Cielo',
    eraLabel: 'Año 1522 · Mar Blanco',
    arcType: 'Exploración',
    canonPremise:
      'A diez mil metros sobre el mar, una tierra sagrada dividida entre skypieans y shandians vive bajo el dominio absoluto de Enel y su Logia del trueno.',
    centralConflict:
      'Sobrevivir al juicio de Upper Yard y evitar que el Arca Maxim arrase la isla del cielo.',
    stakes:
      'El legado histórico de Shandora, el oro perdido y un mensaje dejado en la base del Poneglyph.',
    opposingForce: 'Enel (Goro Goro no Mi) y sus sacerdotes con Mantra (Kenbunshoku Haki).',
    keyCharacters: ['Enel', 'Wyper', 'Gan Fall', 'Mont Blanc Cricket'],
    unresolvedThreads: [
      'Cómo ascender por la Knock Up Stream',
      'La verdadera historia de la ciudad dorada',
    ],
    divergenceHooks: [
      'Enfrentar el Mantra de Enel con tácticas o aislantes',
      'Unir a los shandians y habitantes de Angel Island antes de la caída del arca',
    ],
  },
  {
    canonRef: 'op-water7-enies',
    title: 'Water 7 y Enies Lobby — El secreto del CP9',
    eraLabel: 'Año 1522 · Grand Line (Paraíso)',
    arcType: 'Política',
    canonPremise:
      'En la capital de los carpinteros navales, agentes infiltrados del CP9 buscan los planos del arma ancestral Pluton y arrastran a Nico Robin hacia la Puerta de la Justicia.',
    centralConflict:
      'Una crisis de confianza dentro de la tripulación choca con la maquinaria de espionaje del Gobierno Mundial y la amenaza de una Buster Call.',
    stakes:
      'Los planos de Pluton, un nuevo barco capaz de llegar al Nuevo Mundo y declarar la guerra a la bandera del Gobierno.',
    opposingForce: 'Rob Lucci, Spandam, CP9 y la flota de cinco vicealmirantes de la Buster Call.',
    keyCharacters: ['Iceburg', 'Franky', 'Rob Lucci', 'Nico Robin', 'Aokiji'],
    unresolvedThreads: [
      'Los agentes ocultos en Galley-La Company',
      'La sombra de una Buster Call sobre Enies Lobby',
    ],
    divergenceHooks: [
      'Desenmascarar al CP9 dentro de Water 7 antes de la emboscada nocturna',
      'Negociar o destruir los planos de Pluton de otra manera',
    ],
  },
  {
    canonRef: 'op-thriller-bark',
    title: 'Thriller Bark — El Triángulo Florian',
    eraLabel: 'Año 1522 · Grand Line (Paraíso)',
    arcType: 'Supervivencia',
    canonPremise:
      'Un barco-isla gigantesco atrapa tripulaciones en la niebla perpetua para robar sus sombras y alimentar el ejército de zombis del Shichibukai Gecko Moria.',
    centralConflict:
      'Recuperar las sombras robadas antes del amanecer mientras un segundo Shichibukai, Bartholomew Kuma, vigila las órdenes del Gobierno.',
    stakes:
      'La supervivencia ante la luz del sol y el primer choque con los movimientos reales de los Shichibukai tras Enies Lobby.',
    opposingForce: 'Gecko Moria, Oars y la aparición inesperada de Bartholomew Kuma.',
    keyCharacters: ['Gecko Moria', 'Brook', 'Bartholomew Kuma', 'Perona'],
    unresolvedThreads: [
      'El misterio de las desapariciones en el Triángulo Florian',
      'El pacto y la promesa pendiente de Brook',
    ],
    divergenceHooks: [
      'Interceptar a Kuma o pactar un acuerdo distinto en la niebla',
      'Impedir la resurrección completa de Oars',
    ],
  },
  {
    canonRef: 'op-sabaody',
    title: 'Archipiélago Sabaody — La Peor Generación',
    eraLabel: 'Año 1522 · Grand Line (Paraíso)',
    arcType: 'Política',
    canonPremise:
      'Los piratas novatos de más de 100 millones de Berries convergen para recubrir sus barcos rumbo a la Isla Gyojin bajo la sombra de los Tenryuubito y el Almirante Kizaru.',
    centralConflict:
      'La violencia de la nobleza mundial y la llegada de un Almirante desatan una persecución brutal que expone la brecha real de poder antes del Nuevo Mundo.',
    stakes:
      'Evitar la captura o disolución de la tripulación y encontrar un maestro capaz de enseñar Haki.',
    opposingForce: 'Almirante Kizaru, Sentomaru, Pacifistas y los Tenryuubito.',
    keyCharacters: ['Silvers Rayleigh', 'Kizaru', 'Trafalgar Law', 'Eustass Kid', 'Bartholomew Kuma'],
    unresolvedThreads: [
      'El mercado ilegal de subastas en el Grove 1',
      'El recubrimiento naval para descender a Isla Gyojin',
    ],
    divergenceHooks: [
      'Evitar el incidente con los Tenryuubito o aprovechar el caos para liberar esclavos',
      'Alianzas anticipadas con Law, Kid u otro Supernova',
    ],
  },
  {
    canonRef: 'op-marineford',
    title: 'Guerra de la Cumbre — Marineford',
    eraLabel: 'Año 1522 · Grand Line / Red Line',
    arcType: 'Guerra / Clímax',
    canonPremise:
      'La Marina y los Shichibukai movilizan todo su poder para ejecutar públicamente a Portgas D. Ace, provocando el asalto frontal del Yonko Barbablanca y el oportunismo de Barbanegra.',
    centralConflict:
      'Una batalla total entre la cúspide de la Marina y un Emperador del Mar decide el fin de una era y el equilibrio mundial.',
    stakes:
      'La vida de Ace y Barbablanca, el equilibrio de los Tres Grandes Poderes y la estabilidad de los mares.',
    opposingForce: 'Sengoku, Akainu, Aokiji, Kizaru y Marshall D. Teach.',
    keyCharacters: ['Edward Newgate (Barbablanca)', 'Portgas D. Ace', 'Akainu', 'Shanks', 'Barbanegra'],
    unresolvedThreads: [
      'La traición y el plan oculto de Barbanegra en Impel Down',
      'La intervención tardía de Shanks para detener la guerra',
    ],
    divergenceHooks: [
      'Cambiar el destino de Ace o Barbablanca alterando el curso del Nuevo Mundo',
      'Bloquear el asalto de Barbanegra antes del clímax en la plaza',
    ],
  },
  {
    canonRef: 'op-dressrosa',
    title: 'Dressrosa — La Jaula de Pájaros',
    eraLabel: 'Año 1524 · Nuevo Mundo',
    arcType: 'Conspiración',
    canonPremise:
      'Bajo la apariencia de un reino festivo, Donquixote Doflamingo controla el submundo de las SMILE, el Coliseo Corrida y la memoria olvidada de los habitantes convertidos en juguetes.',
    centralConflict:
      'Destruir la fábrica de SMILE y derrocar al Shichibukai antes de que la Jaula de Pájaros reduzca el reino a cenizas.',
    stakes:
      'La caída de un pilar del mercado negro, el destino de la Mera Mera no Mi y el inicio de la guerra contra Kaido.',
    opposingForce: 'Donquixote Doflamingo, la Familia Donquixote y el Almirante Fujitora.',
    keyCharacters: ['Doflamingo', 'Trafalgar Law', 'Sabo', 'Fujitora', 'Kyros'],
    unresolvedThreads: [
      'La subasta de la Mera Mera no Mi en el Coliseo',
      'El vínculo entre Doflamingo, Kaido y los Tenryuubito',
    ],
    divergenceHooks: [
      'Ganar la Mera Mera no Mi en el Coliseo para tu tripulación',
      'Revelar antes el engaño de los juguetes y evitar la Jaula de Pájaros',
    ],
  },
  {
    canonRef: 'op-wano',
    title: 'País de Wano — La caída de Onigashima',
    eraLabel: 'Año 1524 · Nuevo Mundo',
    arcType: 'Guerra / Clímax',
    canonPremise:
      'Un país aislado de samuráis gime bajo la tiranía de Kurozumi Orochi y el Emperador Kaido. En el Festival del Fuego se libra la batalla que sacudirá a dos Yonko.',
    centralConflict:
      'Una coalición improbable de piratas, samuráis y minks asalta la fortaleza flotante de Onigashima contra la tripulación de las Bestias.',
    stakes:
      'La apertura de las fronteras de Wano, el Road Poneglyph oculto y el despertar del Haki y las Frutas al máximo nivel.',
    opposingForce: 'Kaido, Big Mom, King, Queen, Jack y el shogun Orochi.',
    keyCharacters: ['Kaido', 'Big Mom', 'Kozuki Momonosuke', 'Yamato', 'Trafalgar Law', 'Eustass Kid'],
    unresolvedThreads: [
      'El paradero del Road Poneglyph rojo de Wano',
      'La caída o supervivencia de los antiguos Yonko',
    ],
    divergenceHooks: [
      'Unirte o sabotear la alianza contra Kaido con tus propios términos',
      'Reclamar Wano o su Road Poneglyph como territorio propio',
    ],
  },
];

export function instantiateCanonArc(template: CanonArcTemplate, startDate: StoryDate): StoryArc {
  return {
    id: `arc-canon-${template.canonRef}-${Date.now()}`,
    title: template.title,
    origin: 'canon',
    status: 'activo',
    canonRef: template.canonRef,
    canonPremise: template.canonPremise,
    canonStatus: 'En curso',
    arcType: template.arcType,
    phase: 'Planteamiento',
    centralConflict: template.centralConflict,
    stakes: template.stakes,
    opposingForce: template.opposingForce,
    keyCharacters: [...template.keyCharacters],
    unresolvedThreads: [...template.unresolvedThreads],
    divergenceLog: [],
    startedAt: startDate,
  };
}
