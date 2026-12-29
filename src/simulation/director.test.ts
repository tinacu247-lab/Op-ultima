import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemoChronicle } from './seed';
import { migrateChronicle } from './migration';
import { applyFight, startFight, type Fight } from './combat';
import {
  buildDirectorPromptContext,
  ensureDirectorState,
  ignoreDirectorEvent,
  runWorldDirector,
  validateDirectorEvent,
} from './worldDirector';
import { validateAndRepairChronicle } from './validators';

function makeRng(values: number[]): () => number {
  let i = 0;
  return () => {
    const v = values[i % values.length];
    i += 1;
    return v;
  };
}

function baseChronicle() {
  return migrateChronicle(createDemoChronicle());
}

test('Combate: una victoria persiste en historia, cronología, Berries, recompensa, memorias, periódico y Director', () => {
  const start = baseChronicle();
  const initialScenes = start.scenes.length;
  const initialBerries = start.protagonist.berries;
  const initialBounty = start.protagonist.bounty;
  const initialHeat = ensureDirectorState(start).islandHeat;
  const initialEvents = (start.worldEvents ?? []).length;
  const initialArticles = (start.newspaperArticles ?? []).length;

  const fight: Fight = {
    ...startFight(start, { name: 'Vicealmirante', power: 65, count: 1, haki: true }, 'Ciudad', false),
    foeHp: 0,
    result: 'victoria',
    hp: 64,
    stamina: 35,
    log: ['Chocás Haki contra el Vicealmirante.', '¡Victoria!'],
  };

  const after = applyFight(start, fight);

  // Escena y cronología reales con sceneType: 'Combate'
  assert.equal(after.scenes.length, initialScenes + 1);
  assert.equal(after.scenes.at(-1)?.sceneType, 'Combate');
  assert.ok(after.scenes.at(-1)?.title.includes('Vicealmirante'));
  assert.equal(after.timeline.at(-1)?.sceneType, 'Combate');
  assert.equal(after.timeline.at(-1)?.sceneId, after.scenes.at(-1)?.id);

  // Botín en Berries y aumento de recompensa oficial en bountyRecords
  assert.ok(after.protagonist.berries > initialBerries, 'Debe otorgar Berries');
  assert.ok(after.protagonist.bounty > initialBounty, 'Debe subir la recompensa tras vencer a un Vicealmirante');
  const hero = after.characters.find((c) => c.isProtagonist)!;
  assert.equal(after.bountyRecords?.[hero.id]?.currentBounty, after.protagonist.bounty);
  assert.ok((after.bountyRecords?.[hero.id]?.history.length ?? 0) >= 1);

  // Memorias del protagonista
  assert.ok((hero.memories ?? []).some((m) => m.kind === 'victoria' && m.note.includes('Vicealmirante')));

  // Acontecimiento real y noticia publicada en Diario Económico Mundial
  assert.ok((after.worldEvents ?? []).length > initialEvents);
  assert.ok((after.newspaperArticles ?? []).length > initialArticles);
  assert.ok(after.worldDirector?.lastCombatSummary?.publishedHeadline);

  // Resumen para el narrador Gemini y calor local incrementado
  assert.equal(after.worldDirector?.lastCombatSummary?.result, 'victoria');
  assert.ok((after.worldDirector?.islandHeat ?? 0) > initialHeat);
  const promptCtx = buildDirectorPromptContext(after);
  assert.ok(promptCtx.includes('ÚLTIMO COMBATE RESUELTO'));
  assert.ok(promptCtx.includes('Vicealmirante'));
});

test('Combate: una derrota registra herida moderada y estado Herido grave (no se borra silenciosamente)', () => {
  const start = baseChronicle();
  const fight: Fight = {
    ...startFight(start, { name: 'Comandante Yonko', power: 85, count: 1, haki: true, fruit: 'paramecia' }, 'Cubierta', false),
    foeHp: 72,
    hp: 0,
    result: 'derrota',
    log: ['El impacto te derriba.', 'Caés derrotado.'],
  };

  const after = applyFight(start, fight);
  const hero = after.characters.find((c) => c.isProtagonist)!;

  assert.equal(hero.status, 'Herido grave');
  assert.ok(after.protagonist.injuries.some((i) => i.name.includes('Comandante Yonko')));
  assert.equal(after.worldDirector?.lastCombatSummary?.result, 'derrota');
  assert.equal(after.scenes.at(-1)?.sceneType, 'Combate');
});

test('Director del Mundo: explorar la misma isla varias veces incrementa turnsOnCurrentIsland y dispara eventos', () => {
  let chronicle = baseChronicle();
  const rng = makeRng([0.1, 0.25, 0.4, 0.65, 0.8, 0.15]);

  for (let i = 0; i < 4; i++) {
    const res = runWorldDirector(chronicle, { trigger: 'explore', daysElapsed: 1, random: rng, forceEvent: true });
    chronicle = res.chronicle;
  }

  const state = ensureDirectorState(chronicle);
  assert.equal(state.turnsOnCurrentIsland, 4);
  assert.ok(state.activeEvents.length + state.resolvedEvents.length >= 2);
});

