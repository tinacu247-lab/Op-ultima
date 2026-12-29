import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTurnUpdate,
  calculateAge,
  createChronicleFromDraft,
  formatBerries,
  formatBounty,
  getHakiSummary,
  getProgressionCaps,
  rollCheck,
} from './engine';
import {
  buildSmartFollowUpQuestions,
  createEmptyCharacterDraft,
} from './characterCreation';
import { createDemoChronicle } from './seed';
import { parseAndValidateTurnJson } from './turnSchema';
import { runTurnGenerationPipeline } from '../../server/turnGenerator';
import type { GoogleGenAI } from '@google/genai';

test('formatBerries and formatBounty render cleanly', () => {
  assert.equal(formatBerries(28500), '28.500 ₿');
  assert.equal(formatBounty(0), 'Sin recompensa');
  assert.equal(formatBounty(30000000), '30.000.000 ₿');
});

test('calculateAge handles birth month accurately', () => {
  assert.equal(calculateAge(1505, 5, 1522, 1), 16);
  assert.equal(calculateAge(1505, 5, 1522, 5), 17);
});

test('progression caps scale by powerProgression and time elapsed', () => {
  const slow = getProgressionCaps('lenta', 0, 'Entrenamiento');
  const prodigy = getProgressionCaps('prodigio', 6, 'Elipsis');
  assert.ok(prodigy.maxHakiDelta > slow.maxHakiDelta);
  assert.ok(prodigy.maxFruitMasteryDelta > slow.maxFruitMasteryDelta);
});

test('rollCheck computes deterministic tiers', () => {
  const crit = rollCheck({
    attribute: 'voluntad',
    attributeValue: 14,
    masteryBonus: 2,
    difficulty: 14,
    context: 'Choque de Haki',
    rng: () => 0.99, // die = 20
  });
  assert.equal(crit.tier, 'Crítico legendario');
});

test('applyTurnUpdate updates Berries, bounty, Devil Fruit and Haki safely', () => {
  const base = createDemoChronicle();
  const next = applyTurnUpdate(
    base,
    {
      sceneTitle: 'Bautismo en alta mar',
      sceneType: 'Combate',
      sceneFormat: 'combate_tactico',
      location: 'Arrecife sur',
      narrative: ['El mar ruge bajo las tablas mientras desvías el golpe de Bram.'],
      directorNote: { focus: 'Primer duelo', tension: 'Alta', stakes: 'El taller naval' },
      consequencesShown: ['Bram retrocede'],
      eventTitle: 'Choque en el arrecife',
      eventSummary: 'Mateo logró repeler a Bram.',
      presentCharacterIds: ['char-pc', 'char-bram'],
      choices: [
        {
          id: 'c1',
          label: 'Seguir investigando',
          intent: 'Exploración',
          risk: 'Bajo',
          advanceMonths: 0,
          requiresRoll: false,
        },
      ],
      protagonistDelta: {
        berriesDelta: 15000,
        bountyDelta: 5000000,
        hakiChanges: { kenbunshokuDelta: 20, busoshokuDelta: 15 },
        techniqueAdd: ['Estocada de marea'],
      },
    },
    { advanceMonths: 0, playerAction: 'Pelear', turnId: 'op-t1' },
  );

  assert.equal(next.protagonist.berries, base.protagonist.berries + 15000);
  assert.equal(next.protagonist.bounty, 5000000);
  assert.equal(next.protagonist.wantedStatus, 'Vivo o Muerto');
  assert.ok(next.protagonist.haki.kenbunshoku <= 5); // capped without God Mode
  assert.ok(next.protagonist.techniques.includes('Estocada de marea'));

  // Idempotency guard: re-applying same turnId does not duplicate rewards
  const replayed = applyTurnUpdate(
    next,
    {
      sceneTitle: 'Dup',
      sceneType: 'Combate',
      location: 'Arrecife sur',
      narrative: ['Dup'],
      directorNote: { focus: '', tension: '', stakes: '' },
      consequencesShown: [],
      eventTitle: 'Dup',
      eventSummary: 'Dup',
      presentCharacterIds: ['char-pc'],
      choices: [],
      protagonistDelta: { berriesDelta: 99999 },
    },
    { advanceMonths: 0, playerAction: 'Dup', turnId: 'op-t1' },
  );
  assert.equal(replayed.protagonist.berries, next.protagonist.berries);
});

