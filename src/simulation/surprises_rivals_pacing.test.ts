import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoChronicle } from './seed';
import { migrateChronicle } from './migration';
import { dismissSurpriseEvent, maybeTriggerDynamicSurprise } from './surprises';
import {
  buildRivalReunionContext,
  ensureRivalProfiles,
  evolvePersistentRivals,
} from './rivals';
import {
  buildPacingPromptContext,
  evaluateNarrativePacing,
  isGoodMomentForSurprise,
} from './narrativePacing';
import { ensureDirectorState } from './worldDirector';
import type { CharacterSheet, Chronicle } from './types';

function makeSeededRng(seedStart = 0.37): () => number {
  let s = seedStart * 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function makeRichWorld(): Chronicle {
  const base = migrateChronicle(createDemoChronicle());
  const rivalA: CharacterSheet = {
    id: 'rival-ren',
    name: 'Ren Colmillo',
    role: 'Rival',
    isProtagonist: false,
    isCrewMember: false,
    status: 'Vivo',
    birthYear: base.currentDate.year - 23,
    birthMonth: 5,
    origin: 'Loguetown',
    location: 'Water 7',
    occupation: 'Capitán pirata',
    bounty: 30_000_000,
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    hakiSummary: 'Sin despertar',
    discipline: 'Espadachín',
    biography: 'Un duelista competitivo que busca superar a la nueva generación.',
    wantsConscious: 'Demostrar su fuerza en el Grand Line.',
    trueNeed: 'Aceptar que necesita compañeros.',
    realObstacle: 'Su impaciencia.',
    imaginedObstacle: 'Perder reputación.',
    strengths: ['Velocidad'],
    weaknesses: ['Impulsivo'],
    limits: 'Aún novato en el Grand Line.',
    signatureTechnique: 'Colmillo Cruzado',
    relationships: [],
    arcNotes: [],
    hiddenAgenda: 'Busca reclutar un navegante experto.',
    powerRating: 32,
  };
  const rivalB: CharacterSheet = {
    ...rivalA,
    id: 'rival-vera',
    name: 'Vera Ceniza',
    location: 'Alabasta',
    bounty: 22_000_000,
    powerRating: 28,
    discipline: 'Artes marciales',
    signatureTechnique: 'Palma de Ceniza',
  };
  return ensureRivalProfiles({
    ...base,
    protagonist: { ...base.protagonist, location: 'Loguetown', bounty: 15_000_000 },
    characters: [...base.characters, rivalA, rivalB],
  });
}

test('sorpresas dinámicas: variedad coherente, anti-repetición, consecuencias y cero probabilidades expuestas', () => {
  let c = makeRichWorld();
  const rng = makeSeededRng(0.41);
  const seenTypes = new Set<string>();
  const seenPolarities = new Set<string>();

  for (let i = 0; i < 8; i++) {
    c = {
      ...c,
      worldDirector: {
        ...ensureDirectorState(c),
        worldDay: 1 + i * 7,
        islandHeat: 42,
      },
    };
    const res = maybeTriggerDynamicSurprise(c, { random: rng });
    if (res.surprise) {
      seenTypes.add(res.surprise.type);
      seenPolarities.add(res.surprise.polarity);
      // Never expose probabilities to the player
      assert.equal(/probabilidad|%|chance|rng/i.test(`${res.surprise.title} ${res.surprise.summary} ${res.surprise.consequenceSummary}`), false);
      c = res.chronicle;
    }
  }

  assert.ok(seenTypes.size >= 3, `Debe producir variedad de tipos (obtenidos: ${seenTypes.size})`);
  assert.ok(seenPolarities.size >= 2, 'Debe mezclar polaridades (positiva/neutral/negativa)');

  // Cooldown prevents repeating same surprise type on next day
  const lastType = c.worldDirector!.surpriseEvents!.at(-1)!.type;
  const dup = maybeTriggerDynamicSurprise(
    { ...c, worldDirector: { ...c.worldDirector!, worldDay: c.worldDirector!.lastSurpriseDay! + 1 } },
    { preferredType: lastType, random: rng },
  );
  // Either skipped or chose a different type (never repeats same signature immediately)
  if (dup.surprise) {
    assert.notEqual(dup.surprise.type, lastType);
  }

  // Dismiss works cleanly
  const firstId = c.worldDirector!.surpriseEvents![0].id;
  const dismissed = dismissSurpriseEvent(c, firstId);
  assert.equal(dismissed.worldDirector!.surpriseEvents!.find((s) => s.id === firstId)?.dismissed, true);

  // Guard blocks surprise during active combat
  const inCombat = { ...c, pendingCombat: { enemy: { name: 'Pirata', power: 20, count: 1, haki: false }, terrain: 'Ciudad' as const, war: false } };
  assert.equal(isGoodMomentForSurprise(inCombat), false);
});

test('rivales persistentes: evolucionan fuera de escena según recursos/experiencias y reflejan todo en el reencuentro', () => {
  let c = makeRichWorld();
  const rng = makeSeededRng(0.29);

  // Training with sufficient resources raises exp & power
  const trained = evolvePersistentRivals(c, { forceOneRivalId: 'rival-ren', forceAction: 'entrenamiento', random: rng });
  const renAfterTrain = trained.chronicle.characters.find((x) => x.id === 'rival-ren')!;
  assert.ok(renAfterTrain.rivalProfile!.experience > c.characters.find((x) => x.id === 'rival-ren')!.rivalProfile!.experience);
  assert.ok((renAfterTrain.powerRating ?? 0) >= 33);
  c = trained.chronicle;

  // Low resources prevents blind stat inflation!
  const drained = {
    ...c,
    characters: c.characters.map((ch) =>
      ch.id === 'rival-vera'
        ? { ...ch, rivalProfile: { ...ch.rivalProfile!, resources: 10 } }
        : ch,
    ),
  };
  const veraPowerBefore = drained.characters.find((x) => x.id === 'rival-vera')!.powerRating;
  const blockedTrain = evolvePersistentRivals(drained, { forceOneRivalId: 'rival-vera', forceAction: 'entrenamiento', random: rng });
  const veraAfter = blockedTrain.chronicle.characters.find((x) => x.id === 'rival-vera')!;
  assert.equal(veraAfter.powerRating, veraPowerBefore, 'Sin recursos no debe subir poder automáticamente');
  assert.equal(veraAfter.rivalProfile!.trajectory, 'estancado');

  // Crew recruitment adds a real companion
  const recruited = evolvePersistentRivals(c, { forceOneRivalId: 'rival-ren', forceAction: 'reclutamiento', random: rng });
  assert.ok(recruited.chronicle.characters.find((x) => x.id === 'rival-ren')!.rivalProfile!.crewMembers.length >= 1);
  c = recruited.chronicle;

  // Retirement works (no plot armor!)
  const retired = evolvePersistentRivals(c, { forceOneRivalId: 'rival-vera', forceAction: 'retiro', random: rng });
  assert.equal(retired.chronicle.characters.find((x) => x.id === 'rival-vera')!.rivalProfile!.trajectory, 'retirado');

  // Reunion context surfaces crew, win/loss record, and off-screen evolution history
  const reunion = buildRivalReunionContext(c.characters.find((x) => x.id === 'rival-ren')!);
  assert.ok(reunion.includes('Ren Colmillo'));
  assert.ok(reunion.includes('Evolución en separación'));
});

test('ritmo narrativo adaptativo: alterna exploración, conversación, sorpresa, combate y descanso con agencia intacta', () => {
  let c = makeRichWorld();
  const sequence: Array<Parameters<typeof evaluateNarrativePacing>[1]> = [
    'exploracion',
    'conversacion',
    'misterio',
    'sorpresa',
    'combate',
    'consecuencia',
    'descanso',
  ];

  const recommendations: string[] = [];
  for (const beat of sequence) {
    const pacing = evaluateNarrativePacing(c, beat);
    assert.notEqual(pacing.recommendedNextBeat, beat, `No debe recomendar repetir el mismo beat (${beat})`);
    recommendations.push(pacing.recommendedNextBeat);
    c = {
      ...c,
      worldDirector: {
        ...ensureDirectorState(c),
        pacingState: pacing,
      },
    };
  }

  // After combat it MUST steer to consecuencia, then calm/rest!
  assert.equal(recommendations[4], 'consecuencia');
  assert.ok(['descanso', 'conversacion', 'humor'].includes(recommendations[5]));

  // Prompt context enforces player agency & non-repetition
  const ctx = buildPacingPromptContext(c);
  assert.ok(ctx.includes('No decidas nunca lo que piensa, siente o dice el protagonista'));
  assert.ok(ctx.includes('RITMO NARRATIVO ADAPTATIVO'));
});
