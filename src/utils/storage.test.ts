import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoChronicle } from '../simulation/seed';
import { deleteChronicle, getDamagedSaves, loadAllChronicles, saveChronicle } from './storage';

const KEY = 'bitacora_gran_azul_saves_v1';
const store = new Map<string, string>();
let full = false;
(globalThis as any).window = {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { if (full) throw new Error('lleno'); store.set(k, v); },
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  },
};
const demo = (id: string) => ({ ...createDemoChronicle(), id });
const reset = (value: string) => { store.clear(); full = false; store.set(KEY, value); };
const ids = () => (JSON.parse(store.get(KEY)!) as Array<{ id: string }>).map((c) => c.id);

test('una partida dañada no oculta ni borra a las demás', () => {
  reset(JSON.stringify([demo('a'), { id: 'rota' }, demo('b'), null]));
  assert.deepEqual(loadAllChronicles().map((c) => c.id), ['a', 'b']);
  assert.ok(saveChronicle(demo('c')));
  assert.equal(JSON.parse(store.get(KEY)!).length, 5);
  assert.ok(getDamagedSaves()?.includes('rota'));
});

test('borrar quita solo la elegida', () => {
  reset(JSON.stringify([demo('a'), { id: 'rota' }, demo('b')]));
  assert.deepEqual(deleteChronicle('a').map((c) => c.id), ['b']);
  assert.deepEqual(ids(), ['rota', 'b']);
});

test('un bloque ilegible se respalda antes de escribir', () => {
  reset('{esto no es json');
  assert.deepEqual(loadAllChronicles(), []);
  assert.ok(saveChronicle(demo('n')));
  assert.equal(getDamagedSaves(), '{esto no es json');
});

test('sin espacio no se pierde lo que había', () => {
  reset('{ilegible');
  full = true;
  assert.equal(saveChronicle(demo('n')), false);
  assert.equal(store.get(KEY), '{ilegible');
});
