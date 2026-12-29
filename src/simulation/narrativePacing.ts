import type {
  Chronicle,
  NarrativeBeat,
  NarrativePacingState,
} from './types';

export const NARRATIVE_BEAT_LABELS: Record<NarrativeBeat, string> = {
  exploracion: 'Exploración',
  conversacion: 'Conversación',
  humor: 'Humor y chispa',
  descubrimiento: 'Descubrimiento',
  misterio: 'Misterio',
  tension: 'Tensión creciente',
  sorpresa: 'Sorpresa',
  combate: 'Combate',
  consecuencia: 'Consecuencias',
  descanso: 'Calma y descanso',
};

const QUIET_BEATS = new Set<NarrativeBeat>(['conversacion', 'humor', 'descanso']);
const HIGH_BEATS = new Set<NarrativeBeat>(['tension', 'sorpresa', 'combate']);

function inferBeatFromText(sceneType: string, text: string): NarrativeBeat {
  const t = text.toLowerCase();
  if (sceneType === 'Combate' || /espada|golpe|batalla|emboscada|haki|duelo/.test(t)) return 'combate';
  if (sceneType === 'Cotidiana' || /descanso|fogata|banquete|siesta|taberna tranquila/.test(t)) return 'descanso';
  if (/risa|broma|carcajada|absurdo|discusi[oó]n c[oó]mica/.test(t)) return 'humor';
  if (/descubr|mapa|ruina|poneglyph|pista|tesoro/.test(t)) return 'descubrimiento';
  if (/misterio|sombra|secreto|extrañ|enigma|sospecha/.test(t)) return 'misterio';
  if (/sorpresa|inesperad|de repente|nadie esperaba/.test(t)) return 'sorpresa';
  if (/consecuencia|despu[eé]s del|repercusi[oó]n|cicatriz/.test(t)) return 'consecuencia';
  if (sceneType === 'Social' || /charla|conversaci[oó]n|promesa/.test(t)) return 'conversacion';
  if (sceneType === 'Clímax' || /cerco|amenaza|tensi[oó]n|acorral/.test(t)) return 'tension';
  return 'exploracion';
}

function buildGuidanceForBeat(beat: NarrativeBeat, foreshadow?: string): string {
  switch (beat) {
    case 'descanso':
      return 'MOMENTO DE RESPIRO Y VÍNCULO: baja las revoluciones. Da peso real a una charla humana, una comida compartida o un gesto con la tripulación. Prohibido forzar pelea.';
    case 'humor':
      return 'TOQUE DE HUMOR Y HUMANIDAD: resalta roces cómicos, manías de los nakamas o ironías del puerto. Mantén voces distintas para cada NPC.';
    case 'conversacion':
      return 'ESCENA DE DIÁLOGO CON IDENTIDAD: evita frases genéricas. Cada personaje habla según su historia y objetivos; deja que el jugador decida qué responde o siente.';
    case 'descubrimiento':
      return 'HALLAZGO MEMORABLE: recompensa la curiosidad del jugador con un detalle nuevo del mundo, una pista real o un lugar nunca visto. No repitas información ya sabida.';
    case 'misterio':
      return 'GANCHO DE INTRIGA: siembra un detalle inquietante o sin resolver que despierte curiosidad antes de detonar un gran suceso.';
    case 'tension':
      return 'TENSIÓN EN AUMENTO: prepara el terreno con señales claras (miradas, silencio, presencia enemiga o reloj corriendo). No lances un combate gratuito sin causa.';
    case 'sorpresa':
      return 'GIRO INESPERADO COHERENTE: introduce un cambio memorable atado al estado real del mundo (una aparición, una noticia o una consecuencia pasada).';
    case 'combate':
      return 'MOMENTO DE ACCIÓN DECISIVA: narra con claridad táctica y ritmo ágil; evita relleno largo.';
    case 'consecuencia':
      return 'ECOS Y REPERCUSIONES: muestra cómo las decisiones y peleas recientes cambiaron el ambiente, los rumores o las relaciones.';
    default:
      return foreshadow
        ? `EXPLORACIÓN CON GANCHO: da atmósfera a la isla y deja asomar suavemente esta pista: ${foreshadow}.`
        : 'EXPLORACIÓN VIVA: presenta escenas con textura sensorial, lugares únicos y libertad total para elegir el siguiente paso.';
  }
}

