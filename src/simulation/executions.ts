import type {
  Chronicle,
  DirectorState,
  ExecutionNotice,
} from './types';
import { recordAndProcessWorldEvent } from './livingWorld';
import { applyBountyUpdate, derivePosterStatus, ensureBountyRecords, formatBountyShort } from './bountySystem';

const EXECUTION_SITES = ['Marineford', 'Loguetown', 'Enies Lobby', 'Impel Down'];

function makeExecId(): string {
  return `exec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Permite que la Marina capture ocasionalmente a un pirata o rival poderoso
 * y programe una ejecución pública con cuenta atrás en la que el jugador puede intervenir.
 */
export function maybeScheduleMarineExecution(
  chronicle: Chronicle,
  options?: { random?: () => number; forcePrisonerId?: string; force?: boolean },
): { chronicle: Chronicle; execution?: ExecutionNotice } {
  const rng = options?.random ?? Math.random;
  const activeCount = (chronicle.worldDirector?.executions ?? []).filter((e) => e.status === 'programada').length;
  if (!options?.force && (activeCount >= 1 || rng() > 0.14)) {
    return { chronicle };
  }

  const marines = chronicle.characters.filter(
    (c) => c.status === 'Vivo' && c.role === 'Marina / Gobierno' && !c.isProtagonist,
  );
  const captor = marines.length > 0 ? marines[Math.floor(rng() * marines.length) % marines.length] : undefined;

  const candidates = options?.forcePrisonerId
    ? chronicle.characters.filter((c) => c.id === options.forcePrisonerId && c.status === 'Vivo')
    : chronicle.characters.filter(
        (c) =>
          !c.isProtagonist &&
          !c.isCrewMember &&
          !c.isYonko &&
          c.status === 'Vivo' &&
          c.role !== 'Marina / Gobierno' &&
          (c.bounty >= 20_000_000 || (c.powerRating ?? 0) >= 35),
      );

  if (candidates.length === 0) return { chronicle };

  const prisoner = candidates[Math.floor(rng() * candidates.length) % candidates.length];
  const site = EXECUTION_SITES[Math.floor(rng() * EXECUTION_SITES.length) % EXECUTION_SITES.length];
  const daysLeft = 10 + Math.floor(rng() * 14); // 10..23 días para poder intervenir!
  const captorName = captor?.name ?? 'una flota de Vicealmirantes';
  const bounty = chronicle.bountyRecords?.[prisoner.id]?.currentBounty ?? prisoner.bounty;

  const exec: ExecutionNotice = {
    id: makeExecId(),
    prisonerId: prisoner.id,
    prisonerName: prisoner.name,
    prisonerBounty: bounty,
    capturedBy: captorName,
    location: site,
    daysLeft,
    status: 'programada',
    reason: `Capturado tras una emboscada naval liderada por ${captorName}. La Marina anuncia su ejecución pública como escarmiento.`,
    date: { ...chronicle.currentDate },
  };

  let next = chronicle;
  const pub = recordAndProcessWorldEvent(next, {
    date: { ...next.currentDate },
    region: 'Red Line / Sede Central',
    location: site,
    category: 'marina',
    importance: 'mundial',
    title: `¡CAPTURA Y EJECUCIÓN! ${prisoner.name} caerá en ${site}`,
    summary: `La Marina, al mando de ${captorName}, capturó a ${prisoner.name}${bounty > 0 ? ` (${formatBountyShort(bounty)})` : ''} y fijó su ejecución pública en ${site} en ${daysLeft} días. Aliados y rivales de todo el mar observan si alguien se atreverá a intervenir.`,
    actorIds: captor ? [captor.id, prisoner.id] : [prisoner.id],
    actorNames: captor ? [captor.name, prisoner.name] : [prisoner.name],
    involvesProtagonist: false,
    isPublicWorthy: true,
    sourceType: 'simulacion_mundo',
    reliabilityOverride: 'confirmado',
    outcome: {
      loserId: prisoner.id,
      loserStatus: 'Capturado',
      memoryNote: `Capturado por ${captorName} y condenado a ejecución pública en ${site}.`,
      reputationChanges: [{ organizationName: 'Marina', delta: 8, note: `Golpe de autoridad capturando a ${prisoner.name}.` }],
    },
  });
  next = pub.chronicle;
  exec.worldEventId = pub.event.id;

  const dir: DirectorState = next.worldDirector ?? {
    worldDay: 1,
    islandHeat: 15,
    turnsOnCurrentIsland: 0,
    lastIsland: next.protagonist.location,
    notorietyStreak: 0,
    activeEvents: [],
    resolvedEvents: [],
    recentSignatures: [],
    executions: [],
  };
  return {
    chronicle: {
      ...next,
      worldDirector: {
        ...dir,
        executions: [...(dir.executions ?? []), exec].slice(-12),
        extraEditionAlert: {
          id: `extra-${exec.id}`,
          eventId: pub.event.id,
          headline: `¡EJECUCIÓN PROGRAMADA! ${prisoner.name} en ${site}`,
          subtitle: `Capturado por ${captorName}. Quedan ${daysLeft} días para una posible intervención.`,
          createdAtDay: dir.worldDay,
          dismissed: false,
          bountyCharId: prisoner.id,
        },
        lastTickNote: `Ejecución programada: ${prisoner.name} en ${site} (${daysLeft} días).`,
      },
    },
    execution: exec,
  };
}

/** Descuenta días de ejecuciones activas; si llegan a 0, el prisionero es ejecutado o protagoniza una fuga! */
export function tickExecutions(
  chronicle: Chronicle,
  daysElapsed: number,
  rng: () => number = Math.random,
): Chronicle {
  const dir = chronicle.worldDirector;
  const list = dir?.executions ?? [];
  if (list.length === 0) return chronicle;

  let next = chronicle;
  const updatedList: ExecutionNotice[] = [];

  for (const exec of list) {
    if (exec.status !== 'programada') {
      updatedList.push(exec);
      continue;
    }
    const left = exec.daysLeft - Math.max(1, Math.round(daysElapsed));
    if (left > 0) {
      updatedList.push({ ...exec, daysLeft: left });
      continue;
    }
    // Time is up: either rescued by allies (fuga ~22%) or executed!
    const escaped = rng() < 0.22;
    const prisoner = next.characters.find((c) => c.id === exec.prisonerId);
    if (escaped && prisoner) {
      const note = `¡Fuga histórica! Los aliados de ${exec.prisonerName} asaltaron ${exec.location} y lo liberaron antes del golpe final.`;
      next = {
        ...next,
        characters: next.characters.map((c) =>
          c.id === exec.prisonerId ? { ...c, status: 'Vivo', location: 'Nuevo Mundo' } : c,
        ),
      };
      next = recordAndProcessWorldEvent(next, {
        date: { ...next.currentDate },
        region: 'Grand Line',
        location: exec.location,
        category: 'piratas',
        importance: 'historico',
        title: `¡${exec.prisonerName} escapa de la ejecución en ${exec.location}!`,
        summary: note,
        actorIds: [exec.prisonerId],
        actorNames: [exec.prisonerName],
        involvesProtagonist: false,
        isPublicWorthy: true,
        sourceType: 'simulacion_mundo',
        reliabilityOverride: 'confirmado',
      }).chronicle;
      updatedList.push({ ...exec, daysLeft: 0, status: 'fuga', outcomeNote: note });
    } else {
      const note = `${exec.prisonerName} fue ejecutado públicamente en ${exec.location}. Sus últimas palabras encendieron una nueva oleada de piratas.`;
      next = recordAndProcessWorldEvent(next, {
        date: { ...next.currentDate },
        region: 'Red Line / Sede Central',
        location: exec.location,
        category: 'marina',
        importance: 'historico',
        title: `Ejecución consumada: ${exec.prisonerName} cae en ${exec.location}`,
        summary: note,
        actorIds: [exec.prisonerId],
        actorNames: [exec.prisonerName],
        involvesProtagonist: false,
        isPublicWorthy: true,
        sourceType: 'simulacion_mundo',
        reliabilityOverride: 'confirmado',
        outcome: {
          loserId: exec.prisonerId,
          loserStatus: 'Fallecido',
          memoryNote: `Ejecutado públicamente en ${exec.location}.`,
        },
      }).chronicle;
      updatedList.push({ ...exec, daysLeft: 0, status: 'ejecutado', outcomeNote: note });
    }
  }

  return {
    ...next,
    worldDirector: {
      ...next.worldDirector!,
      executions: updatedList.slice(-12),
    },
  };
}

/**
 * Intervención real del jugador ante una ejecución programada:
 * - 'rescatar': libera al prisionero, gana gran vínculo + recompensa + portada mundial!
 * - 'sabotear': intenta una infiltración silenciosa (más discreta).
 * - 'ignorar': deja correr el calendario hasta su desenlace.
 */
export function resolveExecutionIntervention(
  chronicle: Chronicle,
  executionId: string,
  action: 'rescatar' | 'sabotear' | 'ignorar',
): { chronicle: Chronicle; message: string; ok: boolean } {
  const dir = chronicle.worldDirector;
  const target = (dir?.executions ?? []).find((e) => e.id === executionId && e.status === 'programada');
  if (!dir || !target) {
    return { chronicle, ok: false, message: 'Esta ejecución ya no está activa.' };
  }

  if (action === 'ignorar') {
    const resolved = tickExecutions(chronicle, target.daysLeft, () => 0.99);
    const updated = resolved.worldDirector?.executions?.find((e) => e.id === executionId);
    return {
      chronicle: resolved,
      ok: true,
      message: updated?.outcomeNote ?? `Decidiste no intervenir en ${target.location}.`,
    };
  }

  const hero = chronicle.characters.find((c) => c.isProtagonist);
  const heroName = hero?.name ?? 'El protagonista';
  const dateLabel = `Año ${chronicle.currentDate.year} · Mes ${chronicle.currentDate.month}`;
  const isSabotage = action === 'sabotear';

  const note = isSabotage
    ? `${heroName} saboteó las cerraduras y distrajo a la guardia de ${target.location}, logrando que ${target.prisonerName} huyera entre el humo.`
    : `¡Golpe histórico! ${heroName} irrumpió frente a la Marina en ${target.location} y rescató a ${target.prisonerName} del patíbulo.`;

  let next: Chronicle = {
    ...chronicle,
    characters: chronicle.characters.map((ch) => {
      if (ch.id === target.prisonerId) {
        return {
          ...ch,
          status: 'Vivo' as const,
          location: chronicle.protagonist.location,
          memories: [
            ...(ch.memories ?? []),
            { id: `mem-${target.id}-resc`, dateLabel, kind: 'sacrificio' as const, note: `${heroName} me salvó de la ejecución en ${target.location}.` },
          ].slice(-25),
        };
      }
      if (ch.isProtagonist) {
        const existingRel = ch.relationships.find((r) => r.targetId === target.prisonerId);
        const nextScore = Math.min(100, (existingRel?.score ?? 0) + (isSabotage ? 35 : 50));
        const nextRels = existingRel
          ? ch.relationships.map((r) =>
              r.targetId === target.prisonerId
                ? { ...r, score: nextScore, label: 'Deuda de vida', history: [...r.history, { dateLabel, delta: isSabotage ? 35 : 50, note }].slice(-12) }
                : r,
            )
          : [
              ...ch.relationships,
              {
                targetId: target.prisonerId,
                targetName: target.prisonerName,
                label: 'Deuda de vida',
                score: nextScore,
                history: [{ dateLabel, delta: isSabotage ? 35 : 50, note }],
              },
            ];
        return {
          ...ch,
          relationships: nextRels,
          memories: [
            ...(ch.memories ?? []),
            { id: `mem-${target.id}-hero`, dateLabel, kind: 'victoria' as const, note },
          ].slice(-25),
        };
      }
      return ch;
    }),
  };

  // Sync prisoner bounty poster back to active
  const rec = ensureBountyRecords(next.characters, next.bountyRecords, next.currentDate)[target.prisonerId];
  if (rec) {
    next = applyBountyUpdate(next, {
      characterId: target.prisonerId,
      newBounty: rec.currentBounty,
      reason: `Liberado en ${target.location} por ${heroName}.`,
      date: next.currentDate,
      posterStatus: derivePosterStatus({ ...next.characters.find((c) => c.id === target.prisonerId)!, status: 'Vivo' }, rec.currentBounty),
    });
  }

  // Player bounty surges for defying a Marine execution!
  if (hero) {
    const heroBounty = next.protagonist.bounty + (isSabotage ? 25_000_000 : 80_000_000);
    next = applyBountyUpdate(next, {
      characterId: hero.id,
      newBounty: heroBounty,
      reason: `${isSabotage ? 'Sabotaje' : 'Asalto y rescate'} en la ejecución de ${target.prisonerName} (${target.location}).`,
      date: next.currentDate,
    });
  }

  next = recordAndProcessWorldEvent(next, {
    date: { ...next.currentDate },
    region: 'Red Line / Sede Central',
    location: target.location,
    category: 'marina',
    importance: 'historico',
    title: `¡${heroName} rescata a ${target.prisonerName} en ${target.location}!`,
    summary: note,
    actorIds: hero ? [hero.id, target.prisonerId] : [target.prisonerId],
    actorNames: hero ? [hero.name, target.prisonerName] : [target.prisonerName],
    involvesProtagonist: true,
    isPublicWorthy: true,
    sourceType: 'simulacion_mundo',
    reliabilityOverride: 'confirmado',
  }).chronicle;

  const updatedExecs = (next.worldDirector?.executions ?? []).map((e) =>
    e.id === executionId ? { ...e, daysLeft: 0, status: 'rescatado' as const, outcomeNote: note } : e,
  );

  return {
    chronicle: {
      ...next,
      worldDirector: {
        ...next.worldDirector!,
        executions: updatedExecs,
        islandHeat: Math.min(100, (next.worldDirector?.islandHeat ?? 15) + (isSabotage ? 10 : 22)),
        lastTickNote: note,
      },
    },
    ok: true,
    message: note,
  };
}

export function buildExecutionsPromptContext(chronicle: Chronicle): string {
  const active = (chronicle.worldDirector?.executions ?? []).filter((e) => e.status === 'programada');
  if (!active.length) return '';
  return [
    'EJECUCIONES PÚBLICAS ACTIVAS DE LA MARINA:',
    ...active.map(
      (e) =>
        `- ${e.prisonerName} en ${e.location} (quedan ${e.daysLeft} días). Capturado por ${e.capturedBy}. El jugador puede intervenir para rescatarlo, sabotear o dejarlo pasar.`,
    ),
  ].join('\n');
}
