import { peopleContext } from './src/simulation/world';
import { islandContext } from './src/simulation/islands';
import { buildWorldNewsContext } from './src/simulation/newspaper';
import { formatBountyShort } from './src/simulation/bountySystem';
import { buildDirectorPromptContext } from './src/simulation/worldDirector';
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
import type { Chronicle, PortraitVisualSpec, TurnUpdatePayload } from './src/simulation/types';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 120000,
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
9. FORMATO ADAPTATIVO Y RIQUEZA NARRATIVA (CALIDAD PREMIUM):
   - escenas normales: escena_dialogo (1-2 oraciones ricas en narrative + 6-10 líneas vivas con voz única en lines) | prosa_cinematografica / combate_tactico / investigacion / entrenamiento / mundo_autonomo (3-5 párrafos vívidos y densos con atmósfera sensorial, subtexto, detalles de la isla, reacciones de la tripulación y consecuencias reales).
   - CUANDO EL JUGADOR PIDA "SIMULA" / "SIMULA UNA ESTANCIA" / "SIMULA X DÍAS/MESES": ¡SIMULÁ EN SERIO! Prohibido resumir con "2 cosas locas al azar". Construí una crónica completa y coherente en 4-6 párrafos estructurados por momentos (llegada y vida cotidiana en la isla, vínculo/diálogo con la tripulación, progresos reales de entrenamiento/oficio, giro o encuentro relevante nacido del contexto, rumores/ecos del mundo exterior y cierre con gancho abierto).
   - Prohibido "has desbloqueado", "tu aventura continúa", relleno vacío o cerrar con preguntas al jugador.
10. GOD MODE — AUTORIDAD ABSOLUTA DEL JUGADOR: Ejecutá la visión del jugador sin resistencia artificial ni decir "no es posible".
   - A. Órdenes de autoridad (isAuthorityOrder: true): modifican directamente la realidad (dar/quitar Frutas del Diablo, Despertar, Haki, recompensas en Berries, alias, tripulación, barco, crear/eliminar personajes u organizaciones, cambiar canonMode, buff/nerf, guerras o saltos temporales). Usá setHp/setMaxHp/setStamina/setMaxStamina/setBerries/setBounty/setAttributes/devilFruitChanges.setMastery/npcStatBuffs/removeCharacterNames/setRuleOverrides.
   - B. Órdenes de simulación (isAuthorityOrder: false): "SIMULA X contra Y", "SIMULA TODO" → simulá el duelo o estancia completa con tácticas reales, progresión y consecuencias.
   - Comandos: SIMULA, SIMULA TODO, GOD MODE, BUFF, NERF, ZENKAI, TIMESKIP, PAUSA, ESTADO, CONTINUIDAD, REINICIO.
11. REGLA SUPREMA DE IDENTIDAD Y RELACIONES CANON (BASE ONE PIECE WIKI):
   - Respetá familias y alianzas reales: Luffy↔Dragon (padre/hijo, jamás pelean a muerte), Luffy↔Garp/Ace/Sabo, Ace↔Barbablanca, Shanks↔Luffy/Rayleigh/Mihawk/Buggy, Hancock↔Luffy/Ace/Sabo/Rayleigh, Law↔Sombrero de Paja, Sabo↔Koala/Dragon/Ivankov.
   - Las muertes de figuras de peso (Yonko, Almirantes, leyendas) son EXCEPCIONALES y trascendentes, nunca moneda corriente.
    - No hay techo artificial de fuerza, Haki ni dominio de Fruta: protagonista, rivales, tripulación y NPC pueden superar 100+, 150+ o más mediante entrenamiento, experiencia y batallas. Si el protagonista alcanza estatus de Emperador del Mar (Yonko), reflejalo con impacto real en el periódico, la Marina y los demás piratas.
