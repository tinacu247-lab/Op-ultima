import type {
  ActiveEncounter,
  CharacterSheet,
  Chronicle,
  EncounterOption,
  EncounterStance,
  EncounterType,
} from './types';
import { findIsland } from './islands';
import { formatBountyShort } from './bountySystem';
import { getWorldAffinity, canFightLethally } from './worldRelations';
import type { PendingCombat, Terrain } from './combat';

export const ENCOUNTER_TYPE_LABELS: Record<EncounterType, string> = {
  canon: 'Figura canon',
  pirata_original: 'Pirata errante',
  posible_nakama: 'Posible nakama',
  reencuentro: 'Reencuentro',
  rival: 'Cruce con rival',
  enemigo: 'Presencia hostil',
  comerciante_habitante: 'Habitante / Comerciante',
  misterioso: 'Figura misteriosa',
  discusion_npc: 'Discusión entre NPC',
  involucrado_evento: 'Testigo de un suceso',
};

export const ENCOUNTER_STANCE_LABELS: Record<EncounterStance, string> = {
  amistoso: 'Abierto / Amistoso',
  curioso: 'Curioso',
  desconfiado: 'Desconfiado',
  negociador: 'Negociador',
  hostil: 'Hostil',
  evasivo: 'Evasivo',
  neutral: 'Distante / Neutral',
};

