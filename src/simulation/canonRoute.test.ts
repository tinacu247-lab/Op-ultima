import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoChronicle } from './seed';
import { ensureChronicleDefaults } from './engine';
import { migrateChronicle } from './migration';
import { validateAndRepairChronicle } from './validators';
import { passDays } from './worldClock';
import { simulateWorldMonths } from './livingWorld';
import { STARTING_NPCS } from './world';

const start = () => migrateChronicle(ensureChronicleDefaults(createDemoChronicle()));
const luffy = (c: ReturnType<typeof start>) => c.characters.find((x) => x.name.includes('Luffy'))!;

test('canon estricto: en dos años Luffy recorre su ruta', () => {
  const c = start();
  const later = simulateWorldMonths({ ...c, currentDate: { year: 1524, month: 1 } }, 24, STARTING_NPCS).chronicle;
  const after = validateAndRepairChronicle(later).chronicle;
  assert.equal(luffy(after).location, 'Marineford');
  assert.equal(luffy(after).bounty, 400_000_000);
  assert.equal(luffy(after).status, 'Vivo');
  assert.ok(after.worldEvents!.some((e) => e.title === 'Cae Crocodile en Alabasta'));
});

test('avanza también con el paso normal de los días', () => {
  let c = start();
  for (let i = 0; i < 40; i++) c = passDays(c, 3);
  assert.notEqual(luffy(c).location, luffy(start()).location);
});

test('universo alternativo puede atrasarse', () => {
  const c = start();
  const alt = { ...c, currentDate: { year: 1522, month: 7 }, rules: { ...c.rules, canonMode: 'universo_alternativo' as const } };
  const after = simulateWorldMonths(alt, 6, STARTING_NPCS, () => 0.1).chronicle;
  assert.ok((after.canonDelay ?? 0) > 0);
  assert.notEqual(luffy(after).location, 'Thriller Bark');
});
