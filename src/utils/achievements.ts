import type { Chronicle } from '../simulation/types';

const wins = (c: Chronicle) => c.timeline.filter((t) => /^(Venció a|Capturó con vida|Cumplió el objetivo)/.test(t.summary)).length;
const crew = (c: Chronicle) => c.characters.filter((x) => x.isCrewMember && !x.isProtagonist).length;

export const ACHIEVEMENTS: Array<{ id: string; title: string; hint: string; done: (c: Chronicle) => boolean }> = [
  { id: 'nakama', title: 'Primer nakama', hint: 'Sumá a alguien a tu tripulación', done: (c) => crew(c) >= 1 },
  { id: 'banda', title: 'Banda completa', hint: 'Tené 5 nakamas', done: (c) => crew(c) >= 5 },
  { id: 'recompensa', title: 'Se busca', hint: 'Conseguí tu primera recompensa', done: (c) => c.protagonist.bounty > 0 },
  { id: 'cien', title: 'Supernova', hint: 'Llegá a 100 millones', done: (c) => c.protagonist.bounty >= 100_000_000 },
  { id: 'mil', title: 'Leyenda del mar', hint: 'Llegá a 1.000 millones', done: (c) => c.protagonist.bounty >= 1_000_000_000 },
  { id: 'victoria', title: 'Primera victoria', hint: 'Ganá un combate', done: (c) => wins(c) >= 1 },
  { id: 'veterano', title: 'Veterano', hint: 'Ganá 10 combates', done: (c) => wins(c) >= 10 },
  { id: 'explorador', title: 'Explorador', hint: 'Descubrí 5 lugares ocultos', done: (c) => (c.discovered?.length ?? 0) >= 5 },
  { id: 'rey', title: 'Voluntad de rey', hint: 'Despertá el Haki del Rey', done: (c) => c.protagonist.haki.haoshoku },
];
