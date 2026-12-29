import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemoChronicle } from './seed';
import { applyTurnUpdate, getPowerTierLabel } from './engine';
import { canFightLethally } from './worldRelations';
import { simulateWorldMonths } from './livingWorld';
import { STARTING_NPCS } from './world';
import { ensureCrewProfiles, tickCrewAutonomy } from './crewSystem';
import { ensureRivalProfiles, evolvePersistentRivals } from './rivals';
import {
  maybeScheduleMarineExecution,
  resolveExecutionIntervention,
  tickExecutions,
} from './executions';
import { isAdultCharacter, performRomanceAction } from './romance';
import type { CharacterSheet, Chronicle } from './types';

function makeNpc(overrides: Partial<CharacterSheet>): CharacterSheet {
  return {
    id: overrides.id ?? 'npc-test',
    name: overrides.name ?? 'Pirata Test',
    role: overrides.role ?? 'Aliado',
    isProtagonist: false,
    isCrewMember: overrides.isCrewMember ?? false,
    status: overrides.status ?? 'Vivo',
    birthYear: overrides.birthYear ?? 1500,
    birthMonth: overrides.birthMonth ?? 1,
    origin: 'Grand Line',
    location: 'Water 7',
    occupation: 'Pirata',
    bounty: overrides.bounty ?? 50_000_000,
    wantedStatus: 'Vivo o Muerto',
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    hakiSummary: 'Básico',
    discipline: 'Espadachín',
    biography: 'Bio',
    wantsConscious: 'Libertad',
    trueNeed: 'Familia',
    realObstacle: 'Marina',
    imaginedObstacle: 'Duda',
    strengths: [],
    weaknesses: [],
    limits: 'Ninguno',
    signatureTechnique: 'Corte',
    relationships: [],
    arcNotes: [],
    hiddenAgenda: '',
    ...overrides,
  };
}

test('canon ally & family graph blocks absurd lethal fights (Luffy/Dragon, Ace/Hancock, Law/Luffy)', () => {
  const c = createDemoChronicle();
  const luffy = makeNpc({ id: 'canon-luffy', name: 'Monkey D. Luffy', isYonko: true });
  const dragon = makeNpc({ id: 'canon-dragon', name: 'Monkey D. Dragon' });
  const garp = makeNpc({ id: 'canon-garp', name: 'Monkey D. Garp', role: 'Marina / Gobierno' });
  const ace = makeNpc({ id: 'canon-ace', name: 'Portgas D. Ace' });
  const sabo = makeNpc({ id: 'canon-sabo', name: 'Sabo' });
  const hancock = makeNpc({ id: 'canon-hancock', name: 'Boa Hancock' });
  const law = makeNpc({ id: 'canon-law', name: 'Trafalgar D. Water Law' });

  assert.equal(canFightLethally(c, luffy, dragon), false);
  assert.equal(canFightLethally(c, garp, dragon), false);
  assert.equal(canFightLethally(c, ace, hancock), false);
  assert.equal(canFightLethally(c, sabo, hancock), false);
  assert.equal(canFightLethally(c, law, luffy), false);
  assert.equal(canFightLethally(c, luffy, hancock), false);

  // An unrelated enemy can still fight lethally
  const enemy = makeNpc({ id: 'enemy-akainu', name: 'Sakazuki', role: 'Marina / Gobierno' });
  assert.equal(canFightLethally(c, luffy, enemy), true);
});