test('God Mode authority order bypasses caps and grants Devil Fruit + bounty + Conqueror Haki', () => {
  const base = createDemoChronicle();
  const next = applyTurnUpdate(
    base,
    {
      isAuthorityOrder: true,
      sceneTitle: 'Despertar del Rey',
      sceneType: 'Clímax',
      location: 'Villa Foosha',
      narrative: ['Una voluntad abrumadora cubre toda la bahía.'],
      directorNote: { focus: 'God Mode', tension: 'Alta', stakes: 'Destino' },
      consequencesShown: ['Nueva era'],
      eventTitle: 'Orden de autoridad',
      eventSummary: 'Mateo obtuvo una Logia y recompensa.',
      presentCharacterIds: ['char-pc'],
      choices: [],
      protagonistDelta: {
        setBounty: 120000000,
        alias: 'Carta del Norte',
        devilFruitChanges: {
          hasFruit: true,
          name: 'Mera Mera no Mi',
          type: 'Logia',
          setMastery: 85,
          awakened: true,
        },
        hakiChanges: {
          haoshoku: true,
          haoshokuLevelDelta: 75,
          haoshokuCoating: true,
        },
      },
      setRuleOverrides: { canonMode: 'universo_alternativo' },
    },
    { advanceMonths: 0, playerAction: 'GOD MODE: dame la Mera Mera', godMode: true, turnId: 'op-god-1' },
  );

  assert.equal(next.protagonist.bounty, 120000000);
  assert.equal(next.protagonist.alias, 'Carta del Norte');
  assert.equal(next.protagonist.devilFruit.name, 'Mera Mera no Mi');
  assert.equal(next.protagonist.devilFruit.type, 'Logia');
  assert.equal(next.protagonist.devilFruit.awakened, true);
  assert.equal(next.protagonist.haki.haoshoku, true);
  assert.equal(next.protagonist.haki.haoshokuCoating, true);
  assert.ok(getHakiSummary(next.protagonist.haki).includes('Rey'));
  assert.equal(next.rules.canonMode, 'universo_alternativo');
});

test('parseAndValidateTurnJson strictly rejects unquoted keys and recovers cleanly', async () => {
  const broken = '{ sceneTitle: "Bad", }';
  const parsed = parseAndValidateTurnJson(broken);
  assert.equal(parsed.ok, false);
  if (!parsed.ok) {
    assert.equal(parsed.stage, 'json_parse');
  }

  let calls = 0;
  const result = await runTurnGenerationPipeline({
    ai: {} as GoogleGenAI,
    turnId: 'op-rec-1',
    prompt: 'ctx',
    systemInstruction: 'sys',
    thinkingLevel: 'minimal',
    rawGenerator: async () => {
      calls += 1;
      if (calls === 1) {
        return {
          rawText: broken,
          generationConfig: {
            model: 'test-model',
            thinkingLevel: 'minimal',
            store: false,
            responseFormat: { type: 'text', mime_type: 'application/json', hasSchema: true },
          },
        };
      }
      return {
        rawText: JSON.stringify({
          sceneTitle: 'Recuperada',
          sceneType: 'Social',
          location: 'Villa Foosha',
          narrative: ['Todo vuelve a encajar sobre las tablas del muelle.'],
          directorNote: { focus: 'A', tension: 'B', stakes: 'C' },
          consequencesShown: ['OK'],
          eventTitle: 'Evento',
          eventSummary: 'Resumen',
          presentCharacterIds: ['char-pc'],
          choices: [
            {
              id: 'c1',
              label: 'Avanzar',
              intent: 'Social',
              risk: 'Bajo',
              advanceMonths: 0,
              requiresRoll: false,
            },
          ],
        }),
        generationConfig: {
          model: 'test-model',
          thinkingLevel: 'minimal',
          store: false,
          responseFormat: { type: 'text', mime_type: 'application/json', hasSchema: true },
        },
      };
    },
  });

  assert.equal(result.ok, true);
  assert.equal(calls, 2);
});

test('Module 14: buildSmartFollowUpQuestions adapts to Shanks tie and skips unchosen fruit/Haki', () => {
  const draft = createEmptyCharacterDraft();
  draft.name = 'Kai';
  draft.parents = 'Shanks';
  draft.devilFruitChoice = 'ninguna';
  draft.kenbunshokuLevel = 0;
  draft.busoshokuLevel = 0;
  draft.haoshokuChoice = 'no';
  draft.canonRelationships = [
    {
      canonId: 'shanks',
      canonName: 'Shanks',
      relationKind: 'familiares',
      customRelation: 'Hijo',
      knowsPersonally: true,
      details: 'Vínculo mantenido en secreto',
    },
  ];

  const questions = buildSmartFollowUpQuestions(draft);
  const allText = questions.map((q) => `${q.contextTag} ${q.question}`).join(' ');
  assert.ok(allText.includes('Benn Beckman') || allText.includes('Piratas del Pelirrojo'));
  assert.ok(/público|secreto/i.test(allText));
  assert.ok(!/cómo obtuviste tu fruta/i.test(allText));
  assert.ok(!/maestro.*haki/i.test(allText));
});

