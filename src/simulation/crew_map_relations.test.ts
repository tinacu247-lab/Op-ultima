import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoChronicle } from './seed';
import { migrateChronicle } from './migration';
import { ensureCrewProfiles, resolveCrewEvent, tickCrewAutonomy } from './crewSystem';
import { canFightLethally, getWorldAffinity } from './worldRelations';
import { claimIslandOpportunity, ensureIslandMap, rotateIslandMap } from './islandMap';
import { simulateWorldMonths } from './livingWorld';
import { STARTING_NPCS } from './world';
import { generateEncounter } from './encounters';
import { ISLANDS, findIsland } from './islands';
import type { CharacterSheet, Chronicle } from './types';

function makeCrewChronicle(): Chronicle {
  const base = migrateChronicle(createDemoChronicle());
  const mateA: CharacterSheet = {
    id: 'crew-kaito',
    name: 'Kaito Valen',
    role: 'Tripulación',
    isProtagonist: false,
    isCrewMember: true,
    crewRole: 'Espadachín',
    status: 'Vivo',
    birthYear: base.currentDate.year - 22,
    birthMonth: 3,
    origin: 'Loguetown',
    location: base.protagonist.location,
    occupation: 'Espadachín',
    bounty: 0,
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    hakiSummary: 'Sin despertar',
    discipline: 'Espadachín',
    biography: 'Ex-aprendiz de herrero que sueña con forjar su propia leyenda.',
    wantsConscious: 'Superar a los espadachines del East Blue.',
    trueNeed: 'Aprender a confiar en otros.',
    realObstacle: 'Su orgullo.',
    imaginedObstacle: 'Creer que depender de otros es debilidad.',
    strengths: ['Reflejos rápidos'],
    weaknesses: ['Impaciente'],
    limits: 'Aún no domina Haki.',
    signatureTechnique: 'Tajo de Hierro',
    relationships: [],
    arcNotes: [],
    hiddenAgenda: 'Busca una espada perdida.',
    powerRating: 28,
  };
  const mateB: CharacterSheet = {
    ...mateA,
    id: 'crew-mira',
    name: 'Mira Solis',
    crewRole: 'Navegante',
    occupation: 'Navegante',
    discipline: 'Navegante / Clima',
    wantsConscious: 'Cartografiar rutas peligrosas.',
    signatureTechnique: 'Golpe de Brisa',
    powerRating: 22,
  };
  return ensureCrewProfiles({
    ...base,
    characters: [...base.characters, mateA, mateB],
  });
}

test('tripulación autónoma: no arranca como mejores amigos instantáneos', () => {
  const c = makeCrewChronicle();
  const kaito = c.characters.find((x) => x.id === 'crew-kaito')!;
  const op = kaito.crewProfile?.crewOpinions['crew-mira'];
  assert.ok(op, 'Debe existir opinión interna hacia su compañera');
  assert.ok(op.score < 50, `No debe iniciar como mejor amigo instantáneo (score=${op.score})`);
});

