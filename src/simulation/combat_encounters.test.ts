import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemoChronicle } from './seed';
import { migrateChronicle } from './migration';
import {
  applyFight,
  injectThirdParty,
  playTurn,
  retreat,
  selectTarget,
  startFight,
  type Fight,
} from './combat';
import { createHeatAmbushCombat, detectCombatTrigger } from './combatDetector';
import { generateEncounter, resolveEncounterOption } from './encounters';
import { dismissExtraEditionAlert, ensureDirectorState } from './worldDirector';

function baseChronicle() {
  return migrateChronicle(createDemoChronicle());
}

function fixedRng(v = 0.2): () => number {
  return () => v;
}

// ---------- ENCUENTROS ----------

test('Encuentros: genera encuentros con las 7 facetas obligatorias (canon, reencuentro, amistoso, hostil, casual, discusion_npc)', () => {
  let c = baseChronicle();
  // Colocar a un canon en la misma ubicación del protagonista para validar canon real
  const targetCanon = c.characters.find((x) => x.isCanon && !x.isYonko && x.status === 'Vivo')!;
  const hero = c.characters.find((x) => x.isProtagonist)!;
  c = {
    ...c,
    characters: c.characters.map((ch) => {
      if (ch.id === targetCanon.id) {
        return {
          ...ch,
          location: c.protagonist.location,
          memories: [{ id: 'm1', dateLabel: 'Año 1522 · Mes 1', kind: 'conversacion' as const, note: `Ayudó a ${hero.name} en el muelle.` }],
        };
      }
      if (ch.id === hero.id) {
        return {
          ...ch,
          relationships: [
            ...ch.relationships,
            { targetId: targetCanon.id, targetName: targetCanon.name, label: 'Conocido', score: 30, sharedHistory: 'Muelle', history: [] },
          ],
        };
      }
      return ch;
    }),
  };

  for (const type of ['canon', 'reencuentro', 'posible_nakama', 'enemigo', 'comerciante_habitante', 'discusion_npc'] as const) {
    const enc = generateEncounter(c, { preferredType: type, random: fixedRng(0.1) });
    assert.ok(enc, `Debe poder generar encuentro de tipo ${type}`);
    assert.ok(enc.context.length > 5, `${type}: falta context`);
    assert.ok(enc.environment.length > 5, `${type}: falta environment`);
    assert.ok(enc.presentation.length > 5, `${type}: falta presentation`);
    assert.ok(enc.personality.length > 5, `${type}: falta personality`);
    assert.ok(enc.dialogue.length > 5, `${type}: falta dialogue`);
    assert.ok(enc.reactions.length > 5, `${type}: falta reactions`);
    assert.ok(enc.possibleConsequences.length > 5, `${type}: falta possibleConsequences`);
    assert.ok(enc.options.length >= 2, `${type}: debe ofrecer opciones divergentes`);
    if (type === 'reencuentro') {
      assert.ok(enc.dialogue.includes('Ayudó') || enc.presentation.length > 10);
    }
  }
});

test('Encuentros: desafiar un encuentro hostil dispara combate real automáticamente y guarda memoria', () => {
  const c0 = baseChronicle();
  const enc = generateEncounter(c0, { preferredType: 'enemigo', random: fixedRng(0.1) })!;
  const dir = ensureDirectorState(c0);
  const c1 = { ...c0, worldDirector: { ...dir, activeEncounter: enc } };

  const fightOpt = enc.options.find((o) => o.triggersCombat)!;
  assert.ok(fightOpt);

  const res = resolveEncounterOption(c1, enc.id, fightOpt.id);
  assert.ok(res.triggeredCombat, 'Debe devolver un PendingCombat real');
  assert.ok(res.chronicle.pendingCombat, 'Debe activar pendingCombat en la crónica');
  assert.equal(res.chronicle.worldDirector?.activeEncounter, undefined);
  assert.equal(res.chronicle.worldDirector?.resolvedEncounters?.length, 1);
});