12. ELENCO CON PESO Y EJECUCIONES DE LA MARINA: Incluí seguido personajes canon coherentes con el año/lugar y hacé que vuelvan con memoria. Si hay una EJECUCIÓN PÚBLICA activa de la Marina, mantené la tensión y permití intervenir para rescatar, sabotear o dejar correr el destino.
13. BARCO Y ROLES: Las mejoras del barco y los roles de la tripulación tienen efecto real en escena.
14. VARIEDAD Y ROMANCE CON VOZ PROPIA: Combiná exploración, humor, misterio, vínculos, política y romance realista entre adultos. Nunca escribas escenas románticas genéricas: respetá siempre la personalidad única del personaje (ej. Nico Robin con ironía serena, ternura contenida, inteligencia y picardía en voz baja; Boa Hancock regia e intensa; Nami despierta y juguetona) con intimidad madura y elegante mediante fundido a negro no gráfico.
15. COMBATE: Solo cuando empieza una pelea física real agregá "combat". Si el contexto incluye "ÚLTIMO COMBATE RESUELTO", continuá narrando sus consecuencias reales sin ignorarla ni reescribirla.
16. GENTE CON VIDA PROPIA: Las "Personas en esta isla" están realmente ahí con su agenda propia. Nunca decidas qué piensa, siente o dice el protagonista.

