import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemoChronicle } from './seed';
import { STARTING_NPCS } from './world';
import {
  applyBountyUpdate,
  syncBountyConsistency,
} from './bountySystem';
import {
  isDuplicateArticle,
  publishEventToNewspaper,
} from './newspaper';
import {
  ensureLivingWorldRoster,
  recordAndProcessWorldEvent,
  simulateWorldMonths,
} from './livingWorld';
import {
  CURRENT_SCHEMA_VERSION,
  migrateChronicle,
} from './migration';
import { validateAndRepairChronicle } from './validators';
import type { Chronicle, PortraitAsset } from './types';

function makeFreshChronicle(): Chronicle {
  return migrateChronicle(createDemoChronicle());
}

test('1. Genera una noticia vinculada a un acontecimiento real del mundo', () => {
  const base = makeFreshChronicle();
  const { chronicle, event } = recordAndProcessWorldEvent(base, {
    date: { year: 1522, month: 2 },
    region: 'East Blue · Loguetown',
    location: 'Loguetown',
    category: 'marina',
    importance: 'regional',
    title: 'Bloqueo naval en Loguetown',
    summary: 'La Marina reforzó la entrada hacia la Montaña Invertida.',
    actorIds: ['canon-garp'],
    actorNames: ['Monkey D. Garp'],
    involvesProtagonist: false,
    isPublicWorthy: true,
    sourceType: 'simulacion_mundo',
  });

  const article = (chronicle.newspaperArticles ?? []).find((a) => a.eventId === event.id);
  assert.ok(article, 'Debe publicarse un artículo vinculado al eventId');
  assert.equal(article.eventId, event.id);
  assert.equal(article.headline, 'Bloqueo naval en Loguetown');
  assert.ok(chronicle.worldEvents?.some((e) => e.id === event.id && e.publicationState === 'publicado'));
});

test('2. Evita noticias duplicadas para el mismo acontecimiento', () => {
  const base = makeFreshChronicle();
  const { chronicle, event } = recordAndProcessWorldEvent(base, {
    date: { year: 1522, month: 3 },
    region: 'Grand Line',
    location: 'Jaya',
    category: 'piratas',
    importance: 'regional',
    title: 'Reyerta en Mock Town',
    summary: 'Dos capitanes chocaron en las calles del puerto.',
    actorIds: ['canon-blackbeard'],
    actorNames: ['Marshall D. Teach'],
    involvesProtagonist: false,
    isPublicWorthy: true,
    sourceType: 'simulacion_mundo',
  });

  assert.equal(isDuplicateArticle(chronicle.newspaperArticles ?? [], event.id), true);
  const retry = publishEventToNewspaper(chronicle, event.id, {
    publishedDate: { year: 1522, month: 3 },
  });
  assert.equal(retry.article, null);
  const count = (retry.chronicle.newspaperArticles ?? []).filter((a) => a.eventId === event.id).length;
  assert.equal(count, 1);
});

test('3. Genera varias noticias distintas a partir de distintos hechos', () => {
  const base = makeFreshChronicle();
  const r1 = recordAndProcessWorldEvent(base, {
    date: { year: 1522, month: 2 },
    region: 'Grand Line · Alabasta',
    location: 'Alabasta',
    category: 'reinos',
    importance: 'mundial',
    title: 'Tensión diplomática en Alabasta',
    summary: 'Los puertos de Alabasta incrementan los controles.',
    actorIds: [],
    actorNames: [],
    involvesProtagonist: false,
    isPublicWorthy: true,
    sourceType: 'simulacion_mundo',
  });
  const r2 = recordAndProcessWorldEvent(r1.chronicle, {
    date: { year: 1522, month: 3 },
    region: 'Nuevo Mundo',
    location: 'Elbaf',
    category: 'yonko',
    importance: 'mundial',
    title: 'Flotas imperiales cruzan Elbaf',
    summary: 'Observadores avistaron tres barcos de gran calado.',
    actorIds: ['canon-shanks'],
    actorNames: ['Shanks'],
    involvesProtagonist: false,
    isPublicWorthy: true,
    sourceType: 'simulacion_mundo',
  });

  const ids = new Set((r2.chronicle.newspaperArticles ?? []).map((a) => a.eventId));
  assert.ok(ids.has(r1.event.id));
  assert.ok(ids.has(r2.event.id));
  assert.ok((r2.chronicle.newspaperArticles ?? []).length >= 2);
});

