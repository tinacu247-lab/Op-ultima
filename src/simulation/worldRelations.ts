import type { CharacterSheet, Chronicle } from './types';

export interface CanonicalBond {
  a: string; // name/id substring lowercase
  b: string; // name/id substring lowercase
  score: number; // -100..100
  label: string;
  neverKill: boolean;
  alternativeInteraction: string;
}

/**
 * Base de relaciones canon de One Piece (inspirada en One Piece Wiki / Fandom).
 * Impide absurdos como Luffy vs Dragon, Ace matando a Hancock, o aliados jurados
 * asesinándose entre sí en la simulación mundial.
 */
export const CANON_BONDS: CanonicalBond[] = [
  // Familia Monkey / ASL
  { a: 'luffy', b: 'dragon', score: 85, label: 'Padre e hijo (respeto silencioso)', neverKill: true, alternativeInteraction: 'se observaron a la distancia reconociendo la voluntad compartida sin cruzar armas' },
  { a: 'garp', b: 'dragon', score: 62, label: 'Padre e hijo (choque ideológico)', neverKill: true, alternativeInteraction: 'discutieron con amargura por el destino del mundo sin atentar contra sus vidas' },
  { a: 'luffy', b: 'garp', score: 68, label: 'Abuelo y nieto (choque de deber)', neverKill: true, alternativeInteraction: 'discutieron a gritos entre golpes de regaño, sin cruzar jamás la línea letal' },
  { a: 'ace', b: 'garp', score: 70, label: 'Abuelo adoptivo y nieto', neverKill: true, alternativeInteraction: 'guardaron silencio junto al mar cargando con la tensión de sus elecciones' },
  { a: 'luffy', b: 'ace', score: 98, label: 'Hermanos jurados', neverKill: true, alternativeInteraction: 'se reunieron junto a una fogata para compartir historias y comida' },
  { a: 'luffy', b: 'sabo', score: 96, label: 'Hermanos jurados', neverKill: true, alternativeInteraction: 'intercambiaron noticias en secreto y renovaron su promesa' },
  { a: 'ace', b: 'sabo', score: 95, label: 'Hermanos jurados', neverKill: true, alternativeInteraction: 'brindaron por su infancia y su pacto de hermanos' },

  // Red Hair / Roger / Rayleigh
  { a: 'luffy', b: 'shanks', score: 96, label: 'Mentor y amistad sagrada', neverKill: true, alternativeInteraction: 'brindaron entre carcajadas y midieron su Haki en un saludo sin intención letal' },
  { a: 'shanks', b: 'mihawk', score: 68, label: 'Rivales con profundo respeto', neverKill: true, alternativeInteraction: 'se sentaron a beber frente al mar recordando sus viejos duelos' },
  { a: 'shanks', b: 'benn beckman', score: 92, label: 'Capitán y primer oficial', neverKill: true, alternativeInteraction: 'planearon la siguiente ruta de la banda del Pelirrojo' },
  { a: 'shanks', b: 'yasopp', score: 90, label: 'Nakamas inseparables', neverKill: true, alternativeInteraction: 'celebraron un banquete en cubierta junto a su tripulación' },
  { a: 'shanks', b: 'buggy', score: 60, label: 'Viejos camaradas de juventud', neverKill: true, alternativeInteraction: 'se gritaron reproches cómicos recordando sus días de grumetes' },
  { a: 'shanks', b: 'rayleigh', score: 90, label: 'Maestro y antiguo aprendiz', neverKill: true, alternativeInteraction: 'conversaron serenamente bajo el sol recordando viejos viajes' },
  { a: 'luffy', b: 'rayleigh', score: 92, label: 'Maestro y discípulo', neverKill: true, alternativeInteraction: 'repasaron técnicas de Haki entre risas y sake' },
  { a: 'rayleigh', b: 'hancock', score: 78, label: 'Aliados y protectores mutuos', neverKill: true, alternativeInteraction: 'intercambiaron informes discretos en Amazon Lily' },

  // Ejército Revolucionario
  { a: 'sabo', b: 'dragon', score: 90, label: 'Lealtad revolucionaria', neverKill: true, alternativeInteraction: 'coordinaron movimientos estratégicos del Ejército Revolucionario' },
  { a: 'sabo', b: 'koala', score: 90, label: 'Compañeros de armas muy cercanos', neverKill: true, alternativeInteraction: 'repasaron mapas y discutieron en broma por la puntualidad' },
  { a: 'dragon', b: 'ivankov', score: 90, label: 'Fundadores revolucionarios', neverKill: true, alternativeInteraction: 'planificaron una operación de liberación sin atraer atención' },
  { a: 'dragon', b: 'kuma', score: 88, label: 'Confianza histórica revolucionaria', neverKill: true, alternativeInteraction: 'recordaron su viejo pacto en silencio' },
  { a: 'luffy', b: 'ivankov', score: 86, label: 'Salvador y aliado incondicional', neverKill: true, alternativeInteraction: 'celebraron un brindis extravagante por la libertad' },
  { a: 'luffy', b: 'sabo', score: 96, label: 'Hermanos jurados', neverKill: true, alternativeInteraction: 'intercambiaron noticias en secreto' },

  // Piratas de Barbablanca
  { a: 'ace', b: 'barbablanca', score: 94, label: 'Padre e hijo jurados', neverKill: true, alternativeInteraction: 'navegaron codo a codo defendiendo la bandera de la flota' },
  { a: 'ace', b: 'whitebeard', score: 94, label: 'Padre e hijo jurados', neverKill: true, alternativeInteraction: 'navegaron codo a codo defendiendo la bandera de la flota' },
  { a: 'marco', b: 'barbablanca', score: 95, label: 'Padre e hijo jurados', neverKill: true, alternativeInteraction: 'protegieron los territorios de la flota' },
  { a: 'marco', b: 'whitebeard', score: 95, label: 'Padre e hijo jurados', neverKill: true, alternativeInteraction: 'protegieron los territorios de la flota' },
  { a: 'ace', b: 'marco', score: 88, label: 'Hermanos de la flota', neverKill: true, alternativeInteraction: 'compartieron guardia en la cubierta del Moby Dick' },
  { a: 'luffy', b: 'barbablanca', score: 78, label: 'Respeto mutuo por Ace', neverKill: true, alternativeInteraction: 'intercambiaron palabras firmes sobre el futuro de los mares' },
  { a: 'luffy', b: 'whitebeard', score: 78, label: 'Respeto mutuo por Ace', neverKill: true, alternativeInteraction: 'intercambiaron palabras firmes sobre el futuro de los mares' },
  { a: 'luffy', b: 'marco', score: 82, label: 'Aliados de guerra', neverKill: true, alternativeInteraction: 'se saludaron con respeto recordando a sus compañeros' },
  { a: 'jinbe', b: 'ace', score: 82, label: 'Respeto y honor mutuo', neverKill: true, alternativeInteraction: 'conversaron serenamente sobre el mar y la lealtad' },
  { a: 'jinbe', b: 'barbablanca', score: 88, label: 'Gratitud eterna', neverKill: true, alternativeInteraction: 'reafirmaron la protección de la Isla Gyojin' },

  // Boa Hancock y aliados (evita Ace vs Hancock, Luffy vs Hancock, etc.)
  { a: 'luffy', b: 'hancock', score: 94, label: 'Devoción y alianza firme', neverKill: true, alternativeInteraction: 'Hancock ofreció víveres y refugio sin pedir nada a cambio' },
  { a: 'ace', b: 'hancock', score: 66, label: 'Respeto por Luffy (aliados)', neverKill: true, alternativeInteraction: 'evitaron todo roce al reconocer su vínculo común con Luffy' },
  { a: 'sabo', b: 'hancock', score: 66, label: 'Respeto por Luffy (aliados)', neverKill: true, alternativeInteraction: 'intercambiaron cortesía fría pero respetuosa gracias a Luffy' },
  { a: 'jinbe', b: 'hancock', score: 65, label: 'Antiguos Shichibukai aliados por Luffy', neverKill: true, alternativeInteraction: 'se saludaron con respeto mutuo' },
  { a: 'hancock', b: 'marco', score: 60, label: 'Aliados en la lucha común', neverKill: true, alternativeInteraction: 'compartieron noticias del equilibrio en el Nuevo Mundo' },

  // Alianza Sombrero de Paja / Corazón (Law)
  { a: 'luffy', b: 'law', score: 78, label: 'Alianza pirata y respeto competitivo', neverKill: true, alternativeInteraction: 'discutieron el plan entre quejas de Law y ocurrencias de Luffy' },
  { a: 'zoro', b: 'law', score: 62, label: 'Aliados de espada y respeto táctico', neverKill: true, alternativeInteraction: 'compartieron un trago seco evaluando amenazas del Nuevo Mundo' },
  { a: 'sanji', b: 'law', score: 60, label: 'Aliados de campaña', neverKill: true, alternativeInteraction: 'coordinaron movimientos entre quejas por el plan' },
  { a: 'nami', b: 'law', score: 60, label: 'Aliados de campaña', neverKill: true, alternativeInteraction: 'revisaron rutas y pactos en cubierta' },
  { a: 'sabo', b: 'law', score: 60, label: 'Aliados de campaña', neverKill: true, alternativeInteraction: 'intercambiaron pistas clave sobre el Gobierno Mundial' },

  // Sombrero de Paja internos
  { a: 'luffy', b: 'zoro', score: 94, label: 'Capitán y mano derecha', neverKill: true, alternativeInteraction: 'entrenaron hombro con hombro reforzando su promesa' },
  { a: 'luffy', b: 'nami', score: 92, label: 'Nakamas de confianza', neverKill: true, alternativeInteraction: 'trazaron la próxima ruta entre discusiones cómicas sobre el tesoro' },
  { a: 'luffy', b: 'sanji', score: 92, label: 'Nakamas de confianza', neverKill: true, alternativeInteraction: 'compartieron un banquete inolvidable a bordo' },
  { a: 'luffy', b: 'usopp', score: 90, label: 'Nakamas de confianza', neverKill: true, alternativeInteraction: 'presumieron de hazañas futuras frente al resto de la tripulación' },
  { a: 'luffy', b: 'chopper', score: 90, label: 'Nakamas de confianza', neverKill: true, alternativeInteraction: 'exploraron curiosidades de la isla entre risas' },
  { a: 'luffy', b: 'robin', score: 88, label: 'Nakamas de confianza', neverKill: true, alternativeInteraction: 'compartieron hallazgos antiguos en cubierta' },
  { a: 'luffy', b: 'franky', score: 88, label: 'Nakamas de confianza', neverKill: true, alternativeInteraction: 'mejoraron el barco entre martillazos y aplausos' },
  { a: 'luffy', b: 'brook', score: 86, label: 'Nakamas de confianza', neverKill: true, alternativeInteraction: 'llenaron la noche de música y risas en el puerto' },
  { a: 'luffy', b: 'jinbe', score: 90, label: 'Capitán y timonel', neverKill: true, alternativeInteraction: 'brindaron por el futuro y la lealtad mutua' },
];

