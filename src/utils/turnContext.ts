import type { Chronicle } from '../simulation/types';

/**
 * Recorta la crónica antes de enviarla al servidor. El narrador solo lee lo
 * más reciente, así que la petición no crece sin límite en partidas largas.
 * La partida guardada no se modifica.
 */
export function buildTurnContext(chronicle: Chronicle): Chronicle {
  return {
    ...chronicle,
    scenes: chronicle.scenes.slice(-6),
    timeline: chronicle.timeline.slice(-8),
    worldPulses: chronicle.worldPulses?.slice(-6),
    hiddenEvents: chronicle.hiddenEvents?.filter((e) => e.status !== 'resuelto').slice(-6),
    delayedConsequences: chronicle.delayedConsequences?.filter((c) => c.status !== 'resuelta').slice(-8),
    processedTurnIds: [],
  };
}