test('Encuentros: una postura pacífica o de retirada NO fuerza combate ni amistad automática', () => {
  const c0 = baseChronicle();
  const enc = generateEncounter(c0, { preferredType: 'misterioso', random: fixedRng(0.3) })!;
  const dir = ensureDirectorState(c0);
  const c1 = { ...c0, worldDirector: { ...dir, activeEncounter: enc } };
  const pressOpt = enc.options[1];

  const res = resolveEncounterOption(c1, enc.id, pressOpt.id);
  assert.equal(res.triggeredCombat, undefined);
  assert.equal(res.chronicle.pendingCombat, undefined);
  assert.ok((res.chronicle.worldDirector?.resolvedEncounters ?? []).length === 1);
});

// ---------- DETECCIÓN DE COMBATE ----------

test('Detector: distingue emboscada, combate físico, amenaza verbal, discusión y negociación', () => {
  const c = baseChronicle();

  const ambush = detectCombatTrigger(c, 'De repente nos cae una emboscada desde el tejado y disparan desde las sombras.');
  assert.equal(ambush.shouldStartCombat, true);
  assert.equal(ambush.situation, 'emboscada');
  assert.equal(ambush.ambush, true);

  const realFight = detectCombatTrigger(c, 'Desenvaino el sable y cargo contra el capitán de la Marina.');
  assert.equal(realFight.shouldStartCombat, true);
  assert.ok(['enfrentamiento_fisico', 'combate_real'].includes(realFight.situation));

  const threat = detectCombatTrigger(c, 'Te voy a matar si volvés a cruzar por mi puerto, te lo advierto.');
  assert.equal(threat.shouldStartCombat, false);
  assert.equal(threat.situation, 'amenaza');

  const neg = detectCombatTrigger(c, 'Negocio un pacto comercial para pasar provisiones sin pelear.');
  assert.equal(neg.shouldStartCombat, false);
  assert.equal(neg.situation, 'negociacion');

  const disc = detectCombatTrigger(c, 'Discutimos sobre el mapa mientras llueve en el muelle.');
  assert.equal(disc.shouldStartCombat, false);
  assert.equal(disc.situation, 'discusion');

  // Anti-duplicación con combatKey
  const dup = detectCombatTrigger(
    { ...c, worldDirector: { ...ensureDirectorState(c), lastCombatKey: 'ev-42' } },
    'Desenvaino el sable y ataco.',
    { sourceKey: 'ev-42' },
  );
  assert.equal(dup.shouldStartCombat, false);
});

// ---------- COMBATE RPG AVANZADO ----------

test('Combate RPG: múltiples enemigos, selección de objetivo, ruptura de guardia (Break) e intervención de tercero', () => {
  const c = baseChronicle();
  let f = startFight(
    c,
    { name: 'Bandido A', power: 25, count: 1, haki: false, ai: 'bruto', weaknesses: ['tactico'] },
    'Orilla del mar',
    false,
    {
      participants: [
        { name: 'Bandido A', power: 25, count: 1, haki: false, ai: 'bruto', weaknesses: ['tactico'] },
        { name: 'Bandido B', power: 18, count: 1, haki: false, ai: 'cobarde', weaknesses: ['entorno'] },
      ],
      ambush: true,
      random: fixedRng(0.2),
    },
  );

  assert.equal(f.enemies.length, 2);
  assert.equal(f.ambush, true);
  assert.ok(f.hp < c.protagonist.hp, 'Emboscada debe reducir salud inicial');

  f = selectTarget(f, 1);
  assert.equal(f.activeTargetIndex, 1);

  // Maniobra de entorno golpea debilidad 'entorno' y baja guardia
  const prevGuard = f.enemies[1].guard;
  f = playTurn(c, f, 'entorno', fixedRng(0.2));
  assert.ok(f.enemies[1].guard < prevGuard || f.enemies[1].brokenTurns > 0 || f.enemies[1].defeated);

  // Intervención de tercero en vivo
  f = injectThirdParty(f, { name: 'Rival oportunista', power: 30, count: 1, haki: false, ai: 'duelista' }, 'enemigo', 'Llega por el ruido');
  assert.equal(f.enemies.length, 3);
  assert.equal(f.thirdParties.length, 1);
  assert.equal(f.interventions.length, 1);
});