test('tripulación autónoma: conversaciones, conflictos internos, amistades, propuestas, entrenamiento y aventuras individuales', () => {
  let c = makeCrewChronicle();
  const initialBerries = c.protagonist.berries;
  const initialOp = c.characters.find((x) => x.id === 'crew-kaito')!.crewProfile!.crewOpinions['crew-mira'].score;
  const initialPower = c.characters.find((x) => x.id === 'crew-kaito')!.powerRating ?? 0;
  const initialTraining = c.characters.find((x) => x.id === 'crew-kaito')!.crewProfile!.trainingLevel;

  // Conversación espontánea
  const conv = tickCrewAutonomy(c, { preferredKind: 'conversacion', random: () => 0.1 });
  assert.equal(conv.event?.kind, 'conversacion');
  c = conv.chronicle;

  // Discusión interna baja la opinión entre compañeros
  const disc = tickCrewAutonomy(c, { preferredKind: 'discusion_interna', random: () => 0.1 });
  assert.equal(disc.event?.kind, 'discusion_interna');
  const afterDiscOp = disc.chronicle.characters.find((x) => x.id === 'crew-kaito')!.crewProfile!.crewOpinions['crew-mira'].score;
  assert.ok(afterDiscOp < initialOp, 'Una discusión interna debe reducir la afinidad interna');
  c = disc.chronicle;

  // Amistad sube la afinidad de forma natural
  const friend = tickCrewAutonomy(c, { preferredKind: 'amistad', random: () => 0.1 });
  assert.equal(friend.event?.kind, 'amistad');
  const afterFriendOp = friend.chronicle.characters.find((x) => x.id === 'crew-kaito')!.crewProfile!.crewOpinions['crew-mira'].score;
  assert.ok(afterFriendOp > afterDiscOp, 'Un momento de amistad debe mejorar la afinidad');
  c = friend.chronicle;

  // Propuesta de viaje sugiere una isla real y puede resolverse
  const trip = tickCrewAutonomy(c, { preferredKind: 'propuesta_viaje', random: () => 0.1 });
  assert.equal(trip.event?.kind, 'propuesta_viaje');
  assert.ok(trip.event?.suggestedIsland && ISLANDS.some((i) => i.name === trip.event!.suggestedIsland));
  c = resolveCrewEvent(trip.chronicle, trip.event!.id);
  assert.equal(c.worldDirector?.crewEvents?.find((e) => e.id === trip.event!.id)?.resolved, true);

  // Entrenamiento aumenta trainingLevel y powerRating
  const train = tickCrewAutonomy(c, { preferredKind: 'entrenamiento', random: () => 0.1 });
  assert.equal(train.event?.kind, 'entrenamiento');
  const trained = train.chronicle.characters.find((x) => x.id === 'crew-kaito')!;
  assert.ok(trained.crewProfile!.trainingLevel > initialTraining);
  assert.ok((trained.powerRating ?? 0) > initialPower);
  c = train.chronicle;

  // Aventura individual descubre info/Berries y guarda memoria
  const solo = tickCrewAutonomy(c, { preferredKind: 'aventura_individual', random: () => 0.1 });
  assert.equal(solo.event?.kind, 'aventura_individual');
  assert.ok(solo.chronicle.protagonist.berries > initialBerries);
  const afterSolo = solo.chronicle.characters.find((x) => x.id === 'crew-kaito')!;
  assert.ok((afterSolo.memories ?? []).some((m) => m.note.includes('Aventura individual')));
});

test('realismo de relaciones: Luffy nunca mata a Shanks ni Ace a Barbablanca, y aliados dinámicos se respetan', () => {
  const c = migrateChronicle(createDemoChronicle());
  const luffy = c.characters.find((x) => x.name.toLowerCase().includes('luffy'))!;
  const shanks = c.characters.find((x) => x.name.toLowerCase().includes('shanks'))!;
  const ace = c.characters.find((x) => x.name.toLowerCase().includes('ace'))!;
  const wb = c.characters.find((x) => /barbablanca|whitebeard/i.test(x.name));

  assert.equal(canFightLethally(c, luffy, shanks), false);
  assert.ok(getWorldAffinity(c, luffy, shanks) >= 90);
  assert.equal(canFightLethally(c, luffy, ace), false);
  if (wb) {
    assert.equal(canFightLethally(c, ace, wb), false);
  }

  // Dynamic bond >= 45 also prevents lethal fight
  const a: CharacterSheet = {
    ...luffy,
    id: 'orig-a',
    name: 'Capitana Sera',
    isProtagonist: false,
    isCanon: false,
    relationships: [{ targetId: 'orig-b', targetName: 'Bram', label: 'Aliado', score: 52, history: [] }],
  };
  const b: CharacterSheet = { ...a, id: 'orig-b', name: 'Bram', relationships: [] };
  assert.equal(canFightLethally(c, a, b), false);

  // Even across simulated months with forced major events, Shanks never dies at Luffy's hands
  let sim = {
    ...c,
    characters: c.characters.map((ch) =>
      ch.id === luffy.id ? { ...ch, isProtagonist: false, powerRating: 90 } : ch,
    ),
  };
  let seed = 0.23;
  const rng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  sim = simulateWorldMonths(sim, 6, STARTING_NPCS, rng, { forceMajorEvent: true }).chronicle;
  const impossibleEvent = (sim.worldEvents ?? []).find(
    (e) => /mata a.*shanks/i.test(e.title) && /luffy/i.test(e.title),
  );
  assert.equal(impossibleEvent, undefined, 'Luffy jamás debe matar a Shanks en simulación mundial');

  // Canon encounter between Luffy and Shanks is friendly and does not force lethal combat
  const luffyHero = {
    ...c,
    protagonist: { ...c.protagonist, location: 'Loguetown' },
    characters: c.characters.map((ch) =>
      ch.id === luffy.id
        ? { ...ch, isProtagonist: true, location: 'Loguetown' }
        : ch.id === shanks.id
          ? { ...ch, isProtagonist: false, location: 'Loguetown' }
          : { ...ch, isProtagonist: false, location: 'Dressrosa' },
    ),
  };
  const enc = generateEncounter(luffyHero, { preferredType: 'canon', random: () => 0.1 });
  if (enc && enc.actorNames.some((n) => n.toLowerCase().includes('shanks'))) {
    assert.equal(enc.stance, 'amistoso');
    const challengeOpt = enc.options.find((o) => o.id === 'opt-challenge');
    assert.equal(challengeOpt?.triggersCombat, false);
  }
});

