import type {
  CharacterSheet,
  Chronicle,
  CrewEvent,
  CrewEventKind,
  CrewOpinion,
  CrewProfile,
} from './types';
import { ISLANDS, findIsland } from './islands';
import { getCanonicalBond } from './worldRelations';

export const CREW_EVENT_LABELS: Record<CrewEventKind, string> = {
  conversacion: 'Conversación espontánea',
  propuesta_viaje: 'Propuesta de destino',
  comentario_evento: 'Reacción a noticias',
  discusion_interna: 'Discusión interna',
  amistad: 'Vínculo en crecimiento',
  desacuerdo: 'Desacuerdo',
  entrenamiento: 'Entrenamiento propio',
  estrategia: 'Propuesta estratégica',
  pedido_ayuda: 'Pedido de ayuda',
  iniciativa: 'Iniciativa personal',
  aventura_individual: 'Aventura individual',
};

const MAX_CREW_EVENTS = 30;

function makeCrewEventId(prefix = 'crev'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function pick<T>(arr: T[], rng: () => number): T | undefined {
  if (!arr.length) return undefined;
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function dateLabel(chronicle: Chronicle): string {
  return `Año ${chronicle.currentDate.year} · Mes ${chronicle.currentDate.month}`;
}

function getCanonCrewFlavor(char: CharacterSheet): Partial<CrewProfile> {
  const n = char.name.toLowerCase();
  if (n.includes('zoro')) {
    return {
      personality: 'Estoico, leal hasta la muerte, cabezota y pésimo con las direcciones.',
      dream: 'Convertirse en el mejor espadachín del mundo.',
      currentGoal: 'Templar su filo y dominar un corte aún más limpio.',
      fears: ['Fallar a su promesa', 'Perder una espada valiosa'],
      opinions: ['La fuerza real se mide en cicatrices y disciplina.', 'Demasiadas charlas ablandan la guardia.'],
      likes: ['Sake fuerte', 'Dormir siestas en cubierta', 'Duelos honorables'],
      motivation: 'Cumplir la promesa a Kuina y respaldar el sueño del capitán.',
      trainingFocus: 'Fuerza de agarre y Haki de armadura',
      currentActivity: 'Entrenando con pesas en la proa',
    };
  }
  if (n.includes('nami')) {
    return {
      personality: 'Pragmática, brillante, explosiva cuando desperdician Berries y profundamente protectora.',
      dream: 'Dibujar el mapa completo del mundo.',
      currentGoal: 'Actualizar la carta náutica de la región y vigilar los gastos del barco.',
      fears: ['Los rayos sin control', 'Quedar atrapada en una tormenta sin salida', 'Bancarrotas absurdas'],
      opinions: ['Los héroes también necesitan presupuesto.', 'Un buen capitán escucha al navegante.'],
      likes: ['Mandarinas', 'Mapas antiguos', 'Tesoros auténticos'],
      motivation: 'Cartografiar cada rincón del mar y mantener a salvo a su tripulación.',
      trainingFocus: 'Lectura del clima y control del Clima-Tact',
      currentActivity: 'Trazando rutas y revisando el inventario de Berries',
    };
  }
  if (n.includes('sanji')) {
    return {
      personality: 'Caballeroso, orgulloso, ingenioso bajo presión y exigente en la cocina.',
      dream: 'Encontrar el legendario All Blue.',
      currentGoal: 'Conseguir ingredientes frescos y mejorar su juego de piernas.',
      fears: ['Desperdiciar comida', 'No poder proteger a la tripulación'],
      opinions: ['Nadie con hambre lucha bien.', 'Cocinar es otra forma de cuidar a tu gente.'],
      likes: ['Ingredientes raros', 'Café negro', 'Recetas de cada isla'],
      motivation: 'Ver sonreír a su tripulación en cada banquete y hallar el All Blue.',
      trainingFocus: 'Velocidad de patadas y Kenbunshoku',
      currentActivity: 'Preparando raciones y probando especias locales',
    };
  }
  if (n.includes('usopp')) {
    return {
      personality: 'Ingenio rápido, miedoso al principio pero valiente cuando importa, fabulador nato.',
      dream: 'Convertirse en un bravo guerrero del mar.',
      currentGoal: 'Ajustar sus municiones y superar el miedo ante enemigos fuertes.',
      fears: ['Enfrentarse a monstruos imposibles', 'Defraudar a sus nakamas'],
      opinions: ['La astucia gana donde la fuerza bruta falla.', 'Una buena mentira puede salvar el día.'],
      likes: ['Inventos mecánicos', 'Historias de gigantes', 'Tiro de precisión'],
      motivation: 'Demostrar que incluso alguien común puede estar a la altura de las leyendas.',
      trainingFocus: 'Puntería a distancia y munición táctica',
      currentActivity: 'Calibrando proyectiles en el taller de popa',
    };
  }
  if (n.includes('chopper')) {
    return {
      personality: 'Tierno, responsable, tímido ante desconocidos y feroz cuando alguien daña a un amigo.',
      dream: 'Descubrir una medicina capaz de curar cualquier enfermedad.',
      currentGoal: 'Reunir hierbas medicinales raras en cada puerto.',
      fears: ['Perder un paciente', 'Ser tratado como un monstruo'],
      opinions: ['Cada herida enseña algo nuevo.', 'Un pirata también puede salvar vidas.'],
      likes: ['Algodón de azúcar', 'Libros de botánica', 'Elogios discretos'],
      motivation: 'Honrar la voluntad del Dr. Hiriluk y mantener viva a la tripulación.',
      trainingFocus: 'Farmacología y control de transformaciones',
      currentActivity: 'Ordenando el botiquín y anotando síntomas',
    };
  }
  if (n.includes('robin')) {
    return {
      personality: 'Serena, perspicaz, humor oscuro sutil y fascinación por la historia olvidada.',
      dream: 'Descubrir la verdadera historia del Siglo Vacío.',
      currentGoal: 'Rastrear archivos antiguos y leyendas locales en cada isla.',
      fears: ['La censura de la historia', 'Perder a los pocos que confían en ella'],
      opinions: ['El pasado siempre deja grietas en el presente.', 'El silencio a veces habla más claro que un grito.'],
      likes: ['Libros antiguos', 'Café y té negro', 'Arquitectura ruinosa'],
      motivation: 'Descifrar los Poneglyph y proteger el hogar que encontró en la tripulación.',
      trainingFocus: 'Lectura histórica y combate preciso',
      currentActivity: 'Estudiando viejos registros en cubierta',
    };
  }
  return {};
}

function defaultOpinionFor(a: CharacterSheet, b: CharacterSheet, rngValue: number): CrewOpinion {
  const canon = getCanonicalBond(a, b);
  if (canon) {
    return {
      score: Math.min(75, Math.max(45, canon.score - 20)),
      opinion: `${canon.label}: lo respeta, aunque todavía comparten desacuerdos cotidianos.`,
    };
  }
  // NOT instant best friends: start cautiously neutral/curious (5..32)
  const baseScore = Math.round(8 + rngValue * 24);
  const starterOpinions = [
    `Todavía nos estamos conociendo; parece de fiar cuando el mar se pone feo.`,
    `Tiene carácter fuerte. No siempre coincidimos, pero aporta algo necesario al barco.`,
    `Me intriga su pasado. Voy a darle tiempo antes de entregar toda mi confianza.`,
    `Es útil en la cubierta, aunque a veces me saca de quicio con sus manías.`,
  ];
  return {
    score: baseScore,
    opinion: starterOpinions[Math.floor(rngValue * starterOpinions.length) % starterOpinions.length],
  };
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function buildDefaultCrewProfile(char: CharacterSheet, crewmates: CharacterSheet[]): CrewProfile {
  const flavor = getCanonCrewFlavor(char);
  const crewOpinions: Record<string, CrewOpinion> = {};
  for (const other of crewmates) {
    if (other.id === char.id) continue;
    crewOpinions[other.id] = defaultOpinionFor(char, other, deterministicHash(`${char.id}->${other.id}`));
  }

  const fearsFromRole = /navegante/i.test(char.crewRole ?? char.occupation)
    ? ['Quedar a la deriva sin carta náutica', 'Tormentas inesperadas']
    : /espadach|luchador|combat/i.test(char.discipline)
      ? ['Perder el filo en el momento decisivo', 'Dejar la retaguardia expuesta']
      : ['Perder su propósito en el mar', 'No estar a la altura de sus compañeros'];

  const roleActivity = /cocinero/i.test(char.crewRole ?? '')
    ? 'Inventando un nuevo menú con lo que hay en despensa'
    : /médico/i.test(char.crewRole ?? '')
      ? 'Revisando vendajes e infusiones medicinales'
      : /navegante/i.test(char.crewRole ?? '')
        ? 'Midiendo vientos y corrientes de la próxima ruta'
        : /carpintero/i.test(char.crewRole ?? '')
          ? 'Reforzando los tablones del casco'
          : 'Puliendo su equipo y vigilando el horizonte';

  return {
    personality: flavor.personality ?? (char.strengths[0] ? `${char.strengths[0]}, decidido y atento a su propia brújula.` : 'Resuelto, con opiniones propias y temperamento marinero.'),
    dream: flavor.dream ?? (char.wantsConscious || 'Dejar una huella propia en el Gran Azul.'),
    currentGoal: flavor.currentGoal ?? (char.trueNeed || 'Fortalecer su papel dentro de la tripulación.'),
    fears: flavor.fears ?? (char.weaknesses.length ? char.weaknesses.slice(0, 2) : fearsFromRole),
    opinions: flavor.opinions ?? ['La lealtad se demuestra con hechos, no con discursos.', 'Cada isla deja una lección distinta.'],
    likes: flavor.likes ?? ['Buena comida tras una travesía dura', 'Historias reales de alta mar'],
    motivation: flavor.motivation ?? (char.wantsConscious || 'Avanzar junto al barco sin traicionar sus principios.'),
    morale: 62,
    trainingLevel: Math.min(90, Math.max(10, Math.round((char.powerRating ?? 22) * 0.9))),
    trainingFocus: flavor.trainingFocus ?? (char.signatureTechnique || char.discipline || 'Técnica base'),
    currentActivity: flavor.currentActivity ?? roleActivity,
    skillHighlights: char.strengths.length ? char.strengths.slice(0, 3) : [char.discipline || 'Instinto marinero'],
    crewOpinions,
    evolutionLog: [],
  };
}

/**
 * Hidrata de forma perezosa y retrocompatible `crewProfile` en todos los nakamas
 * (incluidos compañeros nuevos que aún no tengan opiniones sobre los demás).
 */
export function ensureCrewProfiles(chronicle: Chronicle): Chronicle {
  const crewMembers = chronicle.characters.filter((c) => !c.isProtagonist && c.isCrewMember && c.status !== 'Fallecido');
  if (crewMembers.length === 0) return chronicle;

  let changed = false;
  const nextChars = chronicle.characters.map((ch) => {
    if (ch.isProtagonist || !ch.isCrewMember || ch.status === 'Fallecido') return ch;
    if (!ch.crewProfile) {
      changed = true;
      return { ...ch, crewProfile: buildDefaultCrewProfile(ch, crewMembers) };
    }
    // Ensure opinion entries exist for any newly joined crewmate
    let opChanged = false;
    const nextOpinions: Record<string, CrewOpinion> = { ...ch.crewProfile.crewOpinions };
    for (const other of crewMembers) {
      if (other.id === ch.id) continue;
      if (!nextOpinions[other.id]) {
        nextOpinions[other.id] = defaultOpinionFor(ch, other, deterministicHash(`${ch.id}->${other.id}`));
        opChanged = true;
      }
    }
    if (!opChanged) return ch;
    changed = true;
    return {
      ...ch,
      crewProfile: { ...ch.crewProfile, crewOpinions: nextOpinions },
    };
  });

  return changed ? { ...chronicle, characters: nextChars } : chronicle;
}

function updateOpinion(
  profile: CrewProfile,
  targetId: string,
  targetName: string,
  delta: number,
  note: string,
): CrewProfile {
  const prev = profile.crewOpinions[targetId] ?? { score: 15, opinion: `Conoce a ${targetName} desde hace poco.` };
  const nextScore = Math.max(-100, Math.min(100, prev.score + delta));
  const tone =
    nextScore >= 70
      ? `Confianza plena en ${targetName}.`
      : nextScore >= 40
        ? `Buena sintonía con ${targetName}.`
        : nextScore >= 10
          ? `Trato cordial aunque distante con ${targetName}.`
          : nextScore >= -20
            ? `Hay roces frecuentes con ${targetName}.`
            : `Tensión abierta con ${targetName}.`;
  return {
    ...profile,
    crewOpinions: {
      ...profile.crewOpinions,
      [targetId]: {
        score: nextScore,
        opinion: `${tone} ${note}`,
      },
    },
  };
}

function clampMorale(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

function pickProposedIsland(chronicle: Chronicle, rng: () => number): string {
  const current = findIsland(chronicle.protagonist.location)?.name;
  const mapEntries = Object.values(chronicle.worldDirector?.islandMap ?? {});
  const tempting = mapEntries.filter(
    (m) =>
      m.islandName !== current &&
      !m.opportunity.completed &&
      (m.opportunity.risk !== 'Alto' || rng() < 0.4),
  );
  if (tempting.length > 0) {
    return pick(tempting, rng)!.islandName;
  }
  const others = ISLANDS.filter((i) => i.name !== current);
  return pick(others, rng)?.name ?? ISLANDS[0].name;
}

export interface CrewTickOptions {
  daysElapsed?: number;
  preferredKind?: CrewEventKind;
  random?: () => number;
  force?: boolean;
}

export interface CrewTickResult {
  chronicle: Chronicle;
  event?: CrewEvent;
}

/**
 * Ejecuta un latido autónomo real de la tripulación (0 llamadas a Gemini):
 * conversaciones, propuestas de destino, reacciones a noticias del mundo,
 * discusiones internas, amistades graduales, entrenamiento y aventuras individuales.
 */
export function tickCrewAutonomy(chronicle: Chronicle, options?: CrewTickOptions): CrewTickResult {
  const rng = options?.random ?? Math.random;
  let next = ensureCrewProfiles(chronicle);
  const crew = next.characters.filter((c) => !c.isProtagonist && c.isCrewMember && c.status === 'Vivo');
  if (crew.length === 0) return { chronicle: next };

  const dir = next.worldDirector;
  const day = dir?.worldDay ?? 1;
  const recentEvents = dir?.crewEvents ?? [];
  const dLabel = dateLabel(next);
  const islandName = findIsland(next.protagonist.location)?.name ?? next.protagonist.location;
  const latestNews = (next.newspaperArticles ?? []).at(-1);

  // Build eligible kinds
  const pool: CrewEventKind[] = [
    'conversacion',
    'propuesta_viaje',
    'entrenamiento',
    'estrategia',
    'pedido_ayuda',
    'iniciativa',
    'aventura_individual',
  ];
  if (latestNews) pool.push('comentario_evento');
  if (crew.length >= 2) {
    pool.push('discusion_interna', 'amistad', 'desacuerdo');
  }

  let kind = options?.preferredKind;
  if (!kind) {
    // Avoid immediate duplicate kind
    const lastKind = recentEvents.at(-1)?.kind;
    const fresh = pool.filter((k) => k !== lastKind);
    kind = pick(fresh.length ? fresh : pool, rng) ?? 'conversacion';
  }

  const actorA = pick(crew, rng)!;
  const others = crew.filter((c) => c.id !== actorA.id);
  const actorB = others.length ? pick(others, rng) : undefined;
  const profA = actorA.crewProfile!;

  let event: CrewEvent | undefined;
  let nextChars = next.characters.map((c) => ({ ...c }));
  let berriesDelta = 0;

  const patchChar = (id: string, fn: (ch: CharacterSheet) => CharacterSheet) => {
    nextChars = nextChars.map((ch) => (ch.id === id ? fn(ch) : ch));
  };

  if (kind === 'discusion_interna' && actorB) {
    const reason = pick(
      [
        'cómo repartir los últimos Berries del fondo común',
        'si conviene arriesgarse frente a una patrulla de la Marina',
        'el ritmo de las guardias nocturnas',
        `la decisión más prudente en ${islandName}`,
      ],
      rng,
    )!;
    const note = `Discutieron por ${reason}.`;
    event = {
      id: makeCrewEventId('disc'),
      kind,
      title: `Choque entre ${actorA.name} y ${actorB.name}`,
      summary: `${actorA.name} y ${actorB.name} tuvieron una discusión acalorada sobre ${reason}. Ambos defienden su postura y ninguno quiso ceder todavía.`,
      actorIds: [actorA.id, actorB.id],
      actorNames: [actorA.name, actorB.name],
      moraleDelta: -6,
      date: { ...next.currentDate },
      dayStamp: day,
    };
    patchChar(actorA.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? {
            ...updateOpinion(ch.crewProfile, actorB.id, actorB.name, -10, note),
            morale: clampMorale(ch.crewProfile.morale - 6),
            currentActivity: `Molesto tras discutir con ${actorB.name}`,
            evolutionLog: [...ch.crewProfile.evolutionLog, `${dLabel}: ${note}`].slice(-12),
          }
        : ch.crewProfile,
      memories: [...(ch.memories ?? []), { id: `mem-${event!.id}-a`, dateLabel: dLabel, kind: 'conversacion' as const, note }].slice(-25),
    }));
    patchChar(actorB.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? {
            ...updateOpinion(ch.crewProfile, actorA.id, actorA.name, -9, note),
            morale: clampMorale(ch.crewProfile.morale - 5),
            currentActivity: `Pensando con el ceño fruncido tras el roce con ${actorA.name}`,
            evolutionLog: [...ch.crewProfile.evolutionLog, `${dLabel}: ${note}`].slice(-12),
          }
        : ch.crewProfile,
      memories: [...(ch.memories ?? []), { id: `mem-${event!.id}-b`, dateLabel: dLabel, kind: 'conversacion' as const, note }].slice(-25),
    }));
  } else if (kind === 'desacuerdo' && actorB) {
    const note = `Diferencia de criterio sobre el rumbo de la banda.`;
    event = {
      id: makeCrewEventId('desa'),
      kind,
      title: `Desacuerdo táctico: ${actorA.name} discrepa con ${actorB.name}`,
      summary: `${actorA.name} advirtió que el plan de ${actorB.name} ignora riesgos clave en ${islandName}. No llegó a gritos, pero dejó tensión en cubierta.`,
      actorIds: [actorA.id, actorB.id],
      actorNames: [actorA.name, actorB.name],
      moraleDelta: -3,
      date: { ...next.currentDate },
      dayStamp: day,
    };
    patchChar(actorA.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? {
            ...updateOpinion(ch.crewProfile, actorB.id, actorB.name, -5, note),
            morale: clampMorale(ch.crewProfile.morale - 3),
          }
        : ch.crewProfile,
    }));
  } else if (kind === 'amistad' && actorB) {
    const sharedMoment = pick(
      [
        'cubrirse la guardia bajo la lluvia',
        'compartir una cena tranquila recordando sus hogares',
        'reparar juntos un daño menor en el barco',
        'reírse de una anécdota absurda del último puerto',
      ],
      rng,
    )!;
    const note = `Se acercaron al ${sharedMoment}.`;
    event = {
      id: makeCrewEventId('amis'),
      kind,
      title: `Buen momento entre ${actorA.name} y ${actorB.name}`,
      summary: `${actorA.name} y ${actorB.name} fortalecieron su confianza al ${sharedMoment}. El ambiente a bordo mejora naturalmente.`,
      actorIds: [actorA.id, actorB.id],
      actorNames: [actorA.name, actorB.name],
      moraleDelta: 7,
      date: { ...next.currentDate },
      dayStamp: day,
    };
    patchChar(actorA.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? {
            ...updateOpinion(ch.crewProfile, actorB.id, actorB.name, 10, note),
            morale: clampMorale(ch.crewProfile.morale + 7),
            evolutionLog: [...ch.crewProfile.evolutionLog, `${dLabel}: ${note}`].slice(-12),
          }
        : ch.crewProfile,
      memories: [...(ch.memories ?? []), { id: `mem-${event!.id}-a`, dateLabel: dLabel, kind: 'conversacion' as const, note }].slice(-25),
    }));
    patchChar(actorB.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? {
            ...updateOpinion(ch.crewProfile, actorA.id, actorA.name, 10, note),
            morale: clampMorale(ch.crewProfile.morale + 6),
          }
        : ch.crewProfile,
      memories: [...(ch.memories ?? []), { id: `mem-${event!.id}-b`, dateLabel: dLabel, kind: 'conversacion' as const, note }].slice(-25),
    }));
  } else if (kind === 'entrenamiento') {
    const newLevel = profA.trainingLevel + 6;
    const nextPower = (actorA.powerRating ?? 22) + 1;
    const evolved = newLevel >= 100 || nextPower % 5 === 0;
    const evolutionMsg = evolved
      ? `${dLabel}: ${actorA.name} perfeccionó «${profA.trainingFocus}» (poder ${nextPower}).`
      : `${dLabel}: sesión intensa de ${profA.trainingFocus}.`;
    event = {
      id: makeCrewEventId('entr'),
      kind,
      title: `${actorA.name} entrena por su cuenta`,
      summary: `${actorA.name} dedicó horas extra a ${profA.trainingFocus}. Su disciplina da frutos reales: progreso al ${newLevel}% y poder ${nextPower}.`,
      actorIds: [actorA.id],
      actorNames: [actorA.name],
      moraleDelta: 4,
      date: { ...next.currentDate },
      dayStamp: day,
    };
    patchChar(actorA.id, (ch) => ({
      ...ch,
      powerRating: nextPower,
      crewProfile: ch.crewProfile
        ? {
            ...ch.crewProfile,
            trainingLevel: newLevel,
            morale: clampMorale(ch.crewProfile.morale + 4),
            currentActivity: `Recuperando el aliento tras entrenar ${ch.crewProfile.trainingFocus}`,
            evolutionLog: [...ch.crewProfile.evolutionLog, evolutionMsg].slice(-12),
          }
        : ch.crewProfile,
    }));
  } else if (kind === 'propuesta_viaje') {
    const targetIsland = pickProposedIsland(next, rng);
    const opp = next.worldDirector?.islandMap?.[targetIsland]?.opportunity;
    event = {
      id: makeCrewEventId('viaj'),
      kind,
      title: `${actorA.name} propone zarpar hacia ${targetIsland}`,
      summary: opp
        ? `${actorA.name} señaló ${targetIsland} en el mapa: «Escuché de "${opp.title}" (${opp.rewardSummary}). Nos conviene ir antes de que pase la oportunidad.»`
        : `${actorA.name} marcó ${targetIsland} como el siguiente puerto ideal para avanzar hacia su meta: ${profA.currentGoal}.`,
      actorIds: [actorA.id],
      actorNames: [actorA.name],
      suggestedIsland: targetIsland,
      moraleDelta: 3,
      date: { ...next.currentDate },
      dayStamp: day,
    };
    patchChar(actorA.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? {
            ...ch.crewProfile,
            currentActivity: `Estudiando rutas hacia ${targetIsland}`,
            morale: clampMorale(ch.crewProfile.morale + 3),
          }
        : ch.crewProfile,
    }));
  } else if (kind === 'comentario_evento' && latestNews) {
    event = {
      id: makeCrewEventId('news'),
      kind,
      title: `${actorA.name} comenta el periódico del día`,
      summary: `Al leer «${latestNews.headline}», ${actorA.name} opinó con preocupación: «Esto va a sacudir el equilibrio de los mares. Más vale no subestimar a quienes se están moviendo ahora.»`,
      actorIds: [actorA.id],
      actorNames: [actorA.name],
      moraleDelta: 1,
      date: { ...next.currentDate },
      dayStamp: day,
    };
    patchChar(actorA.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? {
            ...ch.crewProfile,
            currentActivity: `Debatiendo la noticia «${latestNews.headline.slice(0, 32)}»`,
            evolutionLog: [...ch.crewProfile.evolutionLog, `${dLabel}: reflexionó sobre «${latestNews.headline.slice(0, 38)}».`].slice(-12),
          }
        : ch.crewProfile,
      memories: [...(ch.memories ?? []), { id: `mem-${event!.id}`, dateLabel: dLabel, kind: 'conversacion' as const, note: `Reaccionó a «${latestNews.headline}».` }].slice(-25),
    }));
  } else if (kind === 'aventura_individual') {
    const foundBerries = Math.round((8 + rng() * 18) * 1000);
    berriesDelta = foundBerries;
    const discoveries = [
      `un almacén abandonado con mapas viejos y ${foundBerries.toLocaleString('es-ES')} Berries`,
      `una pista de un contrabandista local sobre movimientos de la Marina y ${foundBerries.toLocaleString('es-ES')} Berries en vales`,
      `un rincón oculto de ${islandName} con suministros raros valorados en ${foundBerries.toLocaleString('es-ES')} Berries`,
    ];
    const discovery = pick(discoveries, rng)!;
    event = {
      id: makeCrewEventId('aven'),
      kind,
      title: `Aventura individual de ${actorA.name} en ${islandName}`,
      summary: `Mientras el capitán atendía otros asuntos, ${actorA.name} investigó por su cuenta las callejuelas de ${islandName} y encontró ${discovery}.`,
      actorIds: [actorA.id],
      actorNames: [actorA.name],
      discoveryNote: `Hallazgo de ${actorA.name}: ${discovery}.`,
      berriesDelta: foundBerries,
      moraleDelta: 6,
      date: { ...next.currentDate },
      dayStamp: day,
    };
    patchChar(actorA.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? {
            ...ch.crewProfile,
            morale: clampMorale(ch.crewProfile.morale + 6),
            currentActivity: `Regresando orgulloso tras explorar ${islandName}`,
            evolutionLog: [...ch.crewProfile.evolutionLog, `${dLabel}: salió solo en ${islandName} y descubrió ${discovery}.`].slice(-12),
          }
        : ch.crewProfile,
      memories: [...(ch.memories ?? []), { id: `mem-${event!.id}`, dateLabel: dLabel, kind: 'conversacion' as const, note: `Aventura individual en ${islandName}: ${discovery}.` }].slice(-25),
    }));
  } else if (kind === 'estrategia') {
    event = {
      id: makeCrewEventId('estr'),
      kind,
      title: `${actorA.name} plantea una estrategia`,
      summary: `${actorA.name} sugirió dividir tareas en ${islandName}: evitar enfrentamientos innecesarios, asegurar provisiones y recabar rumores antes de levantar anclas.`,
      actorIds: [actorA.id],
      actorNames: [actorA.name],
      moraleDelta: 2,
      date: { ...next.currentDate },
      dayStamp: day,
    };
  } else if (kind === 'pedido_ayuda') {
    const worry = profA.fears[0] ?? 'un asunto pendiente de su pasado';
    event = {
      id: makeCrewEventId('ayud'),
      kind,
      title: `${actorA.name} te confía una preocupación`,
      summary: `${actorA.name} se apartó contigo en cubierta: le inquieta «${worry}» y te pidió que no lo dejes solo cuando llegue el momento de enfrentarlo.`,
      actorIds: [actorA.id],
      actorNames: [actorA.name],
      moraleDelta: -2,
      date: { ...next.currentDate },
      dayStamp: day,
    };
    patchChar(actorA.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? {
            ...ch.crewProfile,
            morale: clampMorale(ch.crewProfile.morale - 2),
            currentActivity: 'Buscando consejo tranquilo en cubierta',
          }
        : ch.crewProfile,
    }));
  } else if (kind === 'iniciativa') {
    event = {
      id: makeCrewEventId('inic'),
      kind,
      title: `Iniciativa de ${actorA.name}`,
      summary: `Sin esperar órdenes, ${actorA.name} organizó el inventario del barco, reforzó los cabos y dejó todo listo para zarpar cuando el capitán lo decida.`,
      actorIds: [actorA.id],
      actorNames: [actorA.name],
      moraleDelta: 4,
      date: { ...next.currentDate },
      dayStamp: day,
    };
    patchChar(actorA.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? { ...ch.crewProfile, morale: clampMorale(ch.crewProfile.morale + 4) }
        : ch.crewProfile,
    }));
  } else {
    // conversacion espontánea
    const otherText = actorB ? ` junto a ${actorB.name}` : '';
    event = {
      id: makeCrewEventId('conv'),
      kind: 'conversacion',
      title: `Charla en cubierta de ${actorA.name}${otherText}`,
      summary: actorB
        ? `${actorA.name} y ${actorB.name} hablaron sobre «${profA.dream}» y lo que esperan encontrar más allá de ${islandName}.`
        : `${actorA.name} se acercó al timón para recordar su sueño («${profA.dream}») y preguntar qué piensa hacer el capitán en ${islandName}.`,
      actorIds: actorB ? [actorA.id, actorB.id] : [actorA.id],
      actorNames: actorB ? [actorA.name, actorB.name] : [actorA.name],
      moraleDelta: 3,
      date: { ...next.currentDate },
      dayStamp: day,
    };
    patchChar(actorA.id, (ch) => ({
      ...ch,
      crewProfile: ch.crewProfile
        ? { ...ch.crewProfile, morale: clampMorale(ch.crewProfile.morale + 3) }
        : ch.crewProfile,
    }));
  }

  if (!event) return { chronicle: next };

  const curDir = next.worldDirector;
  const nextChronicle: Chronicle = {
    ...next,
    protagonist: {
      ...next.protagonist,
      berries: Math.max(0, next.protagonist.berries + berriesDelta),
    },
    characters: nextChars,
    worldDirector: curDir
      ? {
          ...curDir,
          crewEvents: [...(curDir.crewEvents ?? []), event].slice(-MAX_CREW_EVENTS),
        }
      : curDir,
  };

  return { chronicle: nextChronicle, event };
}