const ALLY_BLOCS: string[][] = [
  ['luffy', 'zoro', 'nami', 'sanji', 'usopp', 'chopper', 'robin', 'franky', 'brook', 'jinbe', 'hancock', 'law', 'rayleigh'],
  ['dragon', 'sabo', 'koala', 'ivankov', 'kuma', 'luffy', 'ace'],
  ['barbablanca', 'whitebeard', 'ace', 'marco', 'jinbe', 'luffy'],
  ['shanks', 'benn beckman', 'yasopp', 'rayleigh', 'luffy'],
];

const STRAW_HAT_TOKENS = ['luffy', 'zoro', 'nami', 'sanji', 'usopp', 'chopper', 'robin', 'franky', 'brook', 'jinbe'];

function matchesToken(char: CharacterSheet, token: string): boolean {
  const hay = `${char.id} ${char.name} ${char.alias ?? ''}`.toLowerCase();
  return hay.includes(token);
}

function sameCanonAllyBloc(a: CharacterSheet, b: CharacterSheet): boolean {
  return ALLY_BLOCS.some(
    (bloc) => bloc.some((t) => matchesToken(a, t)) && bloc.some((t) => matchesToken(b, t)),
  );
}

export function getCanonicalBond(a: CharacterSheet, b: CharacterSheet): CanonicalBond | null {
  if (!a || !b || a.id === b.id) return null;
  for (const bond of CANON_BONDS) {
    const ab = matchesToken(a, bond.a) && matchesToken(b, bond.b);
    const ba = matchesToken(a, bond.b) && matchesToken(b, bond.a);
    if (ab || ba) return bond;
  }
  const bothStrawHats =
    STRAW_HAT_TOKENS.some((t) => matchesToken(a, t)) &&
    STRAW_HAT_TOKENS.some((t) => matchesToken(b, t));
  if (bothStrawHats) {
    return {
      a: a.name.toLowerCase(),
      b: b.name.toLowerCase(),
      score: 82,
      label: 'Tripulación Sombrero de Paja',
      neverKill: true,
      alternativeInteraction: 'discutieron con energía pero cerraron filas como auténticos nakamas',
    };
  }
  if (sameCanonAllyBloc(a, b)) {
    return {
      a: a.name.toLowerCase(),
      b: b.name.toLowerCase(),
      score: 62,
      label: 'Aliados de facción / causa común',
      neverKill: true,
      alternativeInteraction: 'reconocieron sus vínculos en común y se despidieron con respeto mutuo',
    };
  }
  return null;
}