test('mapa vivo de islas: calor sincronizado, rotación sin repetición inmediata y reclamo real de oportunidad', () => {
  let c = migrateChronicle(createDemoChronicle());
  c = { ...c, protagonist: { ...c.protagonist, location: 'Loguetown' } };
  const heroIsland = findIsland(c.protagonist.location)!.name;
  c = {
    ...c,
    worldDirector: {
      ...c.worldDirector!,
      islandHeat: 74,
    },
  };

  c = ensureIslandMap(c, () => 0.2);
  const map = c.worldDirector!.islandMap!;
  assert.equal(Object.keys(map).length, ISLANDS.length);
  assert.equal(map[heroIsland].heat, 74);
  assert.equal(map[heroIsland].dangerLevel, 'Zona Roja');

  const prevKind = map[heroIsland].opportunity.kind;
  const prevDays = map[heroIsland].opportunity.daysLeft;

  // Advancing 1 day decrements daysLeft
  const dayLater = rotateIslandMap(c, 1, () => 0.4, false);
  assert.ok(dayLater.worldDirector!.islandMap![heroIsland].opportunity.daysLeft < prevDays);

  // Forced rotation picks a DIFFERENT opportunity kind
  const rotated = rotateIslandMap(dayLater, 3, () => 0.6, true);
  assert.notEqual(rotated.worldDirector!.islandMap![heroIsland].opportunity.kind, prevKind);

  // Claiming on current island works once and awards real state change
  const beforeBerries = rotated.protagonist.berries;
  const beforeAttrs = JSON.stringify(rotated.protagonist.attributes);
  const claimed = claimIslandOpportunity(rotated, heroIsland);
  assert.equal(claimed.ok, true);
  assert.equal(claimed.chronicle.worldDirector!.islandMap![heroIsland].opportunity.completed, true);
  assert.ok(
    claimed.chronicle.protagonist.berries > beforeBerries ||
      JSON.stringify(claimed.chronicle.protagonist.attributes) !== beforeAttrs ||
      (claimed.chronicle.discovered ?? []).length > (rotated.discovered ?? []).length,
    'Reclamar oportunidad debe otorgar recompensa real',
  );

  // Cannot claim twice
  const second = claimIslandOpportunity(claimed.chronicle, heroIsland);
  assert.equal(second.ok, false);

  // Cannot claim remote island without sailing there
  const remote = ISLANDS.find((i) => i.name !== heroIsland)!.name;
  const offIsland = claimIslandOpportunity(rotated, remote);
  assert.equal(offIsland.ok, false);
});
