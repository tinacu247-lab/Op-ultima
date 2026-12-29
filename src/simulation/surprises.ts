import type {
  Chronicle,
  SurpriseEvent,
  SurprisePolarity,
  SurpriseType,
} from './types';
import { findIsland } from './islands';
import { recordAndProcessWorldEvent } from './livingWorld';
import { isGoodMomentForSurprise } from './narrativePacing';

export const SURPRISE_TYPE_LABELS: Record<SurpriseType, string> = {
  aparicion_inesperada: 'Aparición inesperada',
  llegada_barco: 'Llegada de barco',
  personaje_reconocible: 'Rostro reconocible',
  encuentro_rival: 'Cruce con rival',
  descubrimiento: 'Descubrimiento fortuito',
  rumor_importante: 'Rumor importante',
  conflicto_inesperado: 'Conflicto inesperado',
  ataque_persecucion: 'Persecución',
  oportunidad_reclutamiento: 'Oportunidad de reclutamiento',
  cambio_local: 'Cambio local',
  noticia_sorprendente: 'Noticia sorprendente',
  reencuentro: 'Reencuentro',
  problema_pasado: 'Eco de una decisión pasada',
};

const MAX_SURPRISES = 18;
const MAX_SURPRISE_SIGNATURES = 35;
const SIGNATURE_COOLDOWN_DAYS = 14;
const TYPE_COOLDOWN_DAYS = 6;

