import type { Chronicle } from './types';
import { recordAndProcessWorldEvent } from './livingWorld';

const M = 1_000_000;
/** [mes desde el zarpe (Año 1522 · Mes 1), lugar, recompensa, titular, nakamas que se suman] */
type Stage = [number, string, number, string, string[]];
export const LUFFY_ROUTE: Stage[] = [
  [1, 'East Blue · Arlong Park', 30 * M, 'Un novato de goma derriba a Arlong', ['Roronoa Zoro', 'Nami', 'Usopp', 'Sanji']],
  [2, 'Drum', 30 * M, 'Sombrero de Paja entra al Grand Line', ['Tony Tony Chopper']],
  [3, 'Alabasta', 100 * M, 'Cae Crocodile en Alabasta', ['Nico Robin']],
  [4, 'Jaya', 100 * M, 'Los Sombrero de Paja desaparecen rumbo al cielo', []],
  [5, 'Water 7', 300 * M, 'Sombrero de Paja declara la guerra al Gobierno en Enies Lobby', ['Franky']],
  [6, 'Thriller Bark', 300 * M, 'Moria cae en Thriller Bark', ['Brook']],
  [7, 'Sabaody', 300 * M, 'Un noble agredido y una tripulación desaparecida en Sabaody', []],
  [9, 'Marineford', 400 * M, 'Sombrero de Paja irrumpe en la guerra de Marineford', []],
  [32, 'Sabaody', 400 * M, 'Los Sombrero de Paja reaparecen tras dos años', []],
  [33, 'Dressrosa', 500 * M, 'Cae Doflamingo en Dressrosa', ['Jinbe']],
  [34, 'Zou', 500 * M, 'Alianzas nuevas para Sombrero de Paja', []],
  [35, 'Wano', 3000 * M, 'Cae Kaido: Luffy, nombrado entre los Yonko', []],
  [36, 'Egghead', 3000 * M, 'Crisis en la isla del futuro', []],
  [38, 'Elbaf', 3000 * M, 'Sombrero de Paja llega a la tierra de los gigantes', []],
];

const isLuffy = (name: string) => name.toLowerCase().includes('luffy');

/** Aplica la etapa que corresponde a la fecha. En canon estricto no se desvía; en universo alternativo puede atrasarse. */
export function tickCanon(c: Chronicle, random: () => number = Math.random): Chronicle {
  const luffy = c.characters.find((x) => isLuffy(x.name));
  // Si el jugador se metió en su camino, su historia deja de seguir el guion.
  const changed =
    !luffy || luffy.isProtagonist || luffy.isCrewMember ||
    c.timeline.some((t) => /^(Venció a|Capturó con vida a) .*Luffy/i.test(t.summary));
  if (changed) return c;

  const free = c.rules.canonMode === 'universo_alternativo';
  const delay = (c.canonDelay ?? 0) + (free && random() < 0.25 ? 1 : 0);
  const months = (c.currentDate.year - 1522) * 12 + c.currentDate.month - 1 - delay;
  const index = LUFFY_ROUTE.reduce((found, s, i) => (s[0] <= months ? i : found), -1);
  let next: Chronicle = { ...c, canonDelay: delay };
  if (index < 0) return next;

  const [, location, bounty, headline, joined] = LUFFY_ROUTE[index];
  const isNew = index > (c.canonStage ?? -1);
  if (free && !isNew) return next; // en universo alternativo el mundo puede cambiarlo entre etapas
  const crew = new Set(LUFFY_ROUTE.slice(0, index + 1).flatMap((s) => s[4]));
  next = {
    ...next,
    canonStage: Math.max(index, c.canonStage ?? -1),
    characters: next.characters.map((x) => {
      if (x.id === luffy.id) return { ...x, location, bounty, status: free ? x.status : ('Vivo' as const) };
      return crew.has(x.name) && !x.isCrewMember && x.status === 'Vivo' ? { ...x, location } : x;
    }),
    bountyRecords: next.bountyRecords?.[luffy.id]
      ? { ...next.bountyRecords, [luffy.id]: { ...next.bountyRecords[luffy.id], currentBounty: bounty } }
      : next.bountyRecords,
  };
  if (!isNew) return next;
  return recordAndProcessWorldEvent(next, {
    date: { ...c.currentDate }, region: location, location, category: 'piratas', importance: 'mundial',
    title: headline,
    summary: `${headline}. ${joined.length ? `Se suman: ${joined.join(', ')}. ` : ''}Recompensa de Luffy: ${bounty.toLocaleString('es')} berries.`,
    actorIds: [luffy.id], actorNames: [luffy.name], involvesProtagonist: false, isPublicWorthy: true, sourceType: 'canon',
  }).chronicle;
}
