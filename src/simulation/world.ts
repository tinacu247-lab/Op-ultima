import type { Chronicle, WorldPulse } from './types';
import { ISLANDS, findIsland } from './islands';

export interface Npc {
  name: string; kind: string; trait: string; goal: string;
  island: string; power: number; bounty: number; wins: number;
}
const N = (name: string, kind: string, island: string, power: number, bounty: number, trait: string, goal: string): Npc =>
  ({ name, kind, island, power, bounty, trait, goal, wins: 0 });

/** Personajes originales: no contradicen el canon al moverse solos. */
export const STARTING_NPCS: Npc[] = [
  N('Nerea Vientos', 'navegante', 'Loguetown', 14, 0, 'curiosa y desconfiada', 'completar su carta del Grand Line'),
  N('Bruno Ancla', 'cazarrecompensas', 'Whiskey Peak', 32, 0, 'frío pero con código', 'cobrar una presa grande'),
  N('Kaia Roja', 'pirata rival', 'Loguetown', 30, 15_000_000, 'competitiva y orgullosa', 'llegar antes que nadie a Laugh Tale'),
  N('Dr. Olmo', 'médico viajero', 'Drum', 12, 0, 'generoso y terco', 'curar una enfermedad sin nombre'),
  N('Teniente Salas', 'marine', 'Water 7', 38, 0, 'justo, duda de sus superiores', 'destapar la corrupción de su base'),
  N('Iria', 'revolucionaria', 'Alabasta', 40, 30_000_000, 'reservada e idealista', 'liberar un reino'),
  N('Maese Toro', 'comerciante', 'Sabaody', 10, 0, 'charlatán y leal a quien paga', 'abrir una ruta propia'),
  N('Ryo Kaminari', 'espadachín errante', 'Jaya', 45, 8_000_000, 'callado y honorable', 'encontrar un rival digno'),
];

const next = (island: string, random: () => number) => {
  const i = ISLANDS.findIndex((x) => x.name === island);
  const step = random() < 0.8 ? 1 : -1;
  return ISLANDS[Math.min(ISLANDS.length - 1, Math.max(0, i + step))].name;
};

/** Simula meses fuera de escena: cada personaje está en una sola isla y conserva lo ganado. */
export function advanceWorld(c: Chronicle, months: number, random: () => number = Math.random): Chronicle {
  const npcs = (c.npcs ?? STARTING_NPCS).map((n) => ({ ...n }));
  const pulses: WorldPulse[] = [];
  const news = (region: string, headline: string, detail: string) =>
    pulses.push({ id: `mundo-${c.currentDate.year}-${c.currentDate.month}-${pulses.length}-${Math.floor(random() * 1e6)}`,
      date: { ...c.currentDate }, region, headline, detail, visibility: 'publico' } as WorldPulse);
  const here = findIsland(c.protagonist.location)?.name;
  // Quien está con el jugador o en su tripulación no se mueve solo.
  const crew = new Set(c.characters.filter((x) => x.isCrewMember || x.status === 'Fallecido').map((x) => x.name));

  for (let m = 0; m < Math.min(months, 12); m++) {
    const free = npcs.filter((n) => !crew.has(n.name) && n.island !== here);
    for (const n of free) {
      if (random() < 0.25) n.power = Math.min(95, n.power + 1);
      if (random() < 0.3) n.island = next(n.island, random);
    }
    const fighters = free.filter((n) => !/médico|comerciante|navegante/.test(n.kind));
    for (const a of fighters) {
      const b = fighters.find((x) => x !== a && x.island === a.island);
      if (!b || a.island === here || random() > 0.2) continue;
      const [win, lose] = a.power + random() * 25 > b.power + random() * 25 ? [a, b] : [b, a];
      win.wins += 1; win.power = Math.min(95, win.power + 2);
      if (win.bounty > 0) win.bounty += 5_000_000;
      lose.island = next(lose.island, random);
      news(a.island, `${win.name} derrota a ${lose.name}`,
        `Enfrentamiento en ${a.island}.${win.bounty > 0 ? ` La recompensa de ${win.name} sube a ${win.bounty.toLocaleString('es')} berries.` : ''}`);
      break;
    }
  }
  return { ...c, npcs, worldPulses: [...(c.worldPulses ?? []), ...pulses].slice(-60) };
}

export function peopleContext(npcs: Npc[] = STARTING_NPCS, location: string): string {
  const island = findIsland(location)?.name;
  const here = npcs.filter((n) => n.island === island);
  if (!here.length) return 'Nadie conocido de la lista está en esta isla.';
  return here.map((n) => `${n.name} (${n.kind}, ${n.trait}; busca ${n.goal}; poder ${n.power}${n.wins ? `; ${n.wins} victorias recientes` : ''})`).join(' | ');
}
