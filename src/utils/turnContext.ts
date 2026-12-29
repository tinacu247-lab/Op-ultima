import type { BountyRecord, Chronicle } from '../simulation/types';

/**
 * Recorta la crónica antes de enviarla al servidor. El narrador solo lee lo
 * más reciente, así que la petición no crece sin límite en partidas largas.
 * Además excluye imágenes/retratos base64 para mantener respuestas rápidas.
 * La partida guardada no se modifica.
 */
export function buildTurnContext(chronicle: Chronicle): Chronicle {
  const compactBountyRecords: Record<string, BountyRecord> | undefined = chronicle.bountyRecords
    ? Object.fromEntries(
        Object.entries(chronicle.bountyRecords).map(([id, rec]) => [
          id,
          { ...rec, history: rec.history.slice(-2) },
        ]),
      )
    : undefined;

  return {
    ...chronicle,
    scenes: chronicle.scenes.slice(-6),
    timeline: chronicle.timeline.slice(-8),
    worldPulses: chronicle.worldPulses?.slice(-6),
    worldEvents: chronicle.worldEvents?.slice(-10),
    newspaperArticles: chronicle.newspaperArticles?.slice(-8),
    bountyRecords: compactBountyRecords,
    portraits: undefined,
    yonkoSeats: chronicle.yonkoSeats,
    hiddenEvents: chronicle.hiddenEvents?.filter((e) => e.status !== 'resuelto').slice(-6),
    delayedConsequences: chronicle.delayedConsequences?.filter((c) => c.status !== 'resuelta').slice(-8),
    worldDirector: chronicle.worldDirector
      ? {
          ...chronicle.worldDirector,
          activeEvents: chronicle.worldDirector.activeEvents.slice(0, 4),
          resolvedEvents: chronicle.worldDirector.resolvedEvents.slice(-4),
          recentSignatures: [],
          recentEncounterSignatures: [],
          resolvedEncounters: (chronicle.worldDirector.resolvedEncounters ?? []).slice(-2),
          crewEvents: (chronicle.worldDirector.crewEvents ?? []).slice(-3),
          islandMap: undefined,
          surpriseEvents: (chronicle.worldDirector.surpriseEvents ?? []).slice(-2),
          recentSurpriseSignatures: [],
          pacingState: chronicle.worldDirector.pacingState,
          executions: (chronicle.worldDirector.executions ?? []).slice(-3),
        }
      : undefined,
    processedTurnIds: [],
  };
}