test('4. Genera noticias autónomas que NO involucran al protagonista', () => {
  const base = makeFreshChronicle();
  // Seeded deterministic PRNG sequence
  let i = 0;
  const seq = [0.22, 0.1, 0.3, 0.7, 0.45, 0.1, 0.5, 0.8, 0.65, 0.2, 0.4];
  const rng = () => seq[i++ % seq.length];

  const sim = simulateWorldMonths(base, 4, STARTING_NPCS, rng);
  const nonProtagonistArticles = (sim.chronicle.newspaperArticles ?? []).filter(
    (a) => !a.involvesProtagonist,
  );
  assert.ok(nonProtagonistArticles.length >= 2, 'Deben existir noticias ajenas al protagonista');
});

test('5 y 6. Actualiza recompensas en fuente única y conserva historial + motivo + evento', () => {
  const base = makeFreshChronicle();
  const ace = base.characters.find((c) => c.id === 'canon-ace');
  assert.ok(ace);
  const prevBounty = base.bountyRecords?.[ace.id]?.currentBounty ?? ace.bounty;

  const updated = applyBountyUpdate(base, {
    characterId: ace.id,
    newBounty: 850_000_000,
    reason: 'Derrotó a una flota de la Marina cerca de Alabasta.',
    date: { year: 1522, month: 4 },
    eventId: 'evt-test-ace',
  });

  const rec = updated.bountyRecords?.[ace.id];
  const sheet = updated.characters.find((c) => c.id === ace.id);
  assert.ok(rec);
  assert.ok(sheet);
  assert.equal(rec.currentBounty, 850_000_000);
  assert.equal(sheet.bounty, 850_000_000);
  assert.equal(rec.previousBounty, prevBounty);
  const lastEntry = rec.history[rec.history.length - 1];
  assert.equal(lastEntry.previousBounty, prevBounty);
  assert.equal(lastEntry.newBounty, 850_000_000);
  assert.equal(lastEntry.reason, 'Derrotó a una flota de la Marina cerca de Alabasta.');
  assert.equal(lastEntry.eventId, 'evt-test-ace');
});

test('7, 8 y 9. Vincula retrato desacoplado al personaje exacto y mantiene fallback seguro', () => {
  const base = makeFreshChronicle();
  const hero = base.characters.find((c) => c.isProtagonist);
  assert.ok(hero);

  const customAsset: PortraitAsset = {
    characterId: hero.id,
    kind: 'uploaded',
    imageUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    sourceLabel: 'Imagen subida por el jugador',
    alt: `Retrato de ${hero.name}`,
    generatedAt: '2026-12-28T00:00:00.000Z',
    revision: 1,
  };

  const withPortrait: Chronicle = {
    ...base,
    portraits: {
      ...(base.portraits ?? {}),
      [hero.id]: customAsset,
    },
  };

  const validated = validateAndRepairChronicle(withPortrait);
  assert.equal(validated.chronicle.portraits?.[hero.id]?.imageUrl, customAsset.imageUrl);
  assert.equal(validated.chronicle.portraits?.[hero.id]?.characterId, hero.id);

  // Another character MUST NOT inherit protagonist's portrait
  const ace = validated.chronicle.characters.find((c) => c.id === 'canon-ace');
  assert.ok(ace);
  assert.equal(validated.chronicle.portraits?.[ace.id], undefined);

  // Broken/orphan article portrait reference is cleaned without crashing
  const withBrokenRef: Chronicle = {
    ...validated.chronicle,
    newspaperArticles: [
      ...(validated.chronicle.newspaperArticles ?? []).map((a, idx) =>
        idx === 0 ? { ...a, portraitCharacterId: 'char-inexistente' } : a,
      ),
    ],
  };
  const repaired = validateAndRepairChronicle(withBrokenRef);
  assert.equal(repaired.chronicle.newspaperArticles?.[0]?.portraitCharacterId, undefined);
  assert.ok(repaired.repairedCount >= 1);
});