test('livingWorld keeps heavyweight Yonko deaths rare and never lets Ace kill Hancock', () => {
  let c: Chronicle = createDemoChronicle();
  c = {
    ...c,
    characters: [
      ...c.characters,
      makeNpc({ id: 'canon-ace', name: 'Portgas D. Ace', powerRating: 92, isYonko: true }),
      makeNpc({ id: 'canon-hancock', name: 'Boa Hancock', powerRating: 85, isYonko: true }),
      makeNpc({ id: 'canon-kaido', name: 'Kaido', powerRating: 98, isYonko: true }),
      makeNpc({ id: 'canon-shanks', name: 'Shanks', powerRating: 98, isYonko: true }),
    ],
  };

  let seed = 13;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const sim = simulateWorldMonths(c, 24, STARTING_NPCS, rng);
  const deaths = sim.chronicle.characters.filter(
    (ch) => ch.isYonko && ch.status === 'Fallecido',
  );
  // Over 24 months, heavyweight deaths must be very rare (at most 1 here with seeded rng)
  assert.ok(deaths.length <= 1, `Demasiadas muertes Yonko en 24 meses: ${deaths.length}`);
  // Ace and Hancock must both remain alive (never fight lethally)
  assert.equal(sim.chronicle.characters.find((ch) => ch.id === 'canon-ace')?.status, 'Vivo');
  assert.equal(sim.chronicle.characters.find((ch) => ch.id === 'canon-hancock')?.status, 'Vivo');
});

test('strength progression is uncapped across protagonist, rivals, and crew', () => {
  const base = createDemoChronicle();
  const boosted = applyTurnUpdate(
    base,
    {
      sceneTitle: 'Trascendencia',
      sceneType: 'Entrenamiento',
      location: 'Elbaf',
      narrative: ['Tu cuerpo y voluntad superan todo límite conocido.'],
      directorNote: { focus: 'Poder', tension: 'Alta', stakes: 'Era' },
      consequencesShown: ['Límite superado'],
      eventTitle: 'Superación',
      eventSummary: 'El protagonista rompe el techo tradicional.',
      presentCharacterIds: ['char-pc'],
      choices: [],
      protagonistDelta: {
        setAttributes: { fuerza: 125 },
      },
    },
    { advanceMonths: 0, playerAction: 'Entrenar sin límites', godMode: true, turnId: 'uncapped-1' },
  );

  // Also verify normal (non-God Mode) progression can exceed the old 20 ceiling
  const highVol = {
    ...boosted,
    protagonist: {
      ...boosted.protagonist,
      attributes: { ...boosted.protagonist.attributes, voluntad: 20 },
    },
  };
  const normalPast20 = applyTurnUpdate(
    highVol,
    {
      sceneTitle: 'Voluntad inquebrantable',
      sceneType: 'Entrenamiento',
      location: 'Elbaf',
      narrative: ['Superas el límite antiguo entrenando.'],
      directorNote: { focus: 'Voluntad', tension: 'Media', stakes: 'Crecimiento' },
      consequencesShown: ['Voluntad > 20'],
      eventTitle: 'Avance',
      eventSummary: 'La voluntad supera 20.',
      presentCharacterIds: ['char-pc'],
      choices: [],
      protagonistDelta: {
        attributeChanges: { voluntad: 1 },
      },
    },
    { advanceMonths: 1, playerAction: 'Entrenar voluntad', turnId: 'uncapped-2' },
  );

  assert.equal(boosted.protagonist.attributes.fuerza, 125);
  assert.ok(normalPast20.protagonist.attributes.voluntad > 20);
  assert.equal(getPowerTierLabel(125), 'Cumbre de la Era');
  assert.equal(getPowerTierLabel(160), 'Trascendente (Mítico)');

  // Rival power rating grows beyond 94
  let withRival: Chronicle = {
    ...base,
    characters: [
      ...base.characters,
      makeNpc({ id: 'riv-1', name: 'Kidd Test', role: 'Rival', powerRating: 95, bounty: 900_000_000 }),
    ],
  };
  withRival = ensureRivalProfiles(withRival);
  const evo = evolvePersistentRivals(withRival, { daysElapsed: 14, forceOneRivalId: 'riv-1', random: () => 0.1 });
  const rivalAfter = evo.chronicle.characters.find((ch) => ch.id === 'riv-1');
  assert.ok((rivalAfter?.powerRating ?? 0) >= 95);

  // Crew training grows beyond 100 and powerRating beyond 98
  let withCrew: Chronicle = {
    ...base,
    characters: [
      ...base.characters,
      makeNpc({ id: 'crew-1', name: 'Zoro Test', role: 'Tripulación', isCrewMember: true, powerRating: 99 }),
    ],
  };
  withCrew = ensureCrewProfiles(withCrew);
  const crewChar = withCrew.characters.find((ch) => ch.id === 'crew-1')!;
  crewChar.crewProfile!.trainingLevel = 102;
  const crewTick = tickCrewAutonomy(withCrew, { daysElapsed: 10, force: true, random: () => 0.52 });
  const crewAfter = crewTick.chronicle.characters.find((ch) => ch.id === 'crew-1')!;
  assert.ok((crewAfter.crewProfile?.trainingLevel ?? 0) >= 102);
  assert.ok((crewAfter.powerRating ?? 0) >= 99);
});