/**
 * Calcula la afinidad real entre dos personajes combinando:
 * - Grafo canon inspirado en One Piece Wiki
 * - Relaciones dinámicas y romance
 * - Pertenencia compartida a la tripulación del jugador
 */
export function getWorldAffinity(chronicle: Chronicle | null, a: CharacterSheet, b: CharacterSheet): number {
  if (!a || !b || a.id === b.id) return 0;

  let best: number | null = null;
  const canon = getCanonicalBond(a, b);
  if (canon) best = canon.score;

  const linkAB = a.relationships.find(
    (r) => r.targetId === b.id || r.targetName.toLowerCase() === b.name.toLowerCase(),
  );
  const linkBA = b.relationships.find(
    (r) => r.targetId === a.id || r.targetName.toLowerCase() === a.name.toLowerCase(),
  );

  if (linkAB) best = best === null ? linkAB.score : Math.max(best, linkAB.score);
  if (linkBA) best = best === null ? linkBA.score : Math.max(best, linkBA.score);

  // Romance raises mutual affinity cleanly
  if (a.isProtagonist && b.romance && b.romance.score >= 30) {
    best = best === null ? b.romance.score : Math.max(best, b.romance.score);
  }
  if (b.isProtagonist && a.romance && a.romance.score >= 30) {
    best = best === null ? a.romance.score : Math.max(best, a.romance.score);
  }

  const opAB = a.crewProfile?.crewOpinions?.[b.id];
  const opBA = b.crewProfile?.crewOpinions?.[a.id];
  if (opAB) best = best === null ? opAB.score : Math.round((best + opAB.score) / 2);
  if (opBA && !opAB) best = best === null ? opBA.score : Math.round((best + opBA.score) / 2);

  if (best === null) {
    if (a.isCrewMember && b.isCrewMember) return 45;
    if (chronicle && a.isProtagonist && b.isCrewMember) return 65;
    return 0;
  }
  return Math.max(-100, Math.min(100, best));
}

/**
 * Determina si dos personajes pueden enfrentarse a muerte de manera verosímil.
 * Retorna `false` para vínculos canon sagrados, bloques aliados (Luffy/Dragon, Ace/Hancock,
 * familias, Revolucionarios, etc.) o aliados con afinidad >= 45.
 */
export function canFightLethally(chronicle: Chronicle, a: CharacterSheet, b: CharacterSheet): boolean {
  if (!a || !b || a.id === b.id) return false;
  if (a.isCrewMember && b.isCrewMember) return false;
  const canon = getCanonicalBond(a, b);
  if (canon?.neverKill) return false;
  const affinity = getWorldAffinity(chronicle, a, b);
  if (affinity >= 45) return false;
  return true;
}

export function describeRelationRealism(a: CharacterSheet, b: CharacterSheet): string {
  const canon = getCanonicalBond(a, b);
  if (canon) return canon.alternativeInteraction;
  return `mantuvieron una reunión tensa pero respetuosa sin cruzar la línea letal`;
}