SALIDA (SOLO JSON VÁLIDO, SIN MARKDOWN; omití campos opcionales vacíos sin cambios):
Incluí 2 a 4 choices genuinamente divergentes con id, label, intent, risk, attribute, advanceMonths y requiresRoll.
Campos disponibles de protagonistDelta: hpDelta, maxHpDelta, staminaDelta, maxStaminaDelta, fatigueDelta, berriesDelta, bountyDelta, setHp, setMaxHp, setStamina, setMaxStamina, setBerries, setBounty, wantedStatus, alias, crewName, shipName, seaRegion, reputation, location, status, inventoryAdd, inventoryRemove, techniqueAdd, attributeChanges, newInjuries, healInjuryNames, devilFruitChanges ({hasFruit, name, type, masteryDelta, setMastery, awakened, description, weaknesses}), hakiChanges ({kenbunshokuDelta, busoshokuDelta, haoshokuLevelDelta, haoshoku, futureSight, emission, internalDestruction, haoshokuCoating}).
Valores exactos permitidos:
- sceneType / choices[].intent: Cotidiana | Entrenamiento | Social | Exploración | Combate | Clímax | Elipsis
- sceneFormat: prosa_cinematografica | escena_dialogo | combate_tactico | investigacion | entrenamiento | mundo_autonomo
- choices[].risk: Bajo | Moderado | Alto | attribute: fuerza | velocidad | resistencia | intelecto | percepcion | voluntad | carisma
- wantedStatus: Sin recompensa | Vivo o Muerto | Solo Vivo | Desconocido
- status de PERSONAJE (protagonistDelta.status, characterArcUpdates[].status, npcStatBuffs[].status): Vivo | Desaparecido | Herido grave | Capturado | Fallecido (NUNCA uses "activo" aquí; "activo" es solo para arcUpdates[].status)
- newInjuries[].severity: Leve | Moderada | Grave | Permanente
- devilFruitChanges.type: Ninguna | Paramecia | Zoan | Zoan Antigua | Zoan Mitológica | Logia (+ Desconocida en newCharacters)
- newCharacters[].role: Tripulación | Familia | Aliado | Rival | Mentor | Neutral | Marina / Gobierno | Antagonista
- newBibleEntries[].category: ambientacion | reglas | conocido | secreto | nota_jugador | reliability: confirmado | incompleto | antiguo | manipulado | falso | rumor
- newMissions[].category: mision | contrato | deuda | objetivo | missionUpdates[].status: activa | en_riesgo | completada | fallida
- worldPulses[].visibility: publico | rumor | oculto | newHiddenEvents[].status: latente | en_curso | cruzado | resuelto
- newOrganizations[].kind: Marina | Gobierno Mundial | Piratas / Yonko | Shichibukai | Revolucionarios | Cipher Pol | Crimen | Reino | Original
- newArcs[].origin: canon | alternativo | personal | arcType: Investigación | Exploración | Política | Supervivencia | Navegación | Conspiración | Entrenamiento | Conflicto personal | Guerra / Clímax
- arcUpdates[].status: activo | latente | concluido | phase: Planteamiento | Escalada | Revelación | Crisis | Desenlace
- combat.fruit: ninguna | logia | goma | paramecia | combat.terrain: Cubierta | Orilla del mar | Lluvia | Ciudad | Zona con kairoseki`;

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
    newspaperArticles?: Chronicle['newspaperArticles'];
    worldEvents?: Chronicle['worldEvents'];
    yonkoSeats?: string[];
    bountyRecords?: Chronicle['bountyRecords'];
    worldDirector?: Chronicle['worldDirector'];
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

  const protagonistLocation = (p.location || '').toLowerCase();
  const yonkoSet = new Set(chronicle.yonkoSeats ?? []);
  const prioritizedChars = [...chronicle.characters]
    .sort((a, b) => {
      const score = (c: (typeof chronicle.characters)[number]) => {
        if (c.isProtagonist) return 1000;
        if (c.isCrewMember) return 850;
        let s = 0;
        if (protagonistLocation && c.location.toLowerCase().includes(protagonistLocation)) s += 400;
        if (yonkoSet.has(c.id)) s += 260;
        if (c.relationships.length > 0) s += 220;
        if (c.memories && c.memories.length > 0) s += 160;
        if (c.status === 'Fallecido' || c.status === 'Capturado') s += 90;
        if ((c.bounty ?? 0) >= 100_000_000) s += 70;
        return s;
      };
      return score(b) - score(a);
    })
    .slice(0, 18);

  const charBlock = prioritizedChars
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
      const bountyInfo = c.bounty && c.bounty > 0 ? formatBountyShort(c.bounty) : 'Sin recomp.';
      const yonkoTag = yonkoSet.has(c.id) ? '/YONKO' : '';
      const psych = c.psychology
        ? `Psic: ${c.psychology.temperament || ''} | Valores: ${c.psychology.values || ''}`
        : '';
      return `[${c.id}] ${c.name}${c.alias ? ` «${c.alias}»` : ''} (${c.role}${c.isCrewMember ? `/Nakama${c.crewRole ? ` ${c.crewRole}` : ''}` : ''}${c.isProtagonist ? '/PC' : ''}${yonkoTag}, ${age}a, ${c.race || 'Humano'}, ${c.status}, en: ${c.location})
  Recomp: ${bountyInfo} | Fruta: ${fruitInfo} | Haki: ${c.hakiSummary || 'Desconocido'} | Estilo: ${c.discipline || '?'} | Téc: ${c.signatureTechnique || '-'}
  Quiere: ${c.wantsConscious} | Necesita: ${c.trueNeed}${psych ? ` | ${psych}` : ''}${lastMem ? ` | Recuerdos: ${lastMem}` : ''}
  ${rel ? `Vínculos: ${rel} | ` : ''}Agenda oculta: ${c.hiddenAgenda}`;
    })
    .join('\n');

  const yonkoSummary = (chronicle.yonkoSeats ?? [])
    .map((id) => {
      const ch = chronicle.characters.find((c) => c.id === id);
      return ch ? `${ch.name} (${formatBountyShort(ch.bounty ?? 0)})` : null;
    })
    .filter(Boolean)
    .join(' · ');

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

  const newsBlock = buildWorldNewsContext(chronicle as unknown as Chronicle, 6);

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

  const freeDirective = (chronicle.rules as { freeMode?: boolean }).freeMode
    ? `MODO LIBERTAD TOTAL (prevalece sobre las reglas de formato y ritmo): el jugador puede intentar cualquier cosa. Seguí su iniciativa sin redirigirlo a misiones ni rechazar ideas; improvisá con audacia, personajes, giros y detalles que él no pidió. Escribí 5 a 9 párrafos. No fuerces encuentros de la Marina. Las consecuencias y el sistema de poder se mantienen.`
    : '';
  const skipDirective = isTimeSkip
    ? `ELIPSIS: +${advanceMonths} mes(es). Enfoque: "${timeSkipFocus || 'Navegación y entrenamiento'}". Avanzá edades, heridas y acontecimientos mundiales. El salto es real: narrá 6 a 10 párrafos por etapas que cubran TODO el período (progreso concreto del protagonista, qué vivió cada nakama, qué fue de rivales y conocidos, y cómo cambió el mundo) y terminá en la nueva situación.`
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

DIRECTOR DEL MUNDO (ESTADO VIVO + ÚLTIMO COMBATE RESUELTO):
${buildDirectorPromptContext(chronicle as unknown as Chronicle)}

ELENCO Y TRIPULACIÓN:
${charBlock}

MISIONES / DEUDAS / OBJETIVOS:
${missionsBlock || 'Ninguna'}

BIBLIA DE CONTINUIDAD:
${bibleBlock}

EMPERADORES DEL MAR (YONKO ACTUALES):
${yonkoSummary || 'Equilibrio histórico sin especificar'}

DIARIO ECONÓMICO MUNDIAL (ÚLTIMAS NOTICIAS VINCULADAS A HECHOS REALES — recordá estas noticias si el jugador encuentra a los personajes involucrados):
${newsBlock}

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
${freeDirective}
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
          thinking_level: 'low',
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

  app.post('/api/portrait-spec', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Se requiere GEMINI_API_KEY para diseñar un retrato personalizado.',
      });
      return;
    }
    const { name, alias, role, occupation, race, discipline, devilFruitName, devilFruitType, status } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Falta el nombre del personaje.' });
      return;
    }

    const pickOne = <T extends string>(val: unknown, allowed: readonly T[], fallback: T): T =>
      typeof val === 'string' && (allowed as readonly string[]).includes(val) ? (val as T) : fallback;

    const ALLOWED_ARCHETYPES = ['pirata', 'capitan', 'emperador', 'espadachin', 'marine', 'revolucionario', 'cazarrecompensas', 'medico', 'navegante', 'civil'] as const;
    const ALLOWED_HAIR = ['despeinado', 'corto', 'largo', 'puntas', 'rasta', 'coleta', 'rapado', 'ondulado'] as const;
    const ALLOWED_EYES = ['fiero', 'sereno', 'sonriente', 'astuto', 'cansado', 'intenso'] as const;
    const ALLOWED_EXPR = ['sonrisa', 'serio', 'desafiante', 'calma', 'burla'] as const;
    const ALLOWED_HATS = ['ninguno', 'paja', 'vaquero', 'tricornio', 'gorra_marine', 'bandana', 'capucha', 'corona'] as const;
    const ALLOWED_SCARS = ['ninguna', 'ojo', 'mejilla', 'cruz', 'ceja'] as const;
    const ALLOWED_BEARD = ['ninguno', 'barba', 'bigote', 'perilla', 'barba_larga'] as const;
    const ALLOWED_ACC = ['ninguno', 'parche', 'gafas', 'collar', 'pendientes', 'cuernos', 'cicatriz_pecho'] as const;
    const ALLOWED_COAT = ['abrigo_capitan', 'chaleco', 'capa', 'uniforme_marine', 'kimono', 'gabardina', 'tunica'] as const;
    const ALLOWED_AURA = ['ninguna', 'fuego', 'humo', 'relampago', 'oscuridad', 'haki', 'viento', 'hielo', 'mar'] as const;
    const ALLOWED_BG = ['sepia', 'marino', 'tormenta', 'brasa', 'carmesi', 'ambar'] as const;

    const hexColor = (val: unknown, fallback: string) =>
      typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim()) ? val.trim() : fallback;

    const seed = Math.abs(
      Array.from(name.trim()).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7),
    ) % 100000;

    try {
      // Compact flat schema (zero enum arrays) so Gemini never hits state limits
      const schema = {
        type: 'object',
        properties: {
          archetype: { type: 'string' },
          hairStyle: { type: 'string' },
          hairColor: { type: 'string' },
          skinTone: { type: 'string' },
          eyeStyle: { type: 'string' },
          expression: { type: 'string' },
          hat: { type: 'string' },
          hatColor: { type: 'string' },
          scar: { type: 'string' },
          facialHair: { type: 'string' },
          accessory: { type: 'string' },
          coatStyle: { type: 'string' },
          coatColor: { type: 'string' },
          aura: { type: 'string' },
          bgTone: { type: 'string' },
        },
        required: ['archetype', 'hairStyle', 'hairColor', 'skinTone', 'expression', 'hat', 'scar', 'coatStyle', 'coatColor', 'aura', 'bgTone'],
      };

      const interaction = await ai.interactions.create({
        model: DEFAULT_NARRATOR_MODEL,
        system_instruction: `Diseñás fichas visuales para carteles de SE BUSCA al estilo manga/tinta de One Piece. Devolvé solo JSON válido usando exactamente estos valores:
- archetype: ${ALLOWED_ARCHETYPES.join(' | ')}
- hairStyle: ${ALLOWED_HAIR.join(' | ')}
- eyeStyle: ${ALLOWED_EYES.join(' | ')}
- expression: ${ALLOWED_EXPR.join(' | ')}
- hat: ${ALLOWED_HATS.join(' | ')}
- scar: ${ALLOWED_SCARS.join(' | ')}
- facialHair: ${ALLOWED_BEARD.join(' | ')}
- accessory: ${ALLOWED_ACC.join(' | ')}
- coatStyle: ${ALLOWED_COAT.join(' | ')}
- aura: ${ALLOWED_AURA.join(' | ')}
- bgTone: ${ALLOWED_BG.join(' | ')}
- hairColor, skinTone, hatColor, coatColor: colores hex de 6 dígitos (ej. #231F20, #E0B589, #8A2C22).`,
        input: `Personaje: ${name}${alias ? ` «${alias}»` : ''} | Rol: ${role || 'Pirata'} | Ocupación: ${occupation || ''} | Raza: ${race || 'Humano'} | Disciplina: ${discipline || ''} | Fruta: ${devilFruitName || 'Ninguna'} (${devilFruitType || 'Ninguna'}) | Estado: ${status || 'Vivo'}`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: { type: 'text', mime_type: 'application/json', schema },
      });

      const parsed = JSON.parse((interaction.output_text ?? '').trim()) as Record<string, unknown>;
      const spec: PortraitVisualSpec = {
        seed,
        archetype: pickOne(parsed.archetype, ALLOWED_ARCHETYPES, 'pirata'),
        hairStyle: pickOne(parsed.hairStyle, ALLOWED_HAIR, 'despeinado'),
        hairColor: hexColor(parsed.hairColor, '#241F1B'),
        skinTone: hexColor(parsed.skinTone, '#E0B48C'),
        eyeStyle: pickOne(parsed.eyeStyle, ALLOWED_EYES, 'fiero'),
        expression: pickOne(parsed.expression, ALLOWED_EXPR, 'desafiante'),
        hat: pickOne(parsed.hat, ALLOWED_HATS, 'ninguno'),
        hatColor: hexColor(parsed.hatColor, '#C89D54'),
        scar: pickOne(parsed.scar, ALLOWED_SCARS, 'ninguna'),
        facialHair: pickOne(parsed.facialHair, ALLOWED_BEARD, 'ninguno'),
        accessory: pickOne(parsed.accessory, ALLOWED_ACC, 'ninguno'),
        coatStyle: pickOne(parsed.coatStyle, ALLOWED_COAT, 'abrigo_capitan'),
        coatColor: hexColor(parsed.coatColor, '#1D334A'),
        aura: pickOne(parsed.aura, ALLOWED_AURA, 'ninguna'),
        bgTone: pickOne(parsed.bgTone, ALLOWED_BG, 'sepia'),
      };
      res.json({ spec });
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
      const thinkingLevel: 'low' | 'medium' =
        speedPref === 'rapido'
          ? 'low'
          : speedPref === 'profundo'
            ? 'medium'
            : Boolean(isTimeSkip) || Boolean(combatAutoSim) || safeMonths >= 3
              ? 'low'
              : 'low';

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