test('Director del Mundo: avanzar varios días sube worldDay, escala eventos activos y genera sucesos variados', () => {
  const start = baseChronicle();
  const rng = makeRng([0.2, 0.5, 0.7, 0.3, 0.9, 0.1]);

  const step1 = runWorldDirector(start, { trigger: 'days', daysElapsed: 3, random: rng, forceEvent: true });
  assert.equal(ensureDirectorState(step1.chronicle).worldDay, 4);
  assert.ok(step1.triggeredEvents.length >= 1);

  const step2 = runWorldDirector(step1.chronicle, { trigger: 'days', daysElapsed: 6, random: rng, forceEvent: true });
  assert.equal(ensureDirectorState(step2.chronicle).worldDay, 10);
  // Al avanzar 6 días, los eventos previos escalaron o se resolvieron sin quedarse congelados
  const totalTracked =
    ensureDirectorState(step2.chronicle).activeEvents.length +
    ensureDirectorState(step2.chronicle).resolvedEvents.length;
  assert.ok(totalTracked >= 2);
});

test('Director del Mundo: genera acontecimientos fuera de la ubicación del protagonista', () => {
  const start = baseChronicle();
  const heroLoc = start.protagonist.location.toLowerCase();
  const rng = makeRng([0.3, 0.6, 0.2, 0.8]);

  const res = runWorldDirector(start, {
    trigger: 'days',
    daysElapsed: 3,
    random: rng,
    forceEvent: true,
    preferredType: 'conflicto_npc',
  });

  const remote = res.triggeredEvents.find((e) => !heroLoc.includes(e.location.toLowerCase()));
  assert.ok(remote, 'Debe poder generar eventos en otras islas independientes del protagonista');
  assert.equal(remote.involvesProtagonist, false);
});

test('Director del Mundo: ignorar un acontecimiento lo resuelve con consecuencias persistentes', () => {
  let chronicle = baseChronicle();
  const res = runWorldDirector(chronicle, {
    trigger: 'days',
    daysElapsed: 3,
    random: makeRng([0.2, 0.4, 0.6]),
    forceEvent: true,
    preferredType: 'operacion_marina',
  });
  chronicle = res.chronicle;
  const ev = res.triggeredEvents[0];
  assert.ok(ev, 'Debe existir un evento activo de operacion_marina');

  const eventsBefore = (chronicle.worldEvents ?? []).length;
  const heatBefore = ensureDirectorState(chronicle).islandHeat;

  const afterIgnore = ignoreDirectorEvent(chronicle, ev.id);
  const state = ensureDirectorState(afterIgnore);

  assert.equal(state.activeEvents.some((a) => a.id === ev.id), false);
  const resolved = state.resolvedEvents.find((r) => r.id === ev.id);
  assert.ok(resolved);
  assert.equal(resolved.status, 'ignorado');
  assert.ok(resolved.consequenceSummary && resolved.consequenceSummary.length > 5);
  assert.ok(state.islandHeat >= heatBefore);
  assert.ok((afterIgnore.worldEvents ?? []).length > eventsBefore, 'El evento ignorado debe quedar registrado en worldEvents');
});

test('Director del Mundo: anti-repetición evita firmas duplicadas y rechaza actores fallecidos', () => {
  let chronicle = baseChronicle();
  const first = runWorldDirector(chronicle, {
    trigger: 'days',
    daysElapsed: 2,
    random: makeRng([0.1, 0.1, 0.1]),
    forceEvent: true,
    preferredType: 'operacion_marina',
  });
  chronicle = first.chronicle;
  const sig = first.triggeredEvents[0]?.signature;
  assert.ok(sig);

  // Intentar validar la misma firma inmediatamente debe fallar
  assert.equal(validateDirectorEvent({ ...first.triggeredEvents[0], id: 'dup-test' }, chronicle), false);

  // Intentar crear un evento protagonizado por un personaje fallecido debe fallar
  const target = chronicle.characters.find((c) => !c.isProtagonist && c.status === 'Vivo')!;
  const withDead = {
    ...chronicle,
    characters: chronicle.characters.map((c) => (c.id === target.id ? { ...c, status: 'Fallecido' as const } : c)),
  };
  assert.equal(
    validateDirectorEvent(
      {
        id: 'dead-ev-1',
        signature: 'encuentro_casual:dead-test',
        type: 'encuentro_casual',
        title: 'Evento inválido',
        summary: 'No debería aceptarse',
        motivation: 'Ninguna',
        region: 'East Blue',
        location: 'Loguetown',
        date: chronicle.currentDate,
        dayStamp: 1,
        priorityScore: 50,
        visibility: 'publico',
        involvesProtagonist: false,
        actorIds: [target.id],
        actorNames: [target.name],
        status: 'activo',
        turnsRemaining: 2,
        escalationNote: 'N/A',
        suggestedAction: 'N/A',
      },
      withDead,
    ),
    false,
  );

  // El validador general limpia y sanea duplicados/calor fuera de rango
  const corrupted = {
    ...chronicle,
    worldDirector: {
      ...ensureDirectorState(chronicle),
      islandHeat: 250,
      activeEvents: [first.triggeredEvents[0], first.triggeredEvents[0]],
    },
  };
  const repaired = validateAndRepairChronicle(corrupted);
  assert.equal(repaired.chronicle.worldDirector?.islandHeat, 100);
  assert.equal(repaired.chronicle.worldDirector?.activeEvents.length, 1);
});
