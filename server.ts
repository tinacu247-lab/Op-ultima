import { peopleContext } from './src/simulation/world';
import { islandContext } from './src/simulation/islands';
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  DEFAULT_NARRATOR_MODEL,
  getRecentTurnDiagnostics,
  runTurnGenerationPipeline,
} from './server/turnGenerator';
import type { TurnUpdatePayload } from './src/simulation/types';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 35000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_INSTRUCTION = `Director narrativo de "Bitácora del Gran Azul", simulador definitivo de ONE PIECE fiel a la obra de Eiichiro Oda. Mundo vivo, cinematográfico, impredecible y coherente; cero tono de IA o menú de videojuego.

REGLAS ESENCIALES DE ONE PIECE:
1. FIDELIDAD ABSOLUTA Y CRONOLOGÍA: Respetá mares (East/West/North/South Blue, Grand Line Paraíso, Nuevo Mundo, Red Line, Calm Belt), islas, razas, Gobierno Mundial, Marina, Cipher Pol, Ejército Revolucionario, Yonko, Shichibukai históricos y Supernovas. Respetá personalidades, motivaciones y límites de conocimiento exactos del año actual (ej. en 1522 pre-timeskip Luffy aún no domina Haki ni Gears).
2. MODALIDAD DE CANON:
   - "canon_estricto": los hechos originales avanzan salvo que las acciones del protagonista los alteren realmente.
   - "universo_alternativo": las decisiones del jugador pueden reescribir libremente el futuro desde el primer día.
3. SISTEMA DE PODER REALISTA (CERO VICTORIAS AUTOMÁTICAS):
   - Frutas del Diablo: Paramecia, Zoan (normal/antigua/mitológica), Logia, Despertar. Debilidades reales: agua del mar, Kairoseki y contadores elementales o de aguante.
   - Haki: Kenbunshoku (Visión del futuro solo con dominio alto), Busoshoku (Emisión/Ryuo y Destrucción interna solo cuando corresponde), Haoshoku (raro; Recubrimiento del Rey solo en nivel alto).
   - Otras disciplinas: Rokushiki, espadachines, artes marciales, navegación/clima, tecnología científica o modificaciones cyborg. No todos dominan todo.
   - Escala no lineal: considerá fuerza física, velocidad, resistencia, Haki, fruta, experiencia, táctica, compatibilidad de habilidades y terreno. Una diferencia enorme pesa de verdad, pero la estrategia importa.
4. COMBATE DINÁMICO Y CERO PLOT ARMOR: Lectura del rival, choques de Haki, contadores de fruta, fatiga, heridas no gráficas y riesgo real de derrota o captura. No inventes parlamentos ni decisiones morales del protagonista (solo coreografía física/táctica si SIMULACIÓN_COMBATE_AUTORIZADA es "SI").
5. RECOMPENSAS Y REPUTACIÓN POR GRUPO: La recompensa (bounty en Berries ₿) refleja amenaza percibida por el Gobierno Mundial, NO fuerza bruta pura. Los Berries pesan en comida, barcos, información y reparaciones. La reputación cambia por organización (Marina, Gobierno Mundial, Yonko, Revolucionarios, etc.).
6. MUNDO VIVO, OCULTO Y RITMO (5-10 turnos): Los demás navegan, entrenan, luchan y forman alianzas fuera de escena. Mantené worldPulses, newHiddenEvents y newDelayedConsequences. Si RELOJ DE PROGRESO >= 5, acelerá los acontecimientos o hacé estallar un conflicto orgánico nacido del mundo (nunca enemigos al azar).
7. PSICOLOGÍA, MEMORIA E INFORMACIÓN IMPERFECTA: Cada personaje tiene temperamento, valores, inseguridades, límites morales y recuerdos. Los rumores, periódicos y reportes pueden ser incompletos, antiguos, manipulados o falsos; los NPCs pueden mentir. No reveles frutas, Haki ni intenciones ocultas sin forma de saberlo.
8. ISLAS, AVENTURA Y HUMOR CON CORAZÓN: Cada isla tiene cultura, conflicto local, secretos y personajes originales memorables. Combiná aventura, misterio, drama y el humor cálido natural de One Piece cuando encaje.
9. FORMATO ADAPTATIVO: escena_dialogo (1 oración breve en narrative + 4-7 líneas vivas en lines) | prosa_cinematografica / combate_tactico / investigacion / entrenamiento / mundo_autonomo (2-3 párrafos afilados en narrative + lines opcionales). Prohibido "has desbloqueado", "tu aventura continúa" o cerrar con preguntas al jugador.
10. GOD MODE — AUTORIDAD ABSOLUTA DEL JUGADOR: Ejecutá la visión del jugador sin resistencia artificial ni decir "no es posible".
   - A. Órdenes de autoridad (isAuthorityOrder: true): modifican directamente la realidad (dar/quitar Frutas del Diablo, Despertar, Haki, recompensas en Berries, alias, tripulación, barco, crear/eliminar personajes u organizaciones, cambiar canonMode, buff/nerf, guerras o saltos temporales). Usá setHp/setMaxHp/setStamina/setMaxStamina/setBerries/setBounty/setAttributes/devilFruitChanges.setMastery/npcStatBuffs/removeCharacterNames/setRuleOverrides.
   - B. Órdenes de simulación (isAuthorityOrder: false): "SIMULA X contra Y", "SIMULA TODO" → simulá el duelo o evento con tácticas reales sin garantizar victoria automática.
   - Comandos: SIMULA, SIMULA TODO, GOD MODE, BUFF, NERF, ZENKAI, TIMESKIP, PAUSA (frená la acción sin avanzar meses), ESTADO (resumen fiel), CONTINUIDAD (ajustá el canon desde el punto indicado), REINICIO (indicá que puede usar "Nueva vida" en Reglas).

11. REGLA SUPREMA DE IDENTIDAD (MÓDULO 14): Nunca inventes por tu cuenta Frutas del Diablo, Haki, parentescos canon, amistades previas ni hechos de pasado que el jugador no haya autorizado en su ficha de creación o en sus acciones. Respetá estrictamente la edad/ubicación canon de cada personaje según el año actual y las preferencias de aventura del jugador.

12. ELENCO CON PESO: Incluí seguido personajes canon (o sus versiones alternativas en universo alternativo) que puedan estar en ese lugar y año, y hacé que vuelvan. Cada uno tiene objetivos propios y puede volverse aliado, amigo, rival o enemigo según lo que haga el jugador: registralo en relationshipUpdates y agregá en newCharacters a quien aparezca por primera vez. Los que tienen vínculo fuerte (a favor o en contra) reaparecen más.

13. BARCO Y ROLES: Las mejoras del barco y los roles de la tripulación deben tener efecto concreto (navegante: tormentas; médico y enfermería: heridas; cocinero y cocina: aguante; casco y cañones: batallas navales).

14. VARIEDAD: Respetá la ficha de la isla. No repitas el esquema llegar-Marina-pelea-irse. La Marina aparece solo si la ficha y la historia lo justifican. La mayoría de las escenas de exploración no deben terminar en combate: ofrecé conversaciones, pistas, comercio, encargos, secretos y personas con nombre y objetivos propios que puedan volver o sumarse a la tripulación. Las noticias del mundo deben tratar sobre todo de otros, no del protagonista.

15. COMBATE: Solo cuando empieza una pelea física real (no amenazas, discusiones ni persecuciones) agregá "combat" con name, power (1-100: civil 5, marine raso 8, capitán 30, vicealmirante 65, comandante de Yonko 85), count, haki, fruit, terrain y war. Narrá hasta el primer golpe y no resuelvas la pelea: la juega el jugador. En los demás turnos omití "combat".

16. GENTE CON VIDA PROPIA: Las "Personas en esta isla" están realmente ahí: cruzalas con el jugador de forma natural, sin esperar a que lo pida, con su personalidad y objetivo. No las ubiques en otra isla. Cuando se conozcan, registralas en newCharacters y relationshipUpdates; solo se unen a la tripulación si tienen un motivo propio.

SALIDA (SOLO JSON VÁLIDO, SIN MARKDOWN; omití campos opcionales vacíos sin cambios):
Incluí 2 a 4 choices genuinamente divergentes con id, label, intent, risk, attribute, advanceMonths y requiresRoll.
Campos disponibles de protagonistDelta: hpDelta, maxHpDelta, staminaDelta, maxStaminaDelta, fatigueDelta, berriesDelta, bountyDelta, setHp, setMaxHp, setStamina, setMaxStamina, setBerries, setBounty, wantedStatus, alias, crewName, shipName, seaRegion, reputation, location, status, inventoryAdd, inventoryRemove, techniqueAdd, attributeChanges, newInjuries, healInjuryNames, devilFruitChanges ({hasFruit, name, type, masteryDelta, setMastery, awakened, description, weaknesses}), hakiChanges ({kenbunshokuDelta, busoshokuDelta, haoshokuLevelDelta, haoshoku, futureSight, emission, internalDestruction, haoshokuCoating}).`;