test('Marine captures & public executions support countdown, execution/escape, and player rescue', () => {
  let c: Chronicle = createDemoChronicle();
  const target = makeNpc({
    id: 'pirate-strong',
    name: 'Bartholomew K. Test',
    role: 'Rival',
    bounty: 350_000_000,
    powerRating: 78,
  });
  const marine = makeNpc({
    id: 'marine-adm',
    name: 'Almirante Kizaru Test',
    role: 'Marina / Gobierno',
    bounty: 0,
    powerRating: 94,
  });
  c = { ...c, characters: [...c.characters, target, marine] };

  const sched = maybeScheduleMarineExecution(c, { force: true, forcePrisonerId: target.id, random: () => 0.3 });
  assert.ok(sched.execution);
  assert.equal(sched.execution.prisonerId, target.id);
  assert.equal(sched.execution.status, 'programada');
  assert.equal(sched.chronicle.characters.find((ch) => ch.id === target.id)?.status, 'Capturado');

  // Test ignoring to execution outcome
  const executed = tickExecutions(sched.chronicle, sched.execution.daysLeft, () => 0.99);
  assert.equal(
    executed.worldDirector?.executions?.find((e) => e.id === sched.execution!.id)?.status,
    'ejecutado',
  );
  assert.equal(executed.characters.find((ch) => ch.id === target.id)?.status, 'Fallecido');

  // Test escape outcome
  const escaped = tickExecutions(sched.chronicle, sched.execution.daysLeft, () => 0.05);
  assert.equal(
    escaped.worldDirector?.executions?.find((e) => e.id === sched.execution!.id)?.status,
    'fuga',
  );
  assert.equal(escaped.characters.find((ch) => ch.id === target.id)?.status, 'Vivo');

  // Test player rescue intervention
  const heroBountyBefore = sched.chronicle.protagonist.bounty;
  const rescued = resolveExecutionIntervention(sched.chronicle, sched.execution.id, 'rescatar');
  assert.equal(rescued.ok, true);
  assert.equal(rescued.chronicle.characters.find((ch) => ch.id === target.id)?.status, 'Vivo');
  assert.ok(rescued.chronicle.protagonist.bounty > heroBountyBefore);
  const heroAfter = rescued.chronicle.characters.find((ch) => ch.isProtagonist)!;
  const bond = heroAfter.relationships.find((r) => r.targetId === target.id);
  assert.equal(bond?.label, 'Deuda de vida');
});