/**
 * Analiza la historia reciente y calcula el siguiente beat narrativo ideal
 * para evitar monotonía, peleas infinitas o escenas planas.
 */
export function evaluateNarrativePacing(chronicle: Chronicle, overrideBeat?: NarrativeBeat): NarrativePacingState {
  const prev = chronicle.worldDirector?.pacingState;
  const scenes = chronicle.scenes ?? [];
  const lastScene = scenes.at(-1);
  const recentText = lastScene ? `${lastScene.title} ${lastScene.narrative.join(' ')}` : '';
  const detectedBeat =
    overrideBeat ??
    (lastScene ? inferBeatFromText(lastScene.sceneType, recentText) : 'exploracion');

  const recentBeats = [...(prev?.recentBeats ?? []), detectedBeat].slice(-8);
  const turnsSinceCombat = detectedBeat === 'combate' ? 0 : (prev?.turnsSinceCombat ?? 2) + 1;
  const turnsSinceQuiet = QUIET_BEATS.has(detectedBeat) ? 0 : (prev?.turnsSinceQuiet ?? 1) + 1;
  const turnsSinceSurprise = detectedBeat === 'sorpresa' ? 0 : (prev?.turnsSinceSurprise ?? 2) + 1;

  const heat = chronicle.worldDirector?.islandHeat ?? 15;
  const activeConflicts = (chronicle.worldDirector?.activeEvents ?? []).filter((e) =>
    ['conflicto_local', 'operacion_marina', 'encuentro_rival', 'conflicto_npc'].includes(e.type),
  ).length;
  const pendingDelayed = (chronicle.delayedConsequences ?? []).filter((d) => d.status !== 'resuelta').length;
  const crewMoraleAvg = (() => {
    const crew = chronicle.characters.filter((c) => c.isCrewMember && !c.isProtagonist && c.crewProfile);
    if (!crew.length) return 65;
    return Math.round(crew.reduce((acc, c) => acc + (c.crewProfile?.morale ?? 65), 0) / crew.length);
  })();

  // Intensity wave (dopaminergic tension → climax → release → new hook)
  let intensity = Math.round(heat * 0.45 + activeConflicts * 10 + pendingDelayed * 5);
  if (detectedBeat === 'combate') intensity += 28;
  else if (detectedBeat === 'tension' || detectedBeat === 'sorpresa') intensity += 18;
  else if (QUIET_BEATS.has(detectedBeat)) intensity -= 22;
  intensity = Math.max(10, Math.min(100, intensity));

  // Decide the ideal next beat for dynamic contrast
  let recommendedNextBeat: NarrativeBeat = 'exploracion';
  const lastTwoHigh = recentBeats.slice(-2).every((b) => HIGH_BEATS.has(b));
  if (detectedBeat === 'combate') {
    recommendedNextBeat = 'consecuencia';
  } else if (detectedBeat === 'consecuencia' || lastTwoHigh || turnsSinceQuiet >= 3) {
    recommendedNextBeat = crewMoraleAvg < 55 ? 'conversacion' : recentBeats.at(-2) === 'descanso' ? 'humor' : 'descanso';
  } else if (QUIET_BEATS.has(detectedBeat)) {
    recommendedNextBeat = pendingDelayed > 0 || activeConflicts > 0 ? 'misterio' : 'descubrimiento';
  } else if (detectedBeat === 'misterio') {
    recommendedNextBeat = turnsSinceSurprise >= 3 ? 'sorpresa' : 'tension';
  } else if (detectedBeat === 'descubrimiento') {
    recommendedNextBeat = activeConflicts > 0 ? 'tension' : 'conversacion';
  } else if (detectedBeat === 'tension') {
    recommendedNextBeat = turnsSinceCombat >= 3 && heat >= 55 ? 'combate' : 'sorpresa';
  } else if (detectedBeat === 'sorpresa') {
    recommendedNextBeat = activeConflicts > 0 ? 'tension' : 'consecuencia';
  } else {
    recommendedNextBeat = turnsSinceSurprise >= 4 ? 'sorpresa' : 'misterio';
  }

  // Prevent immediate repeat of identical beat
  if (recommendedNextBeat === detectedBeat) {
    recommendedNextBeat = QUIET_BEATS.has(detectedBeat) ? 'descubrimiento' : 'conversacion';
  }

  const upcomingHook =
    (chronicle.worldDirector?.activeEvents ?? []).find((e) => e.visibility !== 'oculto')?.title ??
    (chronicle.delayedConsequences ?? []).find((d) => d.status === 'latente')?.title;

  const emotionalTone =
    intensity >= 75
      ? 'Eléctrico y al límite'
      : intensity >= 50
        ? 'Expectante con tensión real'
        : intensity >= 30
          ? 'Curioso y en movimiento'
          : 'Sereno y humano';

  return {
    currentBeat: detectedBeat,
    recommendedNextBeat,
    intensity,
    recentBeats,
    turnsSinceCombat,
    turnsSinceQuiet,
    turnsSinceSurprise,
    emotionalTone,
    foreshadowingHook: upcomingHook,
    directorGuidance: buildGuidanceForBeat(recommendedNextBeat, upcomingHook),
  };
}