test('10 y 11. Persistencia completa tras serialización JSON (noticias, recompensas, retratos, Yonko)', () => {
  const base = makeFreshChronicle();
  const hero = base.characters.find((c) => c.isProtagonist)!;

  let next = applyBountyUpdate(base, {
    characterId: hero.id,
    newBounty: 45_000_000,
    reason: 'Incidente en Shells Town.',
    date: { year: 1522, month: 2 },
    eventId: 'evt-pc-shells',
  });
  next = {
    ...next,
    portraits: {
      [hero.id]: {
        characterId: hero.id,
        kind: 'svg_spec',
        spec: {
          seed: 42,
          archetype: 'pirata',
          hairStyle: 'puntas',
          hairColor: '#1E1B18',
          skinTone: '#DFB08A',
          eyeStyle: 'fiero',
          expression: 'desafiante',
          hat: 'bandana',
          hatColor: '#9B2226',
          scar: 'ojo',
          facialHair: 'ninguno',
          accessory: 'pendientes',
          coatStyle: 'abrigo_capitan',
          coatColor: '#143652',
          aura: 'mar',
          bgTone: 'marino',
        },
        sourceLabel: 'Retrato personalizado guardado',
        alt: `Retrato de ${hero.name}`,
        generatedAt: '2026-12-28T00:00:00.000Z',
        revision: 2,
      },
    },
  };

  const { chronicle: withNews } = recordAndProcessWorldEvent(next, {
    date: { year: 1522, month: 2 },
    region: 'East Blue',
    location: 'Shells Town',
    category: 'recompensas',
    importance: 'regional',
    title: 'Primera recompensa emitida',
    summary: `${hero.name} recibe su primer cartel oficial.`,
    actorIds: [hero.id],
    actorNames: [hero.name],
    involvesProtagonist: true,
    isPublicWorthy: true,
    sourceType: 'turno_jugador',
  });

  // Round-trip save/load
  const rawJson = JSON.stringify(withNews);
  const loaded = migrateChronicle(JSON.parse(rawJson) as Chronicle);

  assert.equal(loaded.protagonist.bounty, 45_000_000);
  assert.equal(loaded.bountyRecords?.[hero.id]?.currentBounty, 45_000_000);
  assert.ok((loaded.bountyRecords?.[hero.id]?.history.length ?? 0) >= 1);
  assert.equal(loaded.portraits?.[hero.id]?.spec?.hat, 'bandana');
  assert.ok(loaded.newspaperArticles?.some((a) => a.headline === 'Primera recompensa emitida'));
  assert.equal(loaded.yonkoSeats?.length, 4);
});