test('romance system enforces adult guard, stage gates, and full progression to matrimonio', () => {
  let c: Chronicle = createDemoChronicle();
  const minor = makeNpc({
    id: 'npc-minor',
    name: 'Grumete Menor',
    birthYear: c.currentDate.year - 15,
    birthMonth: c.currentDate.month,
  });
  const adult = makeNpc({
    id: 'npc-adult',
    name: 'Capitana Elena',
    birthYear: c.currentDate.year - 24,
    birthMonth: 1,
    isCrewMember: true,
  });
  c = ensureCrewProfiles({ ...c, characters: [...c.characters, minor, adult] });

  // Demo protagonist is 17: adult guard blocks romance for minors too
  assert.equal(performRomanceAction(c, adult.id, 'cita').ok, false);

  // Set protagonist age to 21 so adult-to-adult romance proceeds normally
  c = {
    ...c,
    characters: c.characters.map((ch) =>
      ch.isProtagonist ? { ...ch, birthYear: c.currentDate.year - 21, birthMonth: 1 } : ch,
    ),
  };

  assert.equal(isAdultCharacter(minor, c), false);
  const minorBlocked = performRomanceAction(c, minor.id, 'cita');
  assert.equal(minorBlocked.ok, false);

  // Stage gates block premature kiss/intimacy/promise
  assert.equal(performRomanceAction(c, adult.id, 'beso').ok, false);
  assert.equal(performRomanceAction(c, adult.id, 'intimidad').ok, false);
  assert.equal(performRomanceAction(c, adult.id, 'promesa').ok, false);

  // Organic progression
  let r = performRomanceAction(c, adult.id, 'cita'); // 14
  assert.equal(r.ok, true);
  r = performRomanceAction(r.chronicle, adult.id, 'confesion'); // 32
  assert.equal(r.ok, true);
  r = performRomanceAction(r.chronicle, adult.id, 'beso'); // 48
  assert.equal(r.ok, true);
  r = performRomanceAction(r.chronicle, adult.id, 'intimidad'); // 68
  assert.equal(r.ok, true);
  r = performRomanceAction(r.chronicle, adult.id, 'promesa'); // 86
  assert.equal(r.ok, true);
  r = performRomanceAction(r.chronicle, adult.id, 'cita'); // 100 -> matrimonio
  assert.equal(r.ok, true);

  const finalAdult = r.chronicle.characters.find((ch) => ch.id === adult.id)!;
  assert.equal(finalAdult.romance?.stage, 'matrimonio');
  assert.equal(finalAdult.romance?.kissesCount, 1);
  assert.equal(finalAdult.romance?.intimateMomentsCount, 1);
  assert.ok((finalAdult.romance?.history.length ?? 0) >= 6);
  assert.ok((finalAdult.memories?.length ?? 0) >= 6);
});

test('Haki and Devil Fruit mastery exceed 100% with uncapped bonuses and rich tiers', async () => {
  const {
    getFruitTierLabel,
    getHakiTierLabel,
    getMasteryBonus,
    getUnlockedSkillMilestones,
  } = await import('./engine');
  const base = createDemoChronicle();
  const ascended = applyTurnUpdate(
    base,
    {
      sceneTitle: 'Más allá del límite',
      sceneType: 'Clímax',
      location: 'Nuevo Mundo',
      narrative: ['Tu voluntad parte el cielo por la mitad.'],
      directorNote: { focus: 'Ascenso', tension: 'Alta', stakes: 'Era' },
      consequencesShown: ['Haki > 100'],
      eventTitle: 'Ruptura de límites',
      eventSummary: 'Dominio más allá del 100%.',
      presentCharacterIds: ['char-pc'],
      choices: [],
      protagonistDelta: {
        devilFruitChanges: {
          hasFruit: true,
          name: 'Ope Ope no Mi',
          type: 'Paramecia',
          setMastery: 165,
          awakened: true,
        },
        hakiChanges: {
          kenbunshokuDelta: 145,
          busoshokuDelta: 185,
          haoshoku: true,
          haoshokuLevelDelta: 155,
          futureSight: true,
          emission: true,
          internalDestruction: true,
          haoshokuCoating: true,
        },
      },
    },
    { advanceMonths: 0, playerAction: 'GOD MODE: romper límites', godMode: true, turnId: 'haki-uncap-1' },
  );

  assert.equal(ascended.protagonist.devilFruit.mastery, 165);
  assert.ok(ascended.protagonist.haki.kenbunshoku >= 145);
  assert.ok(ascended.protagonist.haki.busoshoku >= 185);
  assert.ok(ascended.protagonist.haki.haoshokuLevel >= 155);
  assert.equal(getHakiTierLabel(ascended.protagonist.haki.busoshoku, 'arm'), 'Escisión de Cielos');
  assert.equal(getFruitTierLabel(ascended.protagonist.devilFruit.mastery, true), 'Dominio Trascendente');
  assert.ok(getMasteryBonus(ascended.protagonist.haki, ascended.protagonist.devilFruit) >= 10);
  const milestones = getUnlockedSkillMilestones(ascended.protagonist.haki, ascended.protagonist.devilFruit);
  assert.ok(milestones.some((m) => m.name === 'Cielo dividido'));
});