function makeSurpriseId(): string {
  return `srp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function pick<T>(arr: T[], rng: () => number): T | undefined {
  if (!arr.length) return undefined;
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function isSurpriseOnCooldown(chronicle: Chronicle, signature: string, type: SurpriseType): boolean {
  const day = chronicle.worldDirector?.worldDay ?? 1;
  const recent = chronicle.worldDirector?.recentSurpriseSignatures ?? [];
  return recent.some((r) => {
    const delta = Math.abs(day - r.day);
    return (r.signature === signature && delta < SIGNATURE_COOLDOWN_DAYS) || (r.type === type && delta < TYPE_COOLDOWN_DAYS);
  });
}

export interface SurpriseResult {
  chronicle: Chronicle;
  surprise?: SurpriseEvent;
}

/**
 * Genera una sorpresa dinámica coherente con el contexto actual del mundo:
 * - Considera isla, fecha, personajes cercanos, decisiones previas, relaciones, facciones y riesgos.
 * - Mezcla sorpresas positivas, neutrales y negativas (no convierte todo en combate).
 * - Respeta cooldowns y ritmo narrativo (no interrumpe escenas críticas).
 * - Jamás expone probabilidades al jugador.
 */
export function maybeTriggerDynamicSurprise(
  chronicle: Chronicle,
  options?: {
    random?: () => number;
    force?: boolean;
    preferredType?: SurpriseType;
    preferredPolarity?: SurprisePolarity;
  },
): SurpriseResult {
  const rng = options?.random ?? Math.random;
  if (!options?.force && !isGoodMomentForSurprise(chronicle)) {
    return { chronicle };
  }

  const dir = chronicle.worldDirector;
  const day = dir?.worldDay ?? 1;
  const islandDef = findIsland(chronicle.protagonist.location);
  const islandName = islandDef?.name ?? chronicle.protagonist.location;
  const islandLower = islandName.toLowerCase();
  const heat = dir?.islandHeat ?? 15;
  const date = { ...chronicle.currentDate };

  const hero = chronicle.characters.find((c) => c.isProtagonist);
  const livingOthers = chronicle.characters.filter((c) => !c.isProtagonist && c.status === 'Vivo');
  // Avoid spawning Yonko arbitrarily — keep surprises grounded!
  const groundedHere = livingOthers.filter((c) => !c.isCrewMember && !c.isYonko && c.location.toLowerCase().includes(islandLower));
  const recognizable = livingOthers.filter((c) => !c.isCrewMember && !c.isYonko && (c.isCanon || c.bounty > 0));
  const rivals = livingOthers.filter((c) => !c.isCrewMember && (c.role === 'Rival' || Boolean(c.rivalProfile)) && c.rivalProfile?.trajectory !== 'desaparecido');
  const knownBefore = livingOthers.filter(
    (c) => !c.isCrewMember && !c.isYonko && ((c.memories ?? []).length > 0 || hero?.relationships.some((r) => r.targetId === c.id)),
  );
  const pendingDelayed = (chronicle.delayedConsequences ?? []).filter((d) => d.status !== 'resuelta');
  const hiddenSpot = islandDef?.places.find((p, i) => i >= 2 && !(chronicle.discovered ?? []).includes(`${islandDef.name}:${p}`));

  const candidates: Array<Omit<SurpriseEvent, 'id' | 'date' | 'dayStamp'>> = [];

  // 1. Positiva: Descubrimiento fortuito
  if (hiddenSpot) {
    candidates.push({
      signature: `descubrimiento:${islandName}:${hiddenSpot}`,
      type: 'descubrimiento',
      polarity: 'positiva',
      title: `Pasaje olvidado hacia ${hiddenSpot}`,
      summary: `La bajamar en ${islandName} dejó al descubierto una entrada oculta que lleva directo a ${hiddenSpot}.`,
      contextNote: `Coherente con la geografía secreta de ${islandName}.`,
      location: islandName,
      actorIds: [],
      actorNames: [],
      consequenceSummary: `Descubriste el lugar «${hiddenSpot}» en ${islandName}.`,
      discoveryNote: `${islandName}:${hiddenSpot}`,
      berriesDelta: 15_000,
    });
  }

  // 2. Positiva: Oportunidad de reclutamiento
  const recruit = pick(groundedHere.filter((c) => c.role !== 'Antagonista' && c.role !== 'Marina / Gobierno'), rng);
  if (recruit) {
    candidates.push({
      signature: `reclutamiento:${recruit.id}:${islandName}`,
      type: 'oportunidad_reclutamiento',
      polarity: 'positiva',
      title: `${recruit.name} busca un nuevo barco`,
      summary: `Tras una mala experiencia con su antiguo patrón en ${islandName}, ${recruit.name} (${recruit.occupation}) pregunta si tenés sitio a bordo.`,
      contextNote: `Personaje presente en ${islandName}.`,
      location: islandName,
      actorIds: [recruit.id],
      actorNames: [recruit.name],
      consequenceSummary: `Nueva puerta abierta para conocer o reclutar a ${recruit.name}.`,
    });
  }

  // 3. Neutral: Llegada de barco
  const shipCaptain = pick(recognizable, rng);
  candidates.push({
    signature: `llegada_barco:${islandName}:${shipCaptain?.id ?? 'mercante'}`,
    type: 'llegada_barco',
    polarity: 'neutral',
    title: shipCaptain
      ? `Velas inesperadas: arriba el barco de ${shipCaptain.name}`
      : `Un bergantín extranjero echa el ancla en ${islandName}`,
    summary: shipCaptain
      ? `Una embarcación con la enseña de ${shipCaptain.name} entró a ${islandName} buscando refugio del temporal antes de retomar su ruta.`
      : `Marineros de un mar lejano llegaron a ${islandName} cargando cartas y rumores frescos del Grand Line.`,
    contextNote: `Actividad portuaria coherente con Año ${date.year}, Mes ${date.month}.`,
    location: islandName,
    actorIds: shipCaptain ? [shipCaptain.id] : [],
    actorNames: shipCaptain ? [shipCaptain.name] : [],
    consequenceSummary: 'Cambia el ambiente del puerto y abre nuevas conversaciones posibles.',
  });

  // 4. Neutral: Aparición inesperada / personaje reconocible
  const face = pick(recognizable, rng);
  if (face) {
    candidates.push({
      signature: `personaje_reconocible:${face.id}:${islandName}`,
      type: 'personaje_reconocible',
      polarity: 'neutral',
      title: `Un rostro conocido entre la multitud: ${face.name}`,
      summary: `En medio del mercado de ${islandName}, creés reconocer el perfil de ${face.name}${face.alias ? ` («${face.alias}»)` : ''} pagando en efectivo y mirando hacia el puerto.`,
      contextNote: `Figura conocida de los mares actuando por agenda propia.`,
      location: islandName,
      actorIds: [face.id],
      actorNames: [face.name],
      consequenceSummary: `${face.name} dejó constancia de su paso por ${islandName}.`,
    });
    candidates.push({
      signature: `aparicion_inesperada:${face.id}`,
      type: 'aparicion_inesperada',
      polarity: 'neutral',
      title: `Silueta imprevista en ${islandName}: ${face.name}`,
      summary: `${face.name} aparece brevemente en los callejones de ${islandName} sin anunciarse; no busca pelea, pero su presencia agita los murmullos.`,
      contextNote: `Aparición vinculada a su recorrido fuera de escena.`,
      location: islandName,
      actorIds: [face.id],
      actorNames: [face.name],
      consequenceSummary: `Los rumores sobre ${face.name} se multiplican en el puerto.`,
    });
  }

  // 5. Neutral/Positiva/Negativa: Encuentro con rival (refleja su evolución!)
  const rival = pick(rivals, rng);
  if (rival) {
    const evolvedNote = rival.rivalProfile?.evolutionHistory.at(-1)?.summary;
    const isFriendly = rival.rivalProfile?.rivalryKind === 'amistosa';
    candidates.push({
      signature: `encuentro_rival:${rival.id}:${Math.floor(day / 4)}`,
      type: 'encuentro_rival',
      polarity: isFriendly ? 'positiva' : 'neutral',
      title: `Cruce sorpresivo con tu rival ${rival.name}`,
      summary: evolvedNote
        ? `${rival.name} te cruza en ${islandName}. Desde la última vez cambió mucho: ${evolvedNote}`
        : `${rival.name} también atracó en ${islandName} siguiendo sus propios planes.`,
      contextNote: `Rival persistente cuya historia avanzó en paralelo.`,
      location: islandName,
      actorIds: [rival.id],
      actorNames: [rival.name],
      consequenceSummary: `Reencuentro registrado en la memoria de ${rival.name}.`,
    });
  }

  // 6. Positiva/Neutral: Rumor importante
  candidates.push({
    signature: `rumor_importante:${islandName}:${date.month}`,
    type: 'rumor_importante',
    polarity: 'positiva',
    title: `Rumor verificado en las tabernas de ${islandName}`,
    summary: `Un navegante veterano comenta en voz baja una ruta más segura y los movimientos recientes de las flotas en la región.`,
    contextNote: `Ligado a la situación actual del mar y al mes ${date.month}.`,
    location: islandName,
    actorIds: [],
    actorNames: [],
    consequenceSummary: 'Ganás ventaja informativa y una pequeña recompensa por la pista.',
    berriesDelta: 12_000,
    heatDelta: -3,
  });

  // 7. Neutral: Reencuentro
  const oldAcquaintance = pick(knownBefore, rng);
  if (oldAcquaintance) {
    const lastMem = (oldAcquaintance.memories ?? []).at(-1)?.note;
    candidates.push({
      signature: `reencuentro:${oldAcquaintance.id}:${Math.floor(day / 5)}`,
      type: 'reencuentro',
      polarity: 'neutral',
      title: `Reencuentro con ${oldAcquaintance.name}`,
      summary: `Al doblar una esquina en ${islandName}, volvés a cruzarte con ${oldAcquaintance.name}.${lastMem ? ` Todavía recuerda: «${lastMem}».` : ''}`,
      contextNote: `Atado a un vínculo o memoria anterior.`,
      location: islandName,
      actorIds: [oldAcquaintance.id],
      actorNames: [oldAcquaintance.name],
      consequenceSummary: `El vínculo con ${oldAcquaintance.name} vuelve a ponerse en marcha.`,
    });
  }

  // 8. Negativa: Problema relacionado con decisiones anteriores
  if (pendingDelayed.length > 0) {
    const delayed = pendingDelayed[0];
    candidates.push({
      signature: `problema_pasado:${delayed.id}`,
      type: 'problema_pasado',
      polarity: 'negativa',
      title: `Regresa un eco del pasado: ${delayed.title}`,
      summary: `Algo que dejaste pendiente («${delayed.seedEvent}») por fin alcanzó tu ruta en ${islandName}.`,
      contextNote: `Consecuencia diferida de una decisión real anterior.`,
      location: islandName,
      actorIds: [],
      actorNames: [],
      consequenceSummary: `La tensión en ${islandName} sube por asuntos sin resolver.`,
      heatDelta: 8,
    });
  }

  // 9. Negativa: Cambio en acontecimientos locales
  candidates.push({
    signature: `cambio_local:${islandName}:${date.month}`,
    type: 'cambio_local',
    polarity: 'negativa',
    title: `Giro inesperado en ${islandName}`,
    summary: `Las autoridades portuarias cerraron un muelle y duplicaron las revisiones tras un altercado nocturno ajeno a tu banda.`,
    contextNote: `Alteración local independiente del protagonista.`,
    location: islandName,
    actorIds: [],
    actorNames: [],
    consequenceSummary: 'El calor y los controles en la isla aumentan temporalmente.',
    heatDelta: 6,
  });

  // 10. Negativa: Conflicto inesperado (sin forzar combate obligatorio)
  candidates.push({
    signature: `conflicto_inesperado:${islandName}:${Math.floor(day / 4)}`,
    type: 'conflicto_inesperado',
    polarity: 'negativa',
    title: `Altercado repentino en el mercado de ${islandName}`,
    summary: `Dos facciones locales se acusan de robar un cargamento frente a vos; podés apartarte, mediar o meterte en medio del lío.`,
    contextNote: `Conflicto autónomo en la isla actual.`,
    location: islandName,
    actorIds: [],
    actorNames: [],
    consequenceSummary: 'La situación del puerto se tensa.',
    heatDelta: 5,
  });

  // 11. Negativa: Ataque o persecución (solo si el calor/riesgo lo justifica!)
  if (heat >= 35 || chronicle.protagonist.bounty >= 10_000_000) {
    candidates.push({
      signature: `ataque_persecucion:${islandName}:${Math.floor(day / 5)}`,
      type: 'ataque_persecucion',
      polarity: 'negativa',
      title: `Patrulla inesperada sigue tu rastro en ${islandName}`,
      summary: `Un vigía reconoció tu descripción cerca de los muelles y dio la voz de alarma. Toca moverse rápido o plantar cara.`,
      contextNote: `Provocado por tu nivel de calor (${heat}/100) o tu recompensa.`,
      location: islandName,
      actorIds: [],
      actorNames: ['Patrulla portuaria'],
      consequenceSummary: 'La vigilancia en la isla se dispara.',
      heatDelta: 10,
      triggersCombat: false, // Player still chooses how to react; no forced instant spam combat!
    });
  }

  // 12. Neutral/Positiva: Noticia sorprendente en el periódico
  candidates.push({
    signature: `noticia_sorprendente:${date.year}-${date.month}:${Math.floor(day / 6)}`,
    type: 'noticia_sorprendente',
    polarity: 'neutral',
    title: `Gaviota mensajera trae una noticia inesperada a ${islandName}`,
    summary: `Un despacho de última hora revela un movimiento insólito en el Grand Line que nadie en el puerto esperaba escuchar hoy.`,
    contextNote: `Evento conectado con el Diario Económico Mundial.`,
    location: islandName,
    actorIds: face ? [face.id] : [],
    actorNames: face ? [face.name] : [],
    consequenceSummary: 'Una noticia nueva quedó registrada en el periódico mundial.',
  });

  let eligible = candidates.filter((c) => options?.force || !isSurpriseOnCooldown(chronicle, c.signature, c.type));
  if (options?.preferredType) {
    const exact = eligible.filter((c) => c.type === options.preferredType);
    if (exact.length > 0) eligible = exact;
  }
  if (options?.preferredPolarity) {
    const pol = eligible.filter((c) => c.polarity === options.preferredPolarity);
    if (pol.length > 0) eligible = pol;
  }
  if (eligible.length === 0) return { chronicle };

  const chosen = pick(eligible, rng)!;
  const surprise: SurpriseEvent = {
    ...chosen,
    id: makeSurpriseId(),
    date,
    dayStamp: day,
  };

  let next: Chronicle = { ...chronicle };

  // Apply real consequences
  if (surprise.discoveryNote && !(next.discovered ?? []).includes(surprise.discoveryNote)) {
    next = { ...next, discovered: [...(next.discovered ?? []), surprise.discoveryNote] };
  }
  if (surprise.berriesDelta) {
    next = {
      ...next,
      protagonist: {
        ...next.protagonist,
        berries: Math.max(0, next.protagonist.berries + surprise.berriesDelta),
      },
    };
  }
  if (surprise.type === 'noticia_sorprendente') {
    const pub = recordAndProcessWorldEvent(next, {
      date,
      region: next.protagonist.seaRegion || 'Grand Line',
      location: islandName,
      category: 'original',
      importance: 'regional',
      title: surprise.title,
      summary: surprise.summary,
      actorIds: surprise.actorIds,
      actorNames: surprise.actorNames,
      involvesProtagonist: false,
      isPublicWorthy: true,
      sourceType: 'simulacion_mundo',
      reliabilityOverride: 'confirmado',
    });
    next = pub.chronicle;
    surprise.worldEventId = pub.event.id;
  }

  // Record memory on involved actors
  if (surprise.actorIds.length > 0) {
    const dateLabel = `Año ${date.year} · Mes ${date.month}`;
    next = {
      ...next,
      characters: next.characters.map((ch) => {
        if (!surprise.actorIds.includes(ch.id)) return ch;
        const nextRivalProf =
          ch.rivalProfile && surprise.type === 'encuentro_rival'
            ? { ...ch.rivalProfile, lastSeenByPlayerDay: day }
            : ch.rivalProfile;
        return {
          ...ch,
          rivalProfile: nextRivalProf,
          memories: [
            ...(ch.memories ?? []),
            { id: `mem-${surprise.id}-${ch.id}`, dateLabel, kind: 'conversacion' as const, note: surprise.title },
          ].slice(-25),
        };
      }),
    };
  }

  const nextDir = next.worldDirector!;
  const nextHeat = Math.max(5, Math.min(100, (nextDir.islandHeat ?? 15) + (surprise.heatDelta ?? 0)));

  return {
    chronicle: {
      ...next,
      worldDirector: {
        ...nextDir,
        islandHeat: nextHeat,
        lastSurpriseDay: day,
        surpriseEvents: [...(nextDir.surpriseEvents ?? []), surprise].slice(-MAX_SURPRISES),
        recentSurpriseSignatures: [
          ...(nextDir.recentSurpriseSignatures ?? []),
          { signature: surprise.signature, type: surprise.type, day },
        ].slice(-MAX_SURPRISE_SIGNATURES),
        lastTickNote: surprise.title,
      },
    },
    surprise,
  };
}

export function dismissSurpriseEvent(chronicle: Chronicle, surpriseId: string): Chronicle {
  const dir = chronicle.worldDirector;
  if (!dir?.surpriseEvents?.length) return chronicle;
  return {
    ...chronicle,
    worldDirector: {
      ...dir,
      surpriseEvents: dir.surpriseEvents.map((s) => (s.id === surpriseId ? { ...s, dismissed: true } : s)),
    },
  };
}

export function buildSurprisesPromptContext(chronicle: Chronicle): string {
  const active = (chronicle.worldDirector?.surpriseEvents ?? []).filter((s) => !s.dismissed).slice(-2);
  if (active.length === 0) return '';
  return [
    'SORPRESAS RECIENTES (tejelas con naturalidad en la escena sin revelar probabilidades):',
    ...active.map((s) => `- [${SURPRISE_TYPE_LABELS[s.type]} · ${s.location}] ${s.title}: ${s.summary}`),
  ].join('\n');
}