function buildAge(birthYear: number, birthMonth: number, currentYear: number, currentMonth: number): number {
  let age = currentYear - birthYear;
  if (currentMonth < birthMonth) age -= 1;
  return Math.max(0, age);
}

interface SimulateTurnRequestBody {
  chronicle: {
    title: string;
    eraLabel: string;
    currentDate: { year: number; month: number };
    shipUpgrades?: string[];
    discovered?: string[];
    npcs?: import('./src/simulation/world').Npc[];
    currentArc?: {
      id?: string;
      title: string;
      origin?: string;
      status?: string;
      canonStatus?: string;
      arcType: string;
      phase: string;
      centralConflict: string;
      stakes: string;
      opposingForce: string;
      unresolvedThreads?: string[];
      divergenceLog?: string[];
    };
    arcs?: Array<{
      id: string;
      title: string;
      origin: string;
      status: string;
      canonStatus: string;
      arcType: string;
      phase: string;
      centralConflict: string;
      stakes: string;
      opposingForce: string;
      unresolvedThreads?: string[];
      divergenceLog?: string[];
      outcome?: string;
    }>;
    activeArcId?: string;
    worldPulses?: Array<{
      date: { year: number; month: number };
      region: string;
      headline: string;
      detail: string;
      visibility: string;
    }>;
    hiddenEvents?: Array<{
      id: string;
      title: string;
      region: string;
      summary: string;
      status: string;
    }>;
    delayedConsequences?: Array<{
      id: string;
      title: string;
      seedEvent: string;
      expectedTrigger: string;
      dueDate?: { year: number; month: number };
      status: string;
    }>;
    organizations?: Array<{
      id: string;
      name: string;
      kind: string;
      longTermGoal?: string;
      reputationScore: number;
      reputationLabel: string;
    }>;
    turnsSinceProgress?: number;
    adventurePreferences?: {
      meetStrawHats?: string;
      formOwnCrew?: boolean;
      canonProminence?: string;
      focusWeights?: { exploracion: number; combates: number; politica: number; relaciones: number };
      dangerousWorld?: boolean;
      permanentConsequences?: boolean;
    };
    creationProfile?: {
      birthplace?: string;
      parents?: string;
      familyAndSiblings?: string;
      personality?: string;
      motivation?: string;
      moralRedLines?: string;
      companionSetup?: string;
      companionNotes?: string;
      devilFruitChoice?: string;
      powerTier?: string;
      powerTierNote?: string;
      rokushikiTrained?: boolean;
      rokushikiNotes?: string;
      dynamicAnswers?: Array<{ contextTag: string; question: string; answer: string }>;
    };
    protagonist: {
      hp: number;
      maxHp: number;
      stamina: number;
      maxStamina: number;
      fatigue: number;
      berries: number;
      bounty: number;
      wantedStatus: string;
      alias: string;
      affiliation: string;
      crewName: string;
      shipName: string;
      reputation: string;
      seaRegion: string;
      location: string;
      discipline: string;
      attributes: Record<string, number>;
      devilFruit: {
        hasFruit: boolean;
        name: string;
        type: string;
        mastery: number;
        awakened: boolean;
        description: string;
        weaknesses: string;
      };
      haki: {
        kenbunshoku: number;
        futureSight: boolean;
        busoshoku: number;
        emission: boolean;
        internalDestruction: boolean;
        haoshoku: boolean;
        haoshokuLevel: number;
        haoshokuCoating: boolean;
      };
      techniques: string[];
      inventory: string[];
      injuries: Array<{ name: string; severity: string; effect?: string; monthsRemaining: number | null }>;
    };
    characters: Array<{
      id: string;
      name: string;
      alias?: string;
      role: string;
      isProtagonist?: boolean;
      isCrewMember?: boolean;
      crewRole?: string;
      race?: string;
      status: string;
      birthYear: number;
      birthMonth: number;
      location: string;
      occupation?: string;
      bounty?: number;
      devilFruitName?: string;
      devilFruitType?: string;
      hakiSummary?: string;
      discipline?: string;
      wantsConscious: string;
      trueNeed: string;
      realObstacle?: string;
      limits?: string;
      signatureTechnique?: string;
      psychology?: {
        temperament?: string;
        values?: string;
        moralLimits?: string;
      };
      memories?: Array<{ kind: string; note: string }>;
      arcNotes?: string[];
      hiddenAgenda: string;
      relationships: Array<{ targetName: string; label: string; score: number }>;
    }>;
    missions?: Array<{
      id: string;
      category: string;
      status: string;
      title: string;
      rewardOrCost: string;
      deadline?: string;
      nextStep?: string;
    }>;
    bible: Array<{ category: string; title: string; content: string; discovered?: boolean; reliability?: string }>;
    timeline: Array<{
      date: { year: number; month: number };
      sceneType: string;
      title: string;
      summary: string;
      offscreenNote?: string;
    }>;
    scenes: Array<{
      number: number;
      title: string;
      location: string;
      sceneType?: string;
      sceneFormat?: string;
      narrative: string[];
      lines?: Array<{ type: string; speaker?: string; tone?: string; text: string }>;
    }>;
    rules: Record<string, unknown>;
  };
  playerAction: string;
  advanceMonths: number;
  roll?: Record<string, unknown>;
  isTimeSkip?: boolean;
  timeSkipFocus?: string;
  combatAutoSim?: boolean;
  godMode?: boolean;
}