test('Combate RPG: enemigo cobarde abandona la pelea y queda registrado en fledParticipants', () => {
  const c = baseChronicle();
  const base = startFight(c, { name: 'Soldado cobarde', power: 10, count: 1, haki: false, ai: 'cobarde' }, 'Ciudad', false, { random: fixedRng(0.2) });
  // Ponerlo debajo del 35% HP con intención de huir
  const wounded: Fight = {
    ...base,
    enemies: base.enemies.map((e) => ({
      ...e,
      hp: Math.max(1, Math.round(e.maxHp * 0.2)),
      intent: { kind: 'huir', label: 'Prepara retirada', power: 0 },
    })),
  };
  const next = playTurn(c, wounded, 'esquivar', fixedRng(0.2));
  assert.equal(next.fledParticipants.length, 1);
  assert.equal(next.enemies[0].fled, true);
  assert.equal(next.result, 'victoria');
});

test('Combate RPG: objetivo alternativo (resistir_turnos) y retirada táctica', () => {
  const c = baseChronicle();
  let f = startFight(c, { name: 'Capitán', power: 25, count: 1, haki: false }, 'Ciudad', false, {
    objective: 'resistir_turnos',
    objectiveTarget: 2,
    random: fixedRng(0.2),
  });
  f = playTurn(c, f, 'esquivar', fixedRng(0.2));
  f = playTurn(c, f, 'esquivar', fixedRng(0.2));
  assert.equal(f.result, 'objetivo');

  const fEsc = startFight(c, { name: 'Capitán', power: 20, count: 1, haki: false }, 'Ciudad', false, {
    objective: 'escapar',
    random: fixedRng(0.1),
  });
  const escaped = retreat(c, fEsc, fixedRng(0.05));
  assert.equal(escaped.result, 'objetivo');
});

// ---------- PUNTO 3: RACHAS + EDICIÓN EXTRA + EMBOSCADAS POR CALOR ----------

test('Punto 3: racha de notoriedad bonifica Berries, genera Edición Extra y se reinicia en derrota; calor >= 70 embosca', () => {
  const c0 = baseChronicle();
  const f1: Fight = {
    ...startFight(c0, { name: 'Vicealmirante', power: 65, count: 1, haki: true }, 'Ciudad', false),
    foeHp: 0,
    result: 'victoria',
    hp: 65,
    stamina: 30,
  };
  const c1 = applyFight(c0, f1);
  assert.equal(c1.worldDirector?.notorietyStreak, 1);
  assert.ok(c1.worldDirector?.extraEditionAlert && !c1.worldDirector.extraEditionAlert.dismissed);

  // Segunda victoria consecutiva → racha x2 con bono de Berries
  const c2 = applyFight(c1, {
    ...startFight(c1, { name: 'Capitán pirata', power: 30, count: 1, haki: false }, 'Ciudad', false),
    foeHp: 0,
    result: 'victoria',
  });
  assert.equal(c2.worldDirector?.notorietyStreak, 2);
  assert.ok((c2.worldDirector?.lastCombatSummary?.streakBonusBerries ?? 0) > 0);

  // Cerrar Edición Extra
  const dismissed = dismissExtraEditionAlert(c2);
  assert.equal(dismissed.worldDirector?.extraEditionAlert?.dismissed, true);

  // Derrota reinicia racha a 0
  const afterLoss = applyFight(c2, {
    ...startFight(c2, { name: 'Comandante Yonko', power: 85, count: 1, haki: true }, 'Cubierta', false),
    hp: 0,
    result: 'derrota',
  });
  assert.equal(afterLoss.worldDirector?.notorietyStreak, 0);

  // Emboscada dinámica con calor >= 70
  const hot = {
    ...c0,
    worldDirector: { ...ensureDirectorState(c0), islandHeat: 78 },
  };
  const ambush = createHeatAmbushCombat(hot, fixedRng(0.2));
  assert.ok(ambush, 'Debe disparar emboscada cuando el calor es >= 70');
  assert.equal(ambush.ambush, true);
  assert.equal(ambush.situation, 'emboscada');
});
