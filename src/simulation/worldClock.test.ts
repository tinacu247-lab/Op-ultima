import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoChronicle } from './seed';
import { ensureChronicleDefaults } from './engine';
import { migrateChronicle } from './migration';
import { passDays, registerPulses } from './worldClock';

const start = () => migrateChronicle(ensureChronicleDefaults(createDemoChronicle()));

test('sin pasar un mes no se simula el mundo', () => {
  const c = start();
  const next = passDays(c, 27);
  assert.deepEqual(next.currentDate, c.currentDate);
  assert.equal(next.worldEvents?.length, c.worldEvents?.length);
  assert.equal(next.dayOfMonth, 27);
});

test('al completar el mes avanza la fecha y ocurren cosas', () => {
  const c = start();
  const next = passDays({ ...c, dayOfMonth: 27 }, 3, () => 0.5);
  assert.equal(next.currentDate.month, c.currentDate.month + 1);
  assert.ok(next.worldEvents!.length > c.worldEvents!.length);
});

test('una noticia del narrador se registra una sola vez', () => {
  const c = start();
  const pulse = { id: 'p1', date: c.currentDate, region: 'East Blue', headline: 'Incendio en el puerto', detail: 'Arde un muelle.', visibility: 'publico' as const, actorNames: [] };
  const once = registerPulses({ ...c, worldPulses: [...(c.worldPulses ?? []), pulse] }, c.worldPulses);
  const count = (x: typeof c) => x.worldEvents!.filter((e) => e.title === pulse.headline).length;
  assert.equal(count(once), 1);
  assert.equal(count(registerPulses(once)), 1);
  assert.equal(count(migrateChronicle(once)), 1);
});