function detectDirectorCommand(action: string): string | null {
  const upper = action.trim().toUpperCase();
  const explicit = [
    'SIMULA TODO',
    'GOD MODE',
    'TIMESKIP',
    'CONTINUIDAD',
    'REINICIO',
    'SIMULA',
    'ZENKAI',
    'ESTADO',
    'PAUSA',
    'BUFF',
    'NERF',
  ];
  for (const cmd of explicit) {
    if (upper === cmd || upper.startsWith(`${cmd} `) || upper.startsWith(`${cmd}:`)) return cmd;
  }
  const lower = action.toLowerCase();
  if (
    /^(ahora tiene|hacé que aparezca|hace que aparezca|creá un|crea un|creá una|crea una|eliminá a|elimina a|matá a|mata a|modificá|modifica|desbloqueá|desbloquea|buffeá|buffea|nerfeá|nerfea|dame la fruta|dame haki|cambiá el|cambia el)\b/.test(
      lower,
    )
  ) {
    return 'ORDEN_AUTORIDAD';
  }
  if (/^(simulá|simula|pará|para)\b/.test(lower)) {
    return lower.startsWith('sim') ? 'SIMULA' : 'PAUSA';
  }
  return null;
}

function buildContextPrompt(body: SimulateTurnRequestBody): string {
  const {
    chronicle,
    playerAction,
    advanceMonths,
    roll,
    isTimeSkip,
    timeSkipFocus,
    combatAutoSim,
    godMode,
  } = body;
  const detectedCommand = detectDirectorCommand(playerAction);
  const { year, month } = chronicle.currentDate;
  const p = chronicle.protagonist;
  const protagonistSheet = chronicle.characters.find((c) => c.isProtagonist);
  const canonMode = String(chronicle.rules?.canonMode ?? 'canon_estricto');

  const charBlock = chronicle.characters
    .map((c) => {
      const age = buildAge(c.birthYear, c.birthMonth, year, month);
      const rel = c.relationships
        .map((r) => `${r.targetName}:${r.score >= 0 ? '+' : ''}${r.score}(${r.label})`)
        .join(', ');
      const lastMem = c.memories?.length
        ? c.memories
            .slice(-3)
            .map((m) => `[${m.kind}] ${m.note}`)
            .join('; ')
        : '';
      const fruitInfo = c.devilFruitName ? `${c.devilFruitName} (${c.devilFruitType || '?'})` : 'Sin fruta';
      const bountyInfo = c.bounty && c.bounty > 0 ? `${c.bounty.toLocaleString('es-ES')}₿` : 'Sin recomp.';
      const psych = c.psychology
        ? `Psic: ${c.psychology.temperament || ''} | Valores: ${c.psychology.values || ''}`
        : '';
      return `[${c.id}] ${c.name}${c.alias ? ` «${c.alias}»` : ''} (${c.role}${c.isCrewMember ? `/Nakama${c.crewRole ? ` ${c.crewRole}` : ''}` : ''}${c.isProtagonist ? '/PC' : ''}, ${age}a, ${c.race || 'Humano'}, ${c.status}, en: ${c.location})
  Recomp: ${bountyInfo} | Fruta: ${fruitInfo} | Haki: ${c.hakiSummary || 'Desconocido'} | Estilo: ${c.discipline || '?'} | Téc: ${c.signatureTechnique || '-'}
  Quiere: ${c.wantsConscious} | Necesita: ${c.trueNeed}${psych ? ` | ${psych}` : ''}${lastMem ? ` | Recuerdos: ${lastMem}` : ''}
  ${rel ? `Vínculos: ${rel} | ` : ''}Agenda oculta: ${c.hiddenAgenda}`;
    })
    .join('\n');

  const missionsBlock = (chronicle.missions ?? [])
    .filter((m) => m.status === 'activa' || m.status === 'en_riesgo')
    .map(
      (m) =>
        `[${m.id}] (${m.category}/${m.status}) ${m.title} | ${m.rewardOrCost}${
          m.deadline ? ` | Plazo: ${m.deadline}` : ''
        }`,
    )
    .join('\n');

  const bibleBlock = chronicle.bible
    .map(
      (b) =>
        `[${b.category}${b.category === 'secreto' ? (b.discovered ? ':VISTO' : ':OCULTO') : ''}${
          b.reliability ? `|${b.reliability.toUpperCase()}` : ''
        }] ${b.title}: ${b.content}`,
    )
    .join('\n');

  const timelineBlock = chronicle.timeline
    .slice(-6)
    .map(
      (e) =>
        `A${e.date.year}M${e.date.month} [${e.sceneType}] ${e.title}: ${e.summary}${
          e.offscreenNote ? ` (Off-screen: ${e.offscreenNote})` : ''
        }`,
    )
    .join('\n');

  const pulsesBlock = (chronicle.worldPulses ?? [])
    .slice(-4)
    .map((wp) => `A${wp.date.year}M${wp.date.month} [${wp.visibility}] ${wp.region} — ${wp.headline}: ${wp.detail}`)
    .join('\n');

  const hiddenEventsBlock = (chronicle.hiddenEvents ?? [])
    .filter((ev) => ev.status !== 'resuelto')
    .slice(-4)
    .map((ev) => `[${ev.id}] (${ev.status}) ${ev.region} — ${ev.title}: ${ev.summary}`)
    .join('\n');

  const delayedBlock = (chronicle.delayedConsequences ?? [])
    .filter((dc) => dc.status !== 'resuelta')
    .slice(-5)
    .map((dc) => {
      const due = dc.dueDate ? ` | Vence A${dc.dueDate.year}M${dc.dueDate.month}` : '';
      return `[${dc.id}] (${dc.status}${due}) ${dc.title}: ${dc.seedEvent} -> ${dc.expectedTrigger}`;
    })
    .join('\n');

  const orgsBlock = (chronicle.organizations ?? [])
    .slice(0, 6)
    .map(
      (o) =>
        `[${o.id}] ${o.name} (${o.kind}) | Rep: ${o.reputationScore >= 0 ? '+' : ''}${o.reputationScore} (${o.reputationLabel})`,
    )
    .join('\n');

  const turnsStalled = typeof chronicle.turnsSinceProgress === 'number' ? chronicle.turnsSinceProgress : 0;
  const pacingDirective =
    turnsStalled >= 5
      ? `ALERTA DE RITMO (${turnsStalled} turnos sin cambio estructural): Acelerá los acontecimientos o hacé estallar un conflicto orgánico nacido del mundo.`
      : `Turnos desde último hito real: ${turnsStalled}/5.`;

  const arcsList = chronicle.arcs?.length ? chronicle.arcs : chronicle.currentArc ? [chronicle.currentArc] : [];
  const arcBlock = arcsList
    .map((a) => {
      const isFocus = chronicle.activeArcId ? a.id === chronicle.activeArcId : a === arcsList[0];
      return `[${a.id || 'focus'}]${isFocus ? ' [FOCO]' : ''} (${a.origin}/${a.status}/${a.canonStatus}) ${a.title} — ${a.arcType} · ${a.phase}
  Conflicto: ${a.centralConflict} | En juego: ${a.stakes} | Oposición: ${a.opposingForce}`;
    })
    .join('\n');

  const lastScene = chronicle.scenes[chronicle.scenes.length - 1];
  const lastSceneText = lastScene
    ? `Escena ${lastScene.number} [${lastScene.sceneFormat || 'auto'}] (${lastScene.location}) — ${lastScene.title}:\n${
        lastScene.lines?.length
          ? lastScene.lines
              .slice(-6)
              .map((l) => (l.type === 'dialogue' ? `${l.speaker}: "${l.text}"` : l.text))
              .join('\n')
          : lastScene.narrative.slice(-2).join('\n')
      }`
    : '';

  const recentFormats = chronicle.scenes
    .slice(-5)
    .map((s) => s.sceneFormat || 'auto')
    .join(' -> ');
  const recentTypes = chronicle.scenes
    .slice(-5)
    .map((s) => s.sceneType || 'Social')
    .join(' -> ');

  const attrsText = Object.entries(p.attributes ?? {})
    .map(([k, v]) => `${k}:${v}`)
    .join(' ');
  const fruitText = p.devilFruit?.hasFruit
    ? `${p.devilFruit.name} (${p.devilFruit.type}, dominio ${p.devilFruit.mastery}%${p.devilFruit.awakened ? ', DESPERTADA' : ''}) — Debilidades: ${p.devilFruit.weaknesses}`
    : 'Ninguna (puede nadar)';
  const hk = p.haki;
  const hakiText = `Obs ${hk.kenbunshoku}%${hk.futureSight ? '[Futuro]' : ''} | Arm ${hk.busoshoku}%${hk.emission ? '[Emisión]' : ''}${hk.internalDestruction ? '[DestrInt]' : ''} | Rey ${hk.haoshoku ? `${hk.haoshokuLevel}%${hk.haoshokuCoating ? '[Recubr]' : ''}` : 'No'}`;

  const injuriesText = p.injuries.length
    ? p.injuries.map((i) => `${i.name} (${i.severity}${i.monthsRemaining === null ? ', perm' : `, ${i.monthsRemaining}m`})`).join(' | ')
    : 'Ninguna';

  const skipDirective = isTimeSkip
    ? `ELIPSIS: +${advanceMonths} mes(es). Enfoque: "${timeSkipFocus || 'Navegación y entrenamiento'}". Avanzá edades, heridas y acontecimientos mundiales.`
    : advanceMonths > 0
      ? `AVANCE: +${advanceMonths} mes(es).`
      : 'AVANCE: mismo mes.';

  return `CRÓNICA ONE PIECE: ${chronicle.title} | Época: ${chronicle.eraLabel} | Fecha: Año ${year}, Mes ${month}
MODALIDAD_CANON: ${canonMode === 'canon_estricto' ? 'CANON ESTRICTO (respetar hechos salvo intervención del jugador)' : 'UNIVERSO ALTERNATIVO (libertad total de divergencia)'}
REGLAS: ${JSON.stringify(chronicle.rules)}
SIMULACIÓN_COMBATE_AUTORIZADA: ${combatAutoSim ? 'SI' : 'NO'}
MODO_DIOS_ACTIVO: ${godMode ? 'SI' : 'NO'}
COMANDO_ESPECIAL_DETECTADO: ${detectedCommand ?? 'Ninguno'}

ARCOS:
${arcBlock || 'Sin arcos aún.'}

PROTAGONISTA (${protagonistSheet?.status ?? 'Vivo'}):
Salud ${p.hp}/${p.maxHp} | Aguante ${p.stamina}/${p.maxStamina} | Fatiga ${p.fatigue}% | Berries: ${p.berries}₿ | Recompensa: ${p.bounty}₿ (${p.wantedStatus})
Alias: ${p.alias || 'Ninguno'} | Afiliación: ${p.affiliation} | Tripulación: ${p.crewName} | Barco: ${p.shipName} | Mejoras: ${chronicle.shipUpgrades?.join(', ') || 'Ninguna'}
Mar: ${p.seaRegion} | Ubicación: ${p.location} | Disciplina: ${p.discipline} | Rep: ${p.reputation}
Ficha de la isla: ${islandContext(p.location, chronicle.currentDate.year, chronicle.currentDate.month, chronicle.discovered)}
Personas en esta isla: ${peopleContext(chronicle.npcs, p.location)}
Atributos: ${attrsText}
Fruta del Diablo: ${fruitText}
Haki: ${hakiText}
Técnicas: ${(p.techniques ?? []).join(', ') || 'Ninguna'}
Heridas: ${injuriesText} | Inventario: ${(p.inventory ?? []).join(', ') || 'Vacío'}${
    chronicle.creationProfile
      ? `\nCARTA DE CREACIÓN (INMUTABLE SALVO ORDEN DEL JUGADOR):${
          chronicle.creationProfile.parents ? ` Padres: ${chronicle.creationProfile.parents}.` : ''
        }${
          chronicle.creationProfile.familyAndSiblings
            ? ` Familia: ${chronicle.creationProfile.familyAndSiblings}.`
            : ''
        }${
          chronicle.creationProfile.personality
            ? ` Personalidad: ${chronicle.creationProfile.personality}.`
            : ''
        }${
          chronicle.creationProfile.moralRedLines
            ? ` Límites morales (jamás haría): ${chronicle.creationProfile.moralRedLines}.`
            : ''
        }${
          chronicle.creationProfile.devilFruitChoice === 'ninguna'
            ? ' [NO posee Fruta del Diablo — no asignarle una].'
            : chronicle.creationProfile.devilFruitChoice === 'descubrir'
              ? ' [Sin fruta al inicio — desea descubrir una en la aventura].'
              : ''
        }${
          chronicle.creationProfile.dynamicAnswers?.length
            ? ` Detalles confirmados: ${chronicle.creationProfile.dynamicAnswers
                .map((d) => `${d.contextTag}: ${d.answer}`)
                .join(' | ')}`
            : ''
        }`
      : ''
  }${
    chronicle.adventurePreferences
      ? `\nPREFERENCIAS DE AVENTURA: Conocer Sombrero de Paja=${chronicle.adventurePreferences.meetStrawHats} | Tripulación propia=${chronicle.adventurePreferences.formOwnCrew ? 'Sí' : 'No'} | Protagonismo canon=${chronicle.adventurePreferences.canonProminence} | Mundo peligroso=${chronicle.adventurePreferences.dangerousWorld ? 'Sí' : 'No'} | Consecuencias permanentes=${chronicle.adventurePreferences.permanentConsequences ? 'Sí' : 'No'} | Pesos=${JSON.stringify(chronicle.adventurePreferences.focusWeights ?? {})}`
      : ''
  }

ELENCO Y TRIPULACIÓN:
${charBlock}

MISIONES / DEUDAS / OBJETIVOS:
${missionsBlock || 'Ninguna'}

BIBLIA DE CONTINUIDAD:
${bibleBlock}

PULSOS DEL MUNDO (PERIÓDICO MUNDIAL / RUMORES):
${pulsesBlock || 'Ninguno'}

EVENTOS OCULTOS (SOLO DIRECTOR):
${hiddenEventsBlock || 'Ninguno'}

CONSECUENCIAS DIFERIDAS:
${delayedBlock || 'Ninguna'}

ORGANIZACIONES Y REPUTACIÓN:
${orgsBlock || 'Ninguna'}

ANTI-REPETICIÓN: Formatos recientes: ${recentFormats} | Tipos recientes: ${recentTypes}
RELOJ DE PROGRESO: ${pacingDirective}

EVENTOS RECIENTES:
${timelineBlock}

ÚLTIMA ESCENA:
${lastSceneText}

TIRADA D20: ${roll ? JSON.stringify(roll) : 'Sin tirada'}
${skipDirective}
ACCIÓN EXACTA DEL JUGADOR: "${playerAction}"`;
}

