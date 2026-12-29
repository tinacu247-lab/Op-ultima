import type { Chronicle } from './types';
import { findIsland } from './islands';
import { simulateWorldMonths } from './livingWorld';

export interface Npc {
  name: string; kind: string; trait: string; goal: string;
  island: string; power: number; bounty: number; wins: number;
}
const N = (name: string, kind: string, island: string, power: number, bounty: number, trait: string, goal: string): Npc =>
  ({ name, kind, island, power, bounty, trait, goal, wins: 0 });

/** Personajes originales: se integran al mundo vivo junto a los canon. */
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

/** Simula meses fuera de escena usando el motor vivo unificado (eventos + recompensas + periódico). */
export function advanceWorld(c: Chronicle, months: number, random: () => number = Math.random): Chronicle {
  return simulateWorldMonths(c, months, STARTING_NPCS, random).chronicle;
}

export function peopleContext(npcs: Npc[] = STARTING_NPCS, location: string): string {
  const island = findIsland(location)?.name;
  const here = npcs.filter((n) => n.island === island);
  if (!here.length) return 'Nadie conocido de la lista está en esta isla.';
  return here.map((n) => `${n.name} (${n.kind}, ${n.trait}; busca ${n.goal}; poder ${n.power}${n.wins ? `; ${n.wins} victorias recientes` : ''})`).join(' | ');
}