test('Module 14: createChronicleFromDraft respects post-timeskip canon ages and zero invented powers', () => {
  const draft = createEmptyCharacterDraft();
  draft.name = 'Riku';
  draft.age = 20;
  draft.birthplace = 'Isla Dawn';
  draft.origin = 'Villa Foosha';
  draft.parents = 'Carpinteros locales';
  draft.wantsConscious = 'Cartografiar el Grand Line';
  draft.personality = 'Sereno y terco';
  draft.motivation = 'Descubrir rutas perdidas';
  draft.moralRedLines = 'Nunca abandonar a un herido';
  draft.affiliation = 'Independiente';
  draft.companionSetup = 'solo';
  draft.eraId = 'post_timeskip';
  draft.eraLabel = 'Después del salto temporal';
  draft.startYear = 1524;
  draft.startMonth = 9;
  draft.canonMode = 'canon_estricto';
  draft.devilFruitChoice = 'ninguna';
  draft.hasDevilFruit = false;
  draft.kenbunshokuLevel = 0;
  draft.busoshokuLevel = 0;
  draft.haoshokuChoice = 'no';
  draft.canonRelationships = [
    {
      canonId: 'luffy',
      canonName: 'Monkey D. Luffy',
      relationKind: 'amigos',
      customRelation: '',
      knowsPersonally: true,
      details: 'Se conocieron de niños',
    },
    {
      canonId: 'ace',
      canonName: 'Portgas D. Ace',
      relationKind: 'deuda_historia',
      customRelation: '',
      knowsPersonally: true,
      details: 'Deuda pendiente en alta mar',
    },
  ];

  const chronicle = createChronicleFromDraft(draft);
  assert.equal(chronicle.protagonist.devilFruit.hasFruit, false);
  assert.equal(chronicle.protagonist.devilFruit.name, '');
  assert.equal(chronicle.protagonist.haki.kenbunshoku, 0);
  assert.equal(chronicle.protagonist.haki.busoshoku, 0);
  assert.equal(chronicle.protagonist.haki.haoshoku, false);
  assert.equal(chronicle.characters.length, 3); // PC + Luffy + Ace only
  const luffy = chronicle.characters.find((c) => c.name === 'Monkey D. Luffy');
  const ace = chronicle.characters.find((c) => c.name === 'Portgas D. Ace');
  assert.ok(luffy);
  assert.ok(ace);
  assert.equal(
    calculateAge(luffy.birthYear, luffy.birthMonth, chronicle.currentDate.year, chronicle.currentDate.month),
    19,
  );
  assert.equal(ace.status, 'Fallecido');
  assert.ok(chronicle.creationProfile);
  assert.ok(chronicle.adventurePreferences);
});

test('parseAndValidateTurnJson normalizes character status alias "activo" to "Vivo"', () => {
  const raw = JSON.stringify({
    isAuthorityOrder: true,
    sceneTitle: 'La enmienda del destino',
    sceneType: 'Cotidiana',
    sceneFormat: 'prosa_cinematografica',
    location: 'Twin Capes',
    narrative: ['Shanks sigue surcando el Nuevo Mundo a bordo del Red Force.'],
    directorNote: { focus: 'Restaurar', tension: 'Baja', stakes: 'Continuidad' },
    consequencesShown: ['Shanks restaurado'],
    eventTitle: 'Regreso del Pelirrojo',
    eventSummary: 'Se corrige el estado vital de Shanks.',
    presentCharacterIds: ['char-pc'],
    choices: [
      {
        id: 'c1',
        label: 'Seguir viaje',
        intent: 'Exploración',
        risk: 'Bajo',
        advanceMonths: 0,
        requiresRoll: false,
      },
    ],
    characterArcUpdates: [
      {
        characterId: 'canon-shanks',
        characterName: 'Shanks',
        status: 'activo',
      },
    ],
  });
  const parsed = parseAndValidateTurnJson(raw);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.value.characterArcUpdates?.[0]?.status, 'Vivo');
  }
});