const MAX_CONFIRMED_TURN_CACHE = 100;
const confirmedTurnCache = new Map<
  string,
  { update: TurnUpdatePayload; attemptsUsed: number; model: string; confirmedAt: string }
>();

function cacheConfirmedTurn(
  turnId: string,
  entry: { update: TurnUpdatePayload; attemptsUsed: number; model: string },
): void {
  if (confirmedTurnCache.size >= MAX_CONFIRMED_TURN_CACHE) {
    const oldestKey = confirmedTurnCache.keys().next().value;
    if (oldestKey) confirmedTurnCache.delete(oldestKey);
  }
  confirmedTurnCache.set(turnId, { ...entry, confirmedAt: new Date().toISOString() });
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'La clave de Gemini no es válida o no tiene permisos.' };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'Se alcanzó el límite temporal del narrador. Inténtalo en unos segundos.' };
  }
  if (rawMessage.includes('TimeoutError') || rawMessage.toLowerCase().includes('timed out') || rawMessage.toLowerCase().includes('aborted')) {
    return { status: 504, message: 'El narrador tardó demasiado en responder. Inténtalo de nuevo.' };
  }
  return { status: 502, message: `No se pudo generar la escena: ${rawMessage.slice(0, 240)}` };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: DEFAULT_NARRATOR_MODEL,
      domain: 'one-piece',
    });
  });

  app.get('/api/diagnostics/turns', (_req, res) => {
    res.json({ model: DEFAULT_NARRATOR_MODEL, diagnostics: getRecentTurnDiagnostics() });
  });

  app.post('/api/character-followups', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Se requiere GEMINI_API_KEY para generar preguntas inteligentes con IA.',
      });
      return;
    }
    const { summary } = req.body ?? {};
    if (typeof summary !== 'string' || !summary.trim()) {
      res.status(400).json({ error: 'Falta el resumen del personaje para generar preguntas.' });
      return;
    }
    try {
      const schema = {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                contextTag: { type: 'string' },
                question: { type: 'string' },
              },
              required: ['contextTag', 'question'],
            },
          },
        },
        required: ['questions'],
      };
      const interaction = await ai.interactions.create({
        model: DEFAULT_NARRATOR_MODEL,
        system_instruction:
          'Sos un diseñador narrativo experto en One Piece (Eiichiro Oda). Generá exactamente 3 preguntas cortas, inteligentes y dependientes de lo que respondió el jugador sobre su protagonista. Por ejemplo, si es hijo de Shanks preguntá por su trato con Benn Beckman o si su origen es público o secreto; si es Marine preguntá por su tipo de Justicia y base. Prohibido inventar poderes o hechos: solo preguntá para que el jugador decida. Español natural rioplatense/neutro. Solo JSON válido.',
        input: `Resumen actual del protagonista:\n${summary.slice(0, 2600)}\n\nDevolvé 3 preguntas específicas que aún no estén respondidas.`,
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });
      const text = (interaction.output_text ?? '').trim();
      const parsed = JSON.parse(text) as {
        questions?: Array<{ contextTag?: string; question?: string }>;
      };
      const questions = Array.isArray(parsed?.questions)
        ? parsed.questions
            .filter(
              (q) =>
                typeof q?.contextTag === 'string' &&
                q.contextTag.trim().length > 0 &&
                typeof q?.question === 'string' &&
                q.question.trim().length > 0,
            )
            .slice(0, 4)
            .map((q, i) => ({
              id: `ai-q-${Date.now()}-${i}`,
              contextTag: q.contextTag!.trim().slice(0, 48),
              question: q.question!.trim().slice(0, 280),
            }))
        : [];
      if (questions.length === 0) {
        res.status(422).json({ error: 'No se pudieron validar las preguntas generadas.' });
        return;
      }
      res.json({ questions });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/simulate-turn', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'El narrador requiere que GEMINI_API_KEY esté configurada en Ajustes > Secrets.',
      });
      return;
    }

    const {
      chronicle,
      playerAction,
      advanceMonths,
      roll,
      isTimeSkip,
      timeSkipFocus,
      combatAutoSim,
      godMode,
      turnId: clientTurnId,
    } = req.body ?? {};

    if (!chronicle || typeof chronicle !== 'object' || !chronicle.protagonist || !Array.isArray(chronicle.characters)) {
      res.status(400).json({ error: 'El estado de la crónica no es válido.' });
      return;
    }
    if (typeof playerAction !== 'string' || !playerAction.trim()) {
      res.status(400).json({ error: 'Escribe una acción o elige una opción antes de continuar.' });
      return;
    }
    if (playerAction.length > 4000) {
      res.status(400).json({ error: 'La acción supera el límite de 4000 caracteres.' });
      return;
    }

    const turnId =
      typeof clientTurnId === 'string' && clientTurnId.trim().length > 0
        ? clientTurnId.trim().slice(0, 120)
        : `turn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const cached = confirmedTurnCache.get(turnId);
    if (cached) {
      res.json({
        turnId,
        update: cached.update,
        meta: { model: cached.model, attemptsUsed: cached.attemptsUsed, replayedFromCache: true },
      });
      return;
    }

    const safeMonths = Number.isFinite(Number(advanceMonths))
      ? Math.max(0, Math.min(120, Math.round(Number(advanceMonths))))
      : 0;

    try {
      const prompt = buildContextPrompt({
        chronicle,
        playerAction: playerAction.trim(),
        advanceMonths: safeMonths,
        roll,
        isTimeSkip: Boolean(isTimeSkip),
        timeSkipFocus: typeof timeSkipFocus === 'string' ? timeSkipFocus.slice(0, 400) : undefined,
        combatAutoSim: Boolean(combatAutoSim),
        godMode: Boolean(godMode),
      });

      const speedPref = String(chronicle.rules?.responseSpeed ?? 'equilibrado');
      const thinkingLevel: 'minimal' | 'low' | 'medium' =
        speedPref === 'rapido'
          ? 'minimal'
          : speedPref === 'profundo'
            ? 'medium'
            : Boolean(isTimeSkip) || Boolean(combatAutoSim) || safeMonths >= 3
              ? 'low'
              : 'minimal';

      const result = await runTurnGenerationPipeline({
        ai,
        turnId,
        prompt,
        systemInstruction: SYSTEM_INSTRUCTION,
        thinkingLevel,
      });

      if (!result.ok) {
        if (result.stage === 'api_error' && result.rawError) {
          const mapped = mapGeminiError(result.rawError);
          res.status(mapped.status).json({
            error: mapped.message,
            diagnostic: {
              turnId,
              stage: result.stage,
              model: result.model,
              attemptsUsed: result.attemptsUsed,
              errorName: result.lastErrorName,
              validationErrors: result.validationErrors.slice(0, 6),
              diagnosticsIds: result.diagnosticsIds,
            },
          });
          return;
        }
        res.status(422).json({
          error:
            result.stage === 'json_parse'
              ? `El narrador devolvió un JSON inválido tras ${result.attemptsUsed} intento(s). El estado no se modificó.`
              : `La escena no cumplió la estructura requerida tras ${result.attemptsUsed} intento(s). El estado no se modificó.`,
          diagnostic: {
            turnId,
            stage: result.stage,
            model: result.model,
            attemptsUsed: result.attemptsUsed,
            errorName: result.lastErrorName,
            validationErrors: result.validationErrors.slice(0, 6),
            diagnosticsIds: result.diagnosticsIds,
          },
        });
        return;
      }

      const validatedUpdate: TurnUpdatePayload = {
        ...result.update,
        isAuthorityOrder:
          typeof result.update.isAuthorityOrder === 'boolean'
            ? result.update.isAuthorityOrder
            : Boolean(godMode),
      };

      cacheConfirmedTurn(turnId, {
        update: validatedUpdate,
        attemptsUsed: result.attemptsUsed,
        model: result.model,
      });

      res.json({
        turnId,
        update: validatedUpdate,
        meta: {
          model: result.model,
          attemptsUsed: result.attemptsUsed,
          replayedFromCache: false,
          diagnosticsIds: result.diagnosticsIds,
        },
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bitácora del Gran Azul escuchando en http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Error al iniciar el servidor:', err);
  process.exit(1);
});