function makeEncId(prefix = 'enc'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function pick<T>(arr: T[], rng: () => number): T | undefined {
  if (!arr.length) return undefined;
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function inferEncounterTerrain(location: string): Terrain {
  const l = location.toLowerCase();
  if (/kairoseki/.test(l)) return 'Zona con kairoseki';
  if (/orilla|playa|muelle|costa/.test(l)) return 'Orilla del mar';
  if (/barco|cubierta/.test(l)) return 'Cubierta';
  return 'Ciudad';
}

function lastSharedMemoryNote(hero: CharacterSheet | undefined, actor: CharacterSheet): string | null {
  const actorMem = (actor.memories ?? []).find((m) =>
    hero ? m.note.toLowerCase().includes(hero.name.toLowerCase().split(' ')[0]) : false,
  );
  if (actorMem) return actorMem.note;
  return (actor.memories ?? []).at(-1)?.note ?? null;
}

function relationScoreBetween(hero: CharacterSheet | undefined, actor: CharacterSheet): number | null {
  if (!hero) return null;
  const link = hero.relationships.find((r) => r.targetId === actor.id || r.targetName.toLowerCase() === actor.name.toLowerCase());
  return link ? link.score : null;
}

const ENVIRONMENTS: Array<{ id: string; text: (island: string) => string }> = [
  { id: 'env-taberna', text: (i) => `Una taberna ruidosa de ${i}, entre olor a salitre, ron barato y madera húmeda.` },
  { id: 'env-muelle', text: (i) => `El muelle norte de ${i}, donde las poleas crujen y la neblina oculta los cascos atracados.` },
  { id: 'env-mercado', text: (i) => `El mercado callejero de ${i}, lleno de lonas tensadas por el viento y murmullos de marineros.` },
  { id: 'env-mirador', text: (i) => `Un mirador de piedra sobre la bahía de ${i}, apartado del bullicio del puerto.` },
  { id: 'env-astillero', text: (i) => `Los callejones cercanos al astillero de ${i}, entre virutas de madera y hierro frío.` },
];

export interface GenerateEncounterOptions {
  preferredType?: EncounterType;
  random?: () => number;
  allowCrossLocationCanon?: boolean;
}

/**
 * Genera un encuentro con identidad propia respetando:
 * - Cronología, ubicación y conocimientos canon (no teletransporta Yonko ni fallecidos).
 * - Vínculos y memorias previas (reencuentros reales).
 * - Acontecimientos recientes del mundo / periódico.
 * - Anti-repetición de plantillas y firmas.
 */
export function generateEncounter(chronicle: Chronicle, options?: GenerateEncounterOptions): ActiveEncounter | null {
  const rng = options?.random ?? Math.random;
  const dir = chronicle.worldDirector;
  const day = dir?.worldDay ?? 1;
  const recent = dir?.recentEncounterSignatures ?? [];
  const hero = chronicle.characters.find((c) => c.isProtagonist);
  const heroName = hero?.name ?? 'Viajero';
  const islandDef = findIsland(chronicle.protagonist.location);
  const islandName = islandDef?.name ?? chronicle.protagonist.location;
  const islandLower = islandName.toLowerCase();

  const livingOthers = chronicle.characters.filter((c) => !c.isProtagonist && c.status === 'Vivo');
  const here = livingOthers.filter((c) => !c.isCrewMember && c.location.toLowerCase().includes(islandLower));
  const canonHere = here.filter((c) => c.isCanon);
  const knownBefore = livingOthers.filter(
    (c) =>
      !c.isCrewMember &&
      ((relationScoreBetween(hero, c) !== null) || (c.memories ?? []).length > 0),
  );
  const rivals = livingOthers.filter((c) => !c.isCrewMember && (c.role === 'Rival' || c.role === 'Antagonista'));
  const crewCandidates = here.filter((c) => c.role !== 'Antagonista' && c.role !== 'Marina / Gobierno');
  const originalPirates = livingOthers.filter((c) => !c.isCanon && !c.isCrewMember && /pirata|espadach|cazar/i.test(c.occupation));
  const recentEvents = (chronicle.worldEvents ?? []).slice(-6).reverse();
  const recentEventWithActor = recentEvents.find((ev) =>
    ev.actorIds.some((id) => livingOthers.some((c) => c.id === id && !c.isCrewMember)),
  );

  // Construir menú de candidatos según el estado real del mundo
  const pool: EncounterType[] = [];
  if (canonHere.length > 0) pool.push('canon');
  if (knownBefore.length > 0) pool.push('reencuentro');
  if (recentEventWithActor) pool.push('involucrado_evento');
  if (here.length >= 2) pool.push('discusion_npc');
  if (crewCandidates.length > 0) pool.push('posible_nakama');
  if (rivals.length > 0) pool.push('rival');
  if (originalPirates.length > 0) pool.push('pirata_original');
  pool.push('enemigo', 'comerciante_habitante', 'misterioso');

  const isRecentSig = (sig: string) => recent.some((r) => r.signature === sig && Math.abs(day - r.day) < 8);
  const pickFreshTemplate = (type: EncounterType, candidates: string[]): string => {
    const unused = candidates.filter((tpl) => !recent.slice(-4).some((r) => r.type === type && r.templateId === tpl));
    return pick(unused.length ? unused : candidates, rng) ?? candidates[0];
  };

  let chosenType = options?.preferredType;
  if (!chosenType) {
    const freshTypes = pool.filter((t) => !recent.slice(-2).some((r) => r.type === t));
    chosenType = pick(freshTypes.length ? freshTypes : pool, rng) ?? 'comerciante_habitante';
  }

  const envObj = pick(ENVIRONMENTS, rng) ?? ENVIRONMENTS[0];
  const envText = envObj.text(islandName);
  const heroBounty = chronicle.protagonist.bounty;
  const recognizesHero = heroBounty >= 5_000_000 || (chronicle.worldDirector?.notorietyStreak ?? 0) >= 2;

  const finalize = (enc: ActiveEncounter): ActiveEncounter | null => {
    if (!enc.actorNames.length || !enc.title.trim()) return null;
    if (isRecentSig(enc.signature) && !options?.preferredType) return null;
    return enc;
  };

  // 1. CANON (solo si coincide ubicación/cronología o el jugador lo pide explícitamente)
  if (chosenType === 'canon') {
    const actor = pick(canonHere, rng) ?? (options?.allowCrossLocationCanon ? pick(livingOthers.filter((c) => c.isCanon && !c.isYonko), rng) : undefined);
    if (actor) {
      const tpl = pickFreshTemplate('canon', ['canon-taberna', 'canon-muelle']);
      const affinity = hero ? getWorldAffinity(chronicle, hero, actor) : 0;
      const rel = relationScoreBetween(hero, actor);
      const mem = lastSharedMemoryNote(hero, actor);
      const stance: EncounterStance = affinity >= 45 ? 'amistoso' : rel !== null && rel <= -25 ? 'hostil' : rel !== null && rel >= 25 ? 'amistoso' : 'desconfiado';
      const allowLethalChallenge = hero ? canFightLethally(chronicle, hero, actor) : true;
      return finalize({
        id: makeEncId('enc'),
        signature: `canon:${actor.id}:${islandName}`,
        templateId: tpl,
        type: 'canon',
        title: `${actor.name} en ${islandName}`,
        location: islandName,
        region: chronicle.protagonist.seaRegion || 'Grand Line',
        date: { ...chronicle.currentDate },
        dayStamp: day,
        actorIds: [actor.id],
        actorNames: [actor.name],
        stance,
        isCanon: true,
        context:
          tpl === 'canon-taberna'
            ? `${actor.name} entró a descansar lejos de las miradas y sigue su propia agenda: ${actor.wantsConscious}.`
            : `${actor.name} apareció en el muelle ajustando su ruta hacia su próximo objetivo.`,
        environment: envText,
        presentation: `${actor.name}${actor.alias ? ` «${actor.alias}»` : ''} ocupa su espacio con naturalidad; ${actor.occupation.toLowerCase()}. ${mem ? `No ha olvidado un hecho reciente: «${mem}».` : 'Parece concentrado en sus propios asuntos.'}`,
        personality: `${actor.biography.slice(0, 140)}`,
        dialogue:
          stance === 'hostil'
            ? `«No tengo tiempo para perder con vos, ${heroName}. Si buscás problemas, hablá claro o seguí caminando.»`
            : recognizesHero
              ? `«¿${heroName}? Escuché tu nombre hace poco (${formatBountyShort(heroBounty)}). No pensaba cruzarme contigo acá.»`
              : `«¿Qué te trae por ${islandName}? Este puerto no suele regalar nada.»`,
        reactions: 'Observa tus gestos antes de decidir si vale la pena confiar, negociar o cortar la conversación.',
        possibleConsequences: 'Podés sembrar un vínculo futuro, obtener una pista, provocar una ruptura o incluso chocar.',
        options: [
          {
            id: 'opt-talk',
            label: 'Conversar con calma y mostrar respeto por su ruta',
            intent: 'conversar',
            relationDelta: stance === 'hostil' ? 2 : 8,
            memoryNote: `Intercambio sereno en ${islandName}.`,
            outcomeText: `${actor.name} responde con franqueza medida y reconoce tu temple, aunque no entrega todos sus secretos.`,
          },
          {
            id: 'opt-observe',
            label: 'Observar en silencio qué trama sin interrumpirlo',
            intent: 'observar',
            relationDelta: 0,
            memoryNote: `Visto en ${islandName} atendiendo sus propios asuntos.`,
            outcomeText: `Notas que ${actor.name} vigila los despachos del puerto antes de seguir su camino.`,
          },
          {
            id: 'opt-challenge',
            label: allowLethalChallenge ? 'Desafiar su postura directamente' : 'Proponer un brindis o cruce amistoso',
            intent: allowLethalChallenge ? 'desafiar' : 'conversar',
            relationDelta: allowLethalChallenge ? -18 : 10,
            memoryNote: allowLethalChallenge ? `Tensión abierta en ${islandName}.` : `Brindis y respeto mutuo en ${islandName}.`,
            outcomeText: allowLethalChallenge
              ? `${actor.name} te mide en silencio; el aire se vuelve cortante.`
              : `${actor.name} suelta una carcajada cálida y alza el vaso contigo antes de seguir su rumbo.`,
            triggersCombat: allowLethalChallenge,
            enemyPower: Math.min(85, actor.powerRating ?? 45),
            enemyAi: 'duelista',
          },
          {
            id: 'opt-leave',
            label: 'Asentir y dejarlo seguir su camino',
            intent: 'marcharse',
            relationDelta: 0,
            memoryNote: `Cruce breve sin conflicto en ${islandName}.`,
            outcomeText: `${actor.name} apenas alza un dedo a modo de saludo antes de volver a lo suyo.`,
          },
        ],
        status: 'activo',
      });
    }
  }

  // 2. REENCUENTRO (reconoce vínculos y memorias reales)
  if (chosenType === 'reencuentro' && knownBefore.length > 0) {
    const actor = pick(knownBefore, rng)!;
    const affinity = hero ? getWorldAffinity(chronicle, hero, actor) : 0;
    const rel = relationScoreBetween(hero, actor) ?? affinity;
    const mem = lastSharedMemoryNote(hero, actor);
    const tpl = pickFreshTemplate('reencuentro', ['re-sombra', 're-saludo']);
    const stance: EncounterStance = affinity >= 45 ? 'amistoso' : rel <= -20 ? 'hostil' : rel >= 25 ? 'amistoso' : 'desconfiado';
    return finalize({
      id: makeEncId('enc'),
      signature: `reencuentro:${actor.id}:${day}`,
      templateId: tpl,
      type: 'reencuentro',
      title: `Reencuentro inesperado con ${actor.name}`,
      location: islandName,
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      date: { ...chronicle.currentDate },
      dayStamp: day,
      actorIds: [actor.id],
      actorNames: [actor.name],
      stance,
      isCanon: Boolean(actor.isCanon),
      context: `Tus caminos vuelven a cruzarse sin planearlo en ${islandName}.`,
      environment: envText,
      presentation:
        tpl === 're-sombra'
          ? `Al girar la esquina, reconocés una silueta familiar: ${actor.name} se detiene un segundo antes de sonreír de costado.`
          : `Entre la gente del puerto, la voz de ${actor.name} corta el murmullo antes de que alcances a verlo.`,
      personality: `${actor.wantsConscious || 'Sigue fiel a sus propios principios.'}`,
      dialogue:
        rel >= 25
          ? `«¡Vaya sorpresa, ${heroName}!${mem ? ` Todavía me acuerdo de aquello: ${mem}` : ' ¿Cómo te trata este mar?'}»`
          : rel <= -20
            ? `«Sabía que volveríamos a vernos.${mem ? ` No olvidé lo que pasó: ${mem}` : ''}»`
            : `«Otra vez vos.${mem ? ` Desde la última vez (${mem}) cambiaron varias cosas.` : ''}»`,
      reactions:
        stance === 'desconfiado'
          ? 'Te mide con cautela y podría mentir o cortar la charla si percibe una trampa.'
          : stance === 'hostil'
            ? 'No busca amistad; tolera apenas tus palabras antes de llevar la mano al arma.'
            : 'Recuerda lo compartido, aunque no dejará de lado sus propias metas.',
      possibleConsequences: 'Refuerza un lazo antiguo, abre un acuerdo exclusivo o reaviva una vieja cuenta pendiente.',
      options: [
        {
          id: 'opt-catchup',
          label: 'Compartir noticias de la travesía',
          intent: 'conversar',
          relationDelta: stance === 'hostil' ? -2 : 12,
          memoryNote: `Reencuentro en ${islandName}.`,
          outcomeText: `${actor.name} recuerda lo ocurrido entre ambos y se pone al día sobre sus planes.`,
        },
        {
          id: 'opt-negotiate',
          label: 'Proponer un intercambio de información o favor',
          intent: 'negociar',
          relationDelta: 4,
          memoryNote: `Acuerdo tentativo en ${islandName}.`,
          outcomeText: `${actor.name} escucha tu propuesta con interés práctico.`,
        },
        {
          id: 'opt-confront',
          label: 'Ajustar cuentas pendientes',
          intent: 'desafiar',
          relationDelta: -20,
          memoryNote: `Duelo desatado tras el reencuentro en ${islandName}.`,
          outcomeText: `${actor.name} no retrocede un centímetro.`,
          triggersCombat: true,
          enemyPower: Math.max(20, actor.powerRating ?? 35),
          enemyAi: 'duelista',
        },
        {
          id: 'opt-pass',
          label: 'Seguir de largo sin detenerte',
          intent: 'marcharse',
          relationDelta: stance === 'amistoso' ? -4 : 0,
          memoryNote: `Decidiste no detenerte al verlo en ${islandName}.`,
          outcomeText: `${actor.name} te sigue con la mirada antes de perderse entre la multitud.`,
        },
      ],
      status: 'activo',
    });
  }

  // 3. INVOLUCRADO EN ACONTECIMIENTO RECIENTE DEL MUNDO
  if (chosenType === 'involucrado_evento' && recentEventWithActor) {
    const actorId = recentEventWithActor.actorIds.find((id) => livingOthers.some((c) => c.id === id && !c.isCrewMember));
    const actor = livingOthers.find((c) => c.id === actorId);
    if (actor) {
      return finalize({
        id: makeEncId('enc'),
        signature: `ev:${recentEventWithActor.id}:${actor.id}`,
        templateId: 'ev-testigo',
        type: 'involucrado_evento',
        title: `${actor.name} tras «${recentEventWithActor.title.slice(0, 40)}»`,
        location: islandName,
        region: chronicle.protagonist.seaRegion || 'Grand Line',
        date: { ...chronicle.currentDate },
        dayStamp: day,
        actorIds: [actor.id],
        actorNames: [actor.name],
        stance: 'desconfiado',
        isCanon: Boolean(actor.isCanon),
        relatedEventId: recentEventWithActor.id,
        context: `Este encuentro está atado a un hecho real reciente del mundo: ${recentEventWithActor.title}.`,
        environment: envText,
        presentation: `${actor.name} carga con el cansancio y la tensión de los sucesos recientes en ${recentEventWithActor.location}.`,
        personality: actor.wantsConscious || 'Pragmático y reservado.',
        dialogue: `«Los periódicos nunca cuentan ni la mitad de lo que pasó en ${recentEventWithActor.location}. Si querés la verdad, no hables tan fuerte.»`,
        reactions: 'Sospecha que trabajes para la Marina o un rival; solo se abre si le das una razón sólida.',
        possibleConsequences: 'Podés conseguir una pista real del mundo, ganar un contacto o quedar envuelto en su problema.',
        options: [
          {
            id: 'opt-ask',
            label: 'Pedir su versión real de lo ocurrido',
            intent: 'conversar',
            relationDelta: 8,
            memoryNote: `Escuchaste su versión de «${recentEventWithActor.title}».`,
            outcomeText: `${actor.name} te revela un detalle que el Diario Económico Mundial omitió.`,
          },
          {
            id: 'opt-offer-help',
            label: 'Ofrecer cobertura temporal (sin pedir nada aún)',
            intent: 'ayudar',
            relationDelta: 15,
            memoryNote: `Lo ayudaste tras «${recentEventWithActor.title}».`,
            outcomeText: `${actor.name} recuerda el gesto; ahora te debe un favor real.`,
          },
          {
            id: 'opt-ignore',
            label: 'No meterte en asuntos ajenos',
            intent: 'marcharse',
            relationDelta: 0,
            memoryNote: `Decidiste mantenerte al margen en ${islandName}.`,
            outcomeText: `${actor.name} desaparece entre la bruma llevándose su secreto.`,
          },
        ],
        status: 'activo',
      });
    }
  }

  // 4. DISCUSIÓN ENTRE NPC
  if (chosenType === 'discusion_npc' && here.length >= 2) {
    const [a, b] = [here[0], here[1]];
    return finalize({
      id: makeEncId('enc'),
      signature: `disc:${[a.id, b.id].sort().join('-')}:${islandName}`,
      templateId: 'disc-calle',
      type: 'discusion_npc',
      title: `Discusión acalorada: ${a.name} vs ${b.name}`,
      location: islandName,
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      date: { ...chronicle.currentDate },
      dayStamp: day,
      actorIds: [a.id, b.id],
      actorNames: [a.name, b.name],
      stance: 'hostil',
      isCanon: Boolean(a.isCanon || b.isCanon),
      context: `Presencias un choque verbal real entre dos figuras locales con intereses opuestos.`,
      environment: envText,
      presentation: `${a.name} golpea la mesa mientras ${b.name} se cruza de brazos con media sonrisa. Nadie te miró todavía.`,
      personality: `${a.name}: ${a.wantsConscious}. ${b.name}: ${b.wantsConscious}.`,
      dialogue: `«¡Si seguís entorpeciendo mis tratos, te juro que no salís del puerto!», escupe ${a.name}. ${b.name} ni parpadea: «Probá, entonces.»`,
      reactions: 'No gira en torno a vos: si intervenís, uno gana confianza y el otro resentimiento.',
      possibleConsequences: 'Apoyar a uno altera tu relación con ambos; observar te da ventaja sin arriesgar nada.',
      options: [
        {
          id: 'opt-side-a',
          label: `Respaldar a ${a.name}`,
          intent: 'ayudar',
          relationDelta: 12,
          memoryNote: `Te pusiste del lado de ${a.name} frente a ${b.name}.`,
          outcomeText: `${a.name} agradece el respaldo; ${b.name} se retira lanzándote una mirada fría.`,
        },
        {
          id: 'opt-mediate',
          label: 'Frenar la pelea sin tomar partido',
          intent: 'negociar',
          relationDelta: 4,
          memoryNote: `Mediaste en su discusión en ${islandName}.`,
          outcomeText: `Ambos bajan el tono de mala gana, pero dejan claro que la disputa sigue viva.`,
        },
        {
          id: 'opt-observe',
          label: 'Escuchar desde la barra sin meterte',
          intent: 'observar',
          relationDelta: 0,
          memoryNote: `Presenciaste la discusión entre ${a.name} y ${b.name}.`,
          outcomeText: `Te quedás con información útil sobre los roces locales sin hacer enemigos.`,
        },
      ],
      status: 'activo',
    });
  }

  // 5. POSIBLE NAKAMA
  if (chosenType === 'posible_nakama' && crewCandidates.length > 0) {
    const actor = pick(crewCandidates, rng)!;
    return finalize({
      id: makeEncId('enc'),
      signature: `nakama:${actor.id}:${islandName}`,
      templateId: 'nakama-puerto',
      type: 'posible_nakama',
      title: `${actor.name} busca un rumbo digno`,
      location: islandName,
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      date: { ...chronicle.currentDate },
      dayStamp: day,
      actorIds: [actor.id],
      actorNames: [actor.name],
      stance: 'curioso',
      isCanon: Boolean(actor.isCanon),
      context: `${actor.name} (${actor.occupation}) lleva tiempo esperando una tripulación con ambición real.`,
      environment: envText,
      presentation: `${actor.name} repasa un mapa gastado y alza la vista justo cuando pasás con el aire de quien ya enfrentó al mar.`,
      personality: `${actor.strengths[0] || 'Decidido y fiel a su sueño'}. Busca: ${actor.wantsConscious}.`,
      dialogue: `«No me interesa cualquier barco que huya a la primera tormenta. Si me convencés de tu rumbo, capaz lo pienso.»`,
      reactions: 'No se suma gratis: exige pruebas de voluntad, afinidad con su meta o un trato justo.',
      possibleConsequences: 'Podés sumarlo a tu tripulación o ganarte un aliado recurrente.',
      options: [
        {
          id: 'opt-recruit',
          label: 'Ofrecerle un lugar real en tu tripulación',
          intent: 'ayudar',
          relationDelta: 22,
          memoryNote: `Aceptó embarcarse contigo desde ${islandName}.`,
          outcomeText: `Tras evaluarte un largo instante, ${actor.name} cierra su equipaje: «Que no nos falte viento.»`,
          recruitsCrew: true,
        },
        {
          id: 'opt-talk',
          label: 'Charlar sobre sus metas antes de decidir',
          intent: 'conversar',
          relationDelta: 10,
          memoryNote: `Conversación sincera sobre sus sueños en ${islandName}.`,
          outcomeText: `${actor.name} sonríe y guarda tu nombre en mente para un próximo encuentro.`,
        },
        {
          id: 'opt-decline',
          label: 'Desearle suerte y seguir viaje',
          intent: 'marcharse',
          relationDelta: 0,
          memoryNote: `Cruce cordial sin compromiso en ${islandName}.`,
          outcomeText: `${actor.name} vuelve a sus mapas sin rencor.`,
        },
      ],
      status: 'activo',
    });
  }

  // 6. RIVAL
  if (chosenType === 'rival' && rivals.length > 0) {
    const actor = pick(rivals, rng)!;
    return finalize({
      id: makeEncId('enc'),
      signature: `rival:${actor.id}:${day}`,
      templateId: 'rival-cara',
      type: 'rival',
      title: `Cruce tenso con ${actor.name}`,
      location: islandName,
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      date: { ...chronicle.currentDate },
      dayStamp: day,
      actorIds: [actor.id],
      actorNames: [actor.name],
      stance: 'hostil',
      isCanon: Boolean(actor.isCanon),
      context: `El destino pone frente a frente a dos nombres que compiten por hacerse respetar en el mar.`,
      environment: envText,
      presentation: `${actor.name}${actor.bounty > 0 ? ` (${formatBountyShort(actor.bounty)})` : ''} apoya una bota en un barril y se burla del revuelo en la isla.`,
      personality: `${actor.wantsConscious || 'Orgulloso, competitivo y ansioso por demostrar quién manda.'}`,
      dialogue: recognizesHero
        ? `«¿Así que vos sos ${heroName}? Lindo cartel tenés, pero veamos si valés la mitad de lo que dice el diario.»`
        : `«Otro novato buscando fama en ${islandName}. Mejor no te cruces en mi camino.»`,
      reactions: 'Respeta el coraje y desprecia las excusas; no siempre exige pelea hoy, pero nunca olvida una afrenta.',
      possibleConsequences: 'Podés iniciar un duelo real ahora mismo, sostener la mirada y retirarte, o intercambiar palabras ácidas.',
      options: [
        {
          id: 'opt-duel',
          label: 'Aceptar el desafío y pelear aquí mismo',
          intent: 'desafiar',
          relationDelta: -10,
          memoryNote: `Duelo directo contra ${actor.name} en ${islandName}.`,
          outcomeText: `${actor.name} suelta una carcajada y prepara su guardia.`,
          triggersCombat: true,
          enemyPower: Math.min(78, Math.max(24, actor.powerRating ?? 35)),
          enemyAi: 'duelista',
        },
        {
          id: 'opt-banter',
          label: 'Responder con ironía sin desenvainar',
          intent: 'conversar',
          relationDelta: 4,
          memoryNote: `Duelo verbal respetuoso con ${actor.name}.`,
          outcomeText: `${actor.name} levanta una ceja divertido: «Me caes menos mal de lo que pensaba.»`,
        },
        {
          id: 'opt-walk',
          label: 'Ignorarlo y seguir adelante',
          intent: 'marcharse',
          relationDelta: -6,
          memoryNote: `Evitaste chocar con ${actor.name} en ${islandName}.`,
          outcomeText: `${actor.name} escupe al suelo: «La próxima no te vas tan fácil.»`,
        },
      ],
      status: 'activo',
    });
  }

  // 7. PIRATA ORIGINAL
  if (chosenType === 'pirata_original' && originalPirates.length > 0) {
    const actor = pick(originalPirates, rng)!;
    return finalize({
      id: makeEncId('enc'),
      signature: `pirata:${actor.id}:${islandName}`,
      templateId: 'pirata-barra',
      type: 'pirata_original',
      title: `El capitán errante ${actor.name}`,
      location: islandName,
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      date: { ...chronicle.currentDate },
      dayStamp: day,
      actorIds: [actor.id],
      actorNames: [actor.name],
      stance: 'negociador',
      isCanon: false,
      context: `Una banda independiente busca información sobre corrientes y peligros del tramo siguiente.`,
      environment: envText,
      presentation: `${actor.name} tiene la ropa salpicada de sal y un mapa anotado a lápiz con rutas tachadas.`,
      personality: actor.wantsConscious,
      dialogue: `«En este mar las cartas náuticas mienten. Te paso un atajo si me contás qué viste por allá atrás.»`,
      reactions: 'Es directo y pragmático: si no le conviene el trato, simplemente recoge su mapa y se va.',
      possibleConsequences: 'Podés intercambiar pistas, negociar Berries o ganarte un conocido en alta mar.',
      options: [
        {
          id: 'opt-trade',
          label: 'Compartir información de viaje',
          intent: 'negociar',
          relationDelta: 10,
          memoryNote: `Intercambio honesto de rutas con ${actor.name}.`,
          outcomeText: `${actor.name} marca un detalle útil en tu bitácora y te desea suerte.`,
          berriesDelta: 15_000,
        },
        {
          id: 'opt-reject',
          label: 'Desconfiar y rechazar el trato',
          intent: 'marcharse',
          relationDelta: -4,
          memoryNote: `Rechazaste su oferta en ${islandName}.`,
          outcomeText: `${actor.name} encoge los hombros: «Tu pérdida.» Y se levanta sin insistir.`,
        },
      ],
      status: 'activo',
    });
  }

  // 8. ENEMIGO
  if (chosenType === 'enemigo') {
    const label = islandDef?.marine !== 'ninguna' ? 'Inspector de la Marina' : 'Capitán de mala fama';
    const power = Math.max(22, Math.min(60, 20 + Math.round(chronicle.protagonist.bounty / 6_000_000)));
    return finalize({
      id: makeEncId('enc'),
      signature: `enemigo:${label}:${islandName}:${day}`,
      templateId: 'enemigo-cerco',
      type: 'enemigo',
      title: `${label} bloquea el paso`,
      location: islandName,
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      date: { ...chronicle.currentDate },
      dayStamp: day,
      actorIds: [],
      actorNames: [label],
      stance: 'hostil',
      isCanon: false,
      context: `Alguien reconoce tu rastro en ${islandName} y no tiene intención de dejarte pasar gratis.`,
      environment: envText,
      presentation: `${label} corta la calle con mano firme en el arma; los vecinos se apresuran a cerrar sus puertas.`,
      personality: 'Calculador, agresivo y seguro de su ventaja en terreno propio.',
      dialogue: recognizesHero
        ? `«Con esa recompensa encima no vas a caminar tranquilo por ${islandName}. Entregate o bancá las consecuencias.»`
        : `«No me gusta tu cara ni el ruido que trajiste. Mostrame los papeles o desaparecé.»`,
      reactions: 'Está listo para pelear si lo provocás, pero también podés pagar mordida o escurrirte.',
      possibleConsequences: 'Combate real, pérdida de Berries por soborno o retirada táctica.',
      options: [
        {
          id: 'opt-fight',
          label: 'Plantar cara y empezar el combate',
          intent: 'desafiar',
          relationDelta: -15,
          memoryNote: `Choque contra ${label} en ${islandName}.`,
          outcomeText: `¡El enfrentamiento estalla al instante!`,
          triggersCombat: true,
          enemyPower: power,
          enemyAi: islandDef?.marine !== 'ninguna' ? 'comandante' : 'emboscador',
        },
        {
          id: 'opt-bribe',
          label: 'Negociar una salida discreta (−20.000 ₿)',
          intent: 'negociar',
          relationDelta: 0,
          memoryNote: `Saliste del apuro negociando en ${islandName}.`,
          outcomeText: `A regañadientes acepta el pago y mira hacia otro lado.`,
          berriesDelta: chronicle.protagonist.berries >= 20_000 ? -20_000 : 0,
        },
        {
          id: 'opt-slip',
          label: 'Perderte entre la gente',
          intent: 'marcharse',
          relationDelta: 0,
          memoryNote: `Evitaste la confrontación en ${islandName}.`,
          outcomeText: `Lográs escurrirte por un callejón antes de que dé la voz de alarma.`,
        },
      ],
      status: 'activo',
    });
  }

  // 9. FIGURA MISTERIOSA
  if (chosenType === 'misterioso') {
    const alias = 'El Cartógrafo Sin Nombre';
    return finalize({
      id: makeEncId('enc'),
      signature: `mist:${islandName}:${Math.floor(day / 3)}`,
      templateId: 'mist-abrigo',
      type: 'misterioso',
      title: alias,
      location: islandName,
      region: chronicle.protagonist.seaRegion || 'Grand Line',
      date: { ...chronicle.currentDate },
      dayStamp: day,
      actorIds: [],
      actorNames: [alias],
      stance: 'evasivo',
      isCanon: false,
      context: `Alguien oculto bajo un impermeable desgastado te observa demasiado tiempo desde la sombra.`,
      environment: envText,
      presentation: `No deja ver la cara, pero sobre la mesa descansa un trozo de pergamino antiguo con un sello borroso.`,
      personality: 'Evasivo, enigmático y desconfiado; responde preguntas con medias verdades.',
      dialogue: `«No me sigas cuando me levante. Solo recuerda: en ${islandName} no todo lo que flota sobre el agua es confiable.»`,
      reactions: 'Puede mentirte deliberadamente, marcharse sin avisar o dejar una pista genuina.',
      possibleConsequences: 'Sembrar un misterio futuro o ganar un pequeño hallazgo.',
      options: [
        {
          id: 'opt-listen',
          label: 'Aceptar el aviso sin presionarlo',
          intent: 'conversar',
          relationDelta: 0,
          memoryNote: `Aviso críptico en ${islandName}.`,
          outcomeText: `El desconocido asiente una sola vez, deja unas monedas olvidadas y se esfuma.`,
          berriesDelta: 10_000,
        },
        {
          id: 'opt-press',
          label: 'Exigir que se descubra el rostro',
          intent: 'desafiar',
          relationDelta: 0,
          memoryNote: `Lo presionaste y huyó en ${islandName}.`,
          outcomeText: `Sonríe bajo la capucha, se levanta de golpe y desaparece por la puerta trasera.`,
        },
      ],
      status: 'activo',
    });
  }

  // 10. COMERCIANTE / HABITANTE
  const merchantName = 'Mercader Taro';
  return finalize({
    id: makeEncId('enc'),
    signature: `merc:${islandName}:${day}`,
    templateId: 'merc-puesto',
    type: 'comerciante_habitante',
    title: `${merchantName} ofrece noticias y víveres`,
    location: islandName,
    region: chronicle.protagonist.seaRegion || 'Grand Line',
    date: { ...chronicle.currentDate },
    dayStamp: day,
    actorIds: [],
    actorNames: [merchantName],
    stance: 'amistoso',
    isCanon: false,
    context: `Un comerciante local charla con todos los barcos que atracan en ${islandName}.`,
    environment: envText,
    presentation: `${merchantName} apila cajas con sellos de distintas islas y limpia sus gafas antes de atenderte.`,
    personality: 'Conversador, pícaro y siempre atento al precio de las noticias.',
    dialogue: `«¿Buscás víveres o rumores frescos? Hoy la isla está más revuelta de lo normal, así que te hago buen precio.»`,
    reactions: 'Amigable mientras haya negocio; se enfría si sospecha que traés a la Marina encima.',
    possibleConsequences: 'Información útil, un pequeño ingreso extra o una despedida tranquila.',
    options: [
      {
        id: 'opt-buy-news',
        label: 'Charlar y escuchar los últimos chismes del puerto',
        intent: 'conversar',
        relationDelta: 0,
        memoryNote: `Escuchaste noticias portuarias de ${merchantName}.`,
        outcomeText: `Te cuenta quién pagó mejor en los muelles y te recomienda dónde evitar patrullas.`,
      },
      {
        id: 'opt-sell',
        label: 'Vender un excedente del barco (+12.000 ₿)',
        intent: 'negociar',
        relationDelta: 0,
        memoryNote: `Comercio rápido con ${merchantName}.`,
        outcomeText: `Trato cerrado con apretón de manos: «¡Que los mares te sean benignos!»`,
        berriesDelta: 12_000,
      },
    ],
    status: 'activo',
  });
}

/**
 * Resuelve la decisión del jugador ante un encuentro:
 * - Actualiza relaciones y memorias reales (protagonista y NPC).
 * - Puede otorgar Berries o reclutar un posible nakama.
 * - Si el jugador desafía / la opción dispara combate, devuelve un PendingCombat listo para activar la Arena automáticamente!
 */
export function resolveEncounterOption(
  chronicle: Chronicle,
  encounterId: string,
  optionId: string,
): { chronicle: Chronicle; triggeredCombat?: PendingCombat; message: string } {
  const dir = chronicle.worldDirector;
  const enc = dir?.activeEncounter;
  if (!dir || !enc || enc.id !== encounterId) {
    return { chronicle, message: 'Este encuentro ya no está activo.' };
  }
  const opt = enc.options.find((o) => o.id === optionId);
  if (!opt) {
    return { chronicle, message: 'Opción no válida.' };
  }

  const dateLabel = `Año ${chronicle.currentDate.year} · Mes ${chronicle.currentDate.month}`;
  const hero = chronicle.characters.find((c) => c.isProtagonist);
  let nextChars = chronicle.characters.map((ch) => {
    if (ch.isProtagonist && enc.actorIds.length > 0 && opt.relationDelta !== 0) {
      const targetId = enc.actorIds[0];
      const target = chronicle.characters.find((x) => x.id === targetId);
      if (target) {
        const existingRel = ch.relationships.find((r) => r.targetId === targetId);
        const nextScore = Math.max(-100, Math.min(100, (existingRel?.score ?? 0) + opt.relationDelta));
        const nextRels = existingRel
          ? ch.relationships.map((r) =>
              r.targetId === targetId ? { ...r, score: nextScore, history: [...r.history, { dateLabel, delta: opt.relationDelta, note: opt.memoryNote }].slice(-12) } : r,
            )
          : [
              ...ch.relationships,
              {
                targetId,
                targetName: target.name,
                label: nextScore >= 20 ? 'Aliado' : nextScore <= -20 ? 'Rival' : 'Conocido',
                score: nextScore,
                sharedHistory: opt.memoryNote,
                history: [{ dateLabel, delta: opt.relationDelta, note: opt.memoryNote }],
              },
            ];
        return {
          ...ch,
          relationships: nextRels,
          memories: [...(ch.memories ?? []), { id: `mem-${enc.id}-pc`, dateLabel, kind: 'conversacion' as const, note: `${target.name}: ${opt.memoryNote}` }].slice(-25),
        };
      }
    }
    if (enc.actorIds.includes(ch.id)) {
      return {
        ...ch,
        isCrewMember: opt.recruitsCrew ? true : ch.isCrewMember,
        crewRole: opt.recruitsCrew && !ch.crewRole ? 'Aventurero' : ch.crewRole,
        memories: [
          ...(ch.memories ?? []),
          { id: `mem-${enc.id}-${ch.id}`, dateLabel, kind: opt.triggersCombat ? ('derrota' as const) : ('conversacion' as const), note: opt.memoryNote },
        ].slice(-25),
      };
    }
    return ch;
  });

  const nextBerries = Math.max(0, chronicle.protagonist.berries + (opt.berriesDelta ?? 0));
  const resolvedEnc: ActiveEncounter = {
    ...enc,
    status: opt.intent === 'marcharse' ? 'ignorado' : 'resuelto',
    outcomeSummary: opt.outcomeText,
  };

  let triggeredCombat: PendingCombat | undefined;
  if (opt.triggersCombat) {
    const primaryActor = chronicle.characters.find((c) => c.id === enc.actorIds[0]);
    const foeName = primaryActor?.name ?? enc.actorNames[0] ?? 'Rival';
    const power = opt.enemyPower ?? primaryActor?.powerRating ?? 32;
    triggeredCombat = {
      enemy: {
        name: foeName,
        power,
        count: 1,
        haki: power >= 50,
        ai: opt.enemyAi ?? 'duelista',
      },
      terrain: inferEncounterTerrain(enc.location),
      war: false,
      combatKey: `enc-combat:${enc.id}`,
      sourceEventId: enc.relatedEventId,
      situation: 'combate_real',
      ambush: false,
      objective: 'derrotar',
      intro: `${foeName} da un paso al frente tras el intercambio en ${enc.location}. ¡Comienza el combate!`,
    };
  }

  // Keep memory on protagonist if unnamed encounter
  if (hero && enc.actorIds.length === 0) {
    nextChars = nextChars.map((ch) =>
      ch.isProtagonist
        ? {
            ...ch,
            memories: [...(ch.memories ?? []), { id: `mem-${enc.id}-pc`, dateLabel, kind: 'conversacion' as const, note: `${enc.title}: ${opt.outcomeText}` }].slice(-25),
          }
        : ch,
    );
  }

  const nextChronicle: Chronicle = {
    ...chronicle,
    protagonist: {
      ...chronicle.protagonist,
      berries: nextBerries,
    },
    characters: nextChars,
    pendingCombat: triggeredCombat ?? chronicle.pendingCombat,
    worldDirector: {
      ...dir,
      activeEncounter: undefined,
      resolvedEncounters: [...(dir.resolvedEncounters ?? []), resolvedEnc].slice(-25),
      recentEncounterSignatures: [
        ...(dir.recentEncounterSignatures ?? []),
        { signature: enc.signature, type: enc.type, templateId: enc.templateId, day: dir.worldDay },
      ].slice(-30),
      lastTickNote: opt.outcomeText,
    },
  };

  return { chronicle: nextChronicle, triggeredCombat, message: opt.outcomeText };
}

/** Inyecta encuentros activos/recientes en el prompt de Gemini para continuidad natural. */
export function buildEncounterPromptContext(chronicle: Chronicle): string {
  const enc = chronicle.worldDirector?.activeEncounter;
  const recent = (chronicle.worldDirector?.resolvedEncounters ?? []).slice(-2);
  const lines: string[] = [];
  if (enc) {
    lines.push(
      `ENCUENTRO ACTIVO [${ENCOUNTER_TYPE_LABELS[enc.type]} · ${ENCOUNTER_STANCE_LABELS[enc.stance]}]: ${enc.title} en ${enc.location}. Contexto: ${enc.context} Diálogo: ${enc.dialogue}`,
    );
  }
  if (recent.length > 0) {
    lines.push('Encuentros recientes recordados:');
    for (const r of recent) {
      lines.push(`- ${r.title}: ${r.outcomeSummary ?? r.context}`);
    }
  }
  return lines.join('\n');
}