export function resolveCrewEvent(chronicle: Chronicle, eventId: string): Chronicle {
  const dir = chronicle.worldDirector;
  if (!dir?.crewEvents?.length) return chronicle;
  return {
    ...chronicle,
    worldDirector: {
      ...dir,
      crewEvents: dir.crewEvents.map((ev) => (ev.id === eventId ? { ...ev, resolved: true } : ev)),
    },
  };
}

/** Inyecta un resumen compacto de la tripulación autónoma en el prompt de Gemini. */
export function buildCrewPromptContext(chronicle: Chronicle): string {
  const crew = chronicle.characters.filter((c) => !c.isProtagonist && c.isCrewMember && c.status === 'Vivo');
  if (crew.length === 0) return '';

  const lines: string[] = ['TRIPULACIÓN AUTÓNOMA (tienen vida propia, opiniones y evolución):'];
  for (const member of crew.slice(0, 6)) {
    const p = member.crewProfile;
    if (!p) {
      lines.push(`- ${member.name} (${member.crewRole || member.occupation}): meta ${member.wantsConscious}`);
      continue;
    }
    lines.push(
      `- ${member.name} (${member.crewRole || member.occupation}) · Moral ${p.morale}/100 · Entreno ${p.trainingLevel}% · Sueño: ${p.dream} · Actividad: ${p.currentActivity}`,
    );
  }
  const recentCrewEv = (chronicle.worldDirector?.crewEvents ?? []).slice(-3);
  if (recentCrewEv.length > 0) {
    lines.push('Momentos recientes de la tripulación:');
    for (const ev of recentCrewEv) {
      lines.push(`- [${CREW_EVENT_LABELS[ev.kind]}] ${ev.title}: ${ev.summary}`);
    }
  }
  return lines.join('\n');
}
