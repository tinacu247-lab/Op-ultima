import type { Chronicle, WorldPulse } from './types';
import { advanceDate } from './engine';
import { recordAndProcessWorldEvent, simulateWorldMonths } from './livingWorld';
import { STARTING_NPCS } from './world';

/** Días que ocupa una escena normal: unas diez escenas hacen un mes. */
export const DAYS_PER_SCENE = 3;

/** Suma días al calendario. El mundo se simula solo por los meses que realmente pasan. */
export function passDays(c: Chronicle, days: number, random: () => number = Math.random): Chronicle {
  const total = (c.dayOfMonth ?? 0) + Math.max(0, Math.round(days));
  const months = Math.floor(total / 30);
  const next: Chronicle = { ...c, dayOfMonth: total % 30, currentDate: advanceDate(c.currentDate, months) };
  return months > 0 ? simulateWorldMonths(next, months, STARTING_NPCS, random).chronicle : next;
}

/** Las noticias que trae el narrador entran al mismo registro que las del simulador. */
export function registerPulses(c: Chronicle, known: WorldPulse[] = []): Chronicle {
  const old = new Set(known.map((p) => p.id));
  let next = c;
  for (const pulse of c.worldPulses ?? []) {
    if (old.has(pulse.id) || pulse.eventId || pulse.visibility === 'oculto') continue;
    if ((next.worldEvents ?? []).some((e) => e.title.toLowerCase() === pulse.headline.toLowerCase())) continue;
    const names = pulse.actorNames ?? [];
    const actors = next.characters.filter((x) => names.some((n) => n.toLowerCase() === x.name.toLowerCase()));
    const res = recordAndProcessWorldEvent(next, {
      date: { ...pulse.date }, region: pulse.region, location: pulse.region,
      category: 'piratas', importance: 'regional', title: pulse.headline, summary: pulse.detail,
      actorIds: actors.map((a) => a.id), actorNames: names,
      involvesProtagonist: actors.some((a) => a.isProtagonist), isPublicWorthy: true,
      sourceType: 'turno_jugador',
      reliabilityOverride: pulse.visibility === 'rumor' ? 'rumor' : 'confirmado',
    });
    next = {
      ...res.chronicle,
      worldPulses: (res.chronicle.worldPulses ?? []).map((p) => (p.id === pulse.id ? { ...p, eventId: res.event.id } : p)),
    };
  }
  return next;
}