test('protagonist can be promoted to Yonko and appears in yonkoSeats and World Newspaper', async () => {
  const {
    ensureLivingWorldRoster,
    isEligibleForYonko,
    promoteCharacterToYonko,
  } = await import('./livingWorld');

  let c: Chronicle = createDemoChronicle();
  c = {
    ...c,
    protagonist: { ...c.protagonist, bounty: 2_000_000_000 },
    characters: c.characters.map((ch) =>
      ch.isProtagonist ? { ...ch, name: 'Anuel', bounty: 2_000_000_000, powerRating: 110 } : ch,
    ),
  };
  const hero = c.characters.find((ch) => ch.isProtagonist)!;
  assert.equal(isEligibleForYonko(c, hero.id), true);

  const promo = promoteCharacterToYonko(c, hero.id);
  assert.equal(promo.ok, true);
  assert.equal(promo.chronicle.yonkoSeats?.includes(hero.id), true);
  assert.equal(promo.chronicle.characters.find((ch) => ch.isProtagonist)?.isYonko, true);
  assert.ok(
    (promo.chronicle.newspaperArticles ?? []).some((a) =>
      a.headline.includes('Anuel') && /Emperador|Yonko/i.test(a.headline),
    ),
  );

  // Stays Yonko after ensureLivingWorldRoster reload hydration
  const reloaded = ensureLivingWorldRoster(promo.chronicle, STARTING_NPCS);
  assert.equal(reloaded.yonkoSeats?.includes(hero.id), true);
  assert.equal(reloaded.characters.find((ch) => ch.isProtagonist)?.isYonko, true);
});

test('Nico Robin romance produces distinct personality-driven vignettes', () => {
  let c: Chronicle = createDemoChronicle();
  const robin = makeNpc({
    id: 'canon-robin',
    name: 'Nico Robin',
    birthYear: c.currentDate.year - 28,
    birthMonth: 2,
    isCrewMember: true,
  });
  c = {
    ...c,
    characters: [
      ...c.characters.map((ch) =>
        ch.isProtagonist ? { ...ch, name: 'Anuel', birthYear: c.currentDate.year - 24, birthMonth: 1 } : ch,
      ),
      robin,
    ],
  };

  let r = performRomanceAction(c, robin.id, 'cita');
  assert.equal(r.ok, true);
  assert.ok(r.vignette?.paragraphs.join(' ').toLowerCase().includes('café'));
  r = performRomanceAction(r.chronicle, robin.id, 'confesion');
  r = performRomanceAction(r.chronicle, robin.id, 'beso');
  r = performRomanceAction(r.chronicle, robin.id, 'intimidad');
  assert.equal(r.ok, true);
  assert.equal(r.vignette?.title, 'A puerta cerrada con la arqueóloga');
  assert.ok(r.vignette?.paragraphs.join(' ').includes('Anuel'));
  assert.ok(
    r.chronicle.characters.find((ch) => ch.id === robin.id)?.romance?.lastVignette?.title ===
      'A puerta cerrada con la arqueóloga',
  );
});