test('12 y 13. Migración segura de partida antigua sin pérdida de datos e idempotente', () => {
  const legacy = createDemoChronicle();
  // Simulate pre-Op-3.0 saved structure
  delete (legacy as Partial<Chronicle>).schemaVersion;
  delete (legacy as Partial<Chronicle>).worldEvents;
  delete (legacy as Partial<Chronicle>).newspaperArticles;
  delete (legacy as Partial<Chronicle>).bountyRecords;
  delete (legacy as Partial<Chronicle>).portraits;
  delete (legacy as Partial<Chronicle>).yonkoSeats;
  legacy.protagonist.bounty = 17_000_000;
  const hero = legacy.characters.find((c) => c.isProtagonist)!;
  hero.bounty = 17_000_000;
  legacy.worldPulses = [
    {
      id: 'legacy-wp-1',
      date: { year: 1522, month: 1 },
      region: 'East Blue',
      headline: 'Rumor de una flota pirata en Syrup Village',
      detail: 'Testigos vieron velas negras en el horizonte.',
      actorNames: [],
      visibility: 'rumor',
    },
  ];
  const originalCharCount = legacy.characters.length;

  const migratedOnce = migrateChronicle(legacy);
  assert.equal(migratedOnce.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(migratedOnce.protagonist.bounty, 17_000_000);
  assert.equal(migratedOnce.bountyRecords?.[hero.id]?.currentBounty, 17_000_000);
  assert.ok(migratedOnce.characters.length > originalCharCount);
  assert.ok(
    migratedOnce.newspaperArticles?.some((a) => a.headline.includes('Syrup Village')),
    'Debe migrar worldPulse antiguo a noticia vinculada',
  );

  // Idempotency: running migration a second time creates zero duplicates
  const migratedTwice = migrateChronicle(migratedOnce);
  assert.equal(migratedTwice.worldEvents?.length, migratedOnce.worldEvents?.length);
  assert.equal(migratedTwice.newspaperArticles?.length, migratedOnce.newspaperArticles?.length);
  assert.equal(migratedTwice.characters.length, migratedOnce.characters.length);
  assert.equal(migratedTwice.bountyRecords?.[hero.id]?.currentBounty, 17_000_000);
});

test('14. Pipeline completo: Ace mata a Kaido → Yonko + recompensa ×3 + cartel FALLECIDO + memoria + Edición Extra', () => {
  const base = ensureLivingWorldRoster(createDemoChronicle(), STARTING_NPCS);
  const aceBefore = base.characters.find((c) => c.id === 'canon-ace');
  const kaidoBefore = base.characters.find((c) => c.id === 'canon-kaido');
  assert.ok(aceBefore && kaidoBefore);
  assert.equal(base.bountyRecords?.['canon-ace']?.currentBounty, 550_000_000);
  assert.equal(base.yonkoSeats?.includes('canon-kaido'), true);

  const { chronicle: after, event } = recordAndProcessWorldEvent(
    base,
    {
      date: { year: 1522, month: 6 },
      region: 'Nuevo Mundo',
      location: 'Wano',
      category: 'yonko',
      importance: 'historico',
      title: '¡CAE UN EMPERADOR! Portgas D. Ace mata a Kaido',
      summary: 'En una batalla histórica en Wano, Ace derrota y mata a Kaido, reclamando su asiento entre los Cuatro Emperadores.',
      actorIds: ['canon-ace', 'canon-kaido'],
      actorNames: ['Portgas D. Ace', 'Kaido'],
      involvesProtagonist: false,
      isPublicWorthy: true,
      sourceType: 'simulacion_mundo',
      reliabilityOverride: 'confirmado',
      outcome: {
        winnerId: 'canon-ace',
        loserId: 'canon-kaido',
        loserStatus: 'Fallecido',
        titleGranted: {
          characterId: 'canon-ace',
          title: 'Emperador del Mar (Yonko)',
          isYonkoSeat: true,
          replacedId: 'canon-kaido',
        },
        bountyMultipliers: [
          {
            characterId: 'canon-ace',
            multiplier: 3,
            minFloor: 2_400_000_000,
            reason: 'Asesinó al Emperador Kaido en Wano y tomó su lugar como Yonko.',
          },
        ],
        memoryNote: 'Mató a Kaido en Wano y se coronó Emperador del Mar.',
        reputationChanges: [
          { organizationName: 'Gobierno Mundial', delta: -18, note: 'Crisis en Mary Geoise.' },
        ],
      },
    },
    { source: 'Edición Extra · Red Central de Gaviotas Mensajeras' },
  );

  // Kaido deceased, removed from Yonko seats, poster stamped FALLECIDO
  const kaidoAfter = after.characters.find((c) => c.id === 'canon-kaido')!;
  assert.equal(kaidoAfter.status, 'Fallecido');
  assert.equal(kaidoAfter.isYonko, false);
  assert.equal(after.bountyRecords?.['canon-kaido']?.posterStatus, 'Fallecido');
  assert.equal(after.yonkoSeats?.includes('canon-kaido'), false);

  // Ace inherits Yonko seat, bounty >= 2.4B (triple 550M with Emperor floor), history preserved
  const aceAfter = after.characters.find((c) => c.id === 'canon-ace')!;
  assert.equal(aceAfter.isYonko, true);
  assert.equal(after.yonkoSeats?.includes('canon-ace'), true);
  assert.equal(aceAfter.bounty, 2_400_000_000);
  assert.equal(after.bountyRecords?.['canon-ace']?.currentBounty, 2_400_000_000);
  assert.equal(after.bountyRecords?.['canon-ace']?.previousBounty, 550_000_000);
  assert.ok(aceAfter.memories?.some((m) => m.note.includes('Kaido')));

  // Extra edition published and linked to the real eventId
  const extraArticle = after.newspaperArticles?.find((a) => a.eventId === event.id);
  assert.ok(extraArticle);
  assert.equal(extraArticle.importance, 'historico');
  assert.ok(extraArticle.featuredBountyIds.includes('canon-ace'));
  assert.ok(extraArticle.featuredBountyIds.includes('canon-kaido'));

  // Minor unpublished event stays out of newspaper
  const minor = recordAndProcessWorldEvent(after, {
    date: { year: 1522, month: 6 },
    region: 'East Blue',
    location: 'Baratie',
    category: 'original',
    importance: 'menor',
    title: 'Compra rutinaria de víveres',
    summary: 'Un viajero compró provisiones en silencio.',
    actorIds: [],
    actorNames: [],
    involvesProtagonist: false,
    isPublicWorthy: false,
    sourceType: 'simulacion_mundo',
  });
  assert.equal(minor.chronicle.newspaperArticles?.some((a) => a.eventId === minor.event.id), false);

  // Validator cleans orphan article, duplicate article, and incoherent publishedDate
  const corrupted: Chronicle = {
    ...syncBountyConsistency(minor.chronicle),
    newspaperArticles: [
      ...(minor.chronicle.newspaperArticles ?? []),
      { ...extraArticle, id: 'dup-art' }, // duplicate eventId
      { ...extraArticle, id: 'orphan-art', eventId: 'evt-no-existe' }, // orphan
      {
        ...extraArticle,
        id: 'early-art',
        eventId: minor.event.id,
        publishedDate: { year: 1520, month: 1 }, // earlier than event date
      },
    ],
  };
  const repaired = validateAndRepairChronicle(corrupted);
  assert.equal(
    repaired.chronicle.newspaperArticles?.some((a) => a.id === 'orphan-art'),
    false,
  );
  assert.equal(
    repaired.chronicle.newspaperArticles?.filter((a) => a.eventId === event.id).length,
    1,
  );
  const fixedDateArt = repaired.chronicle.newspaperArticles?.find((a) => a.id === 'early-art');
  assert.equal(fixedDateArt?.publishedDate.year, 1522);
});