/** Devuelve si el ritmo actual está listo para admitir una sorpresa sin saturar escenas importantes. */
export function isGoodMomentForSurprise(chronicle: Chronicle): boolean {
  if (chronicle.pendingCombat) return false;
  if (chronicle.worldDirector?.activeEncounter) return false;
  const pacing = chronicle.worldDirector?.pacingState;
  if (!pacing) return true;
  // Don't interrupt two back-to-back high-intensity moments or immediate aftermath
  if (pacing.currentBeat === 'combate' || pacing.currentBeat === 'sorpresa') return false;
  if (pacing.turnsSinceSurprise < 2) return false;
  return true;
}

/** Directivas estrictas para el narrador Gemini (ritmo cinematográfico, libertad total del jugador). */
export function buildPacingPromptContext(chronicle: Chronicle): string {
  const pacing = chronicle.worldDirector?.pacingState ?? evaluateNarrativePacing(chronicle);
  const lastScene = chronicle.scenes?.at(-1);
  const lastLengthNote = lastScene
    ? `Última escena tuvo ${lastScene.narrative.length} párrafos (${pacing.currentBeat}). Mantén ritmo ágil, sin escenas interminables.`
    : '';
  return [
    `RITMO NARRATIVO ADAPTATIVO: Compás actual = ${NARRATIVE_BEAT_LABELS[pacing.currentBeat]} · Siguiente sugerido = ${NARRATIVE_BEAT_LABELS[pacing.recommendedNextBeat]} · Intensidad = ${pacing.intensity}/100 (${pacing.emotionalTone}).`,
    pacing.directorGuidance,
    lastLengthNote,
    'REGLAS DE AGENCIA Y CALIDAD (OBLIGATORIAS):',
    '- No decidas nunca lo que piensa, siente o dice el protagonista; describe el mundo y deja que el jugador elija.',
    '- No repitas información que el jugador ya conoce ni uses diálogos genéricos; respeta la voz única de cada personaje.',
    '- Alterna tensión, humor, misterio, descubrimiento y descanso; prepara los grandes sucesos antes de detonarlos.',
  ]
    .filter(Boolean)
    .join('\n');
}
