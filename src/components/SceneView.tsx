import ARC_BANNER from '../assets/images/one_piece_arc_banner_1798391692860.jpg';
import GRAND_LINE_DAWN from '../assets/images/grand_line_dawn_horizon_1798486466017.jpg';
import YONKO_STORM from '../assets/images/yonko_storm_horizon_1798486466521.jpg';
import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Compass,
  Dices,
  FastForward,
  Flame,
  Loader2,
  Newspaper,
  Send,
  ShieldAlert,
  Swords,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { Attributes, CharacterSheet, Chronicle, SceneChoice } from '../simulation/types';
import {
  ATTRIBUTE_LABELS,
  formatBerries,
  formatBounty,
  formatStoryDate,
  getFruitTierLabel,
  getHakiTierLabel,
  getPowerScaleNote,
  getPowerTierLabel,
  getUnlockedSkillMilestones,
  resolveHealthLabel,
  resolveRelationshipLabel,
} from '../simulation/engine';
import { formatBountyShort } from '../simulation/bountySystem';
import { getNotorietyTitle } from '../simulation/combat';
import { ENCOUNTER_STANCE_LABELS, ENCOUNTER_TYPE_LABELS } from '../simulation/encounters';
import { DIRECTOR_EVENT_LABELS } from '../simulation/worldDirector';
import { NARRATIVE_BEAT_LABELS } from '../simulation/narrativePacing';
import { SURPRISE_TYPE_LABELS } from '../simulation/surprises';
import { DieGlyph, HakiFruitRadar } from './NauticalArtwork';


const SCENE_FORMAT_LABELS: Record<string, string> = {
  prosa_cinematografica: 'Prosa cinematográfica',
  escena_dialogo: 'Escena de diálogo',
  combate_tactico: 'Combate táctico',
  investigacion: 'Investigación',
  entrenamiento: 'Entrenamiento',
  mundo_autonomo: 'Crónica paralela',
};

interface SceneViewProps {
  chronicle: Chronicle;
  isSubmitting: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  onSubmitAction: (params: {
    action: string;
    advanceMonths: number;
    requiresRoll: boolean;
    attribute?: keyof Attributes;
    difficulty?: number;
    combatAutoSim?: boolean;
    godMode?: boolean;
    turnId?: string;
  }) => Promise<boolean>;
  onInspectCharacter: (id: string) => void;
  onOpenTimeSkip: () => void;
  onOpenMissions: () => void;
  onOpenArcs?: () => void;
  onAdvanceDays?: (days: number) => void;
  onSimulateStay?: (days?: number) => void;
  onExecutionAction?: (executionId: string, action: 'rescatar' | 'sabotear' | 'ignorar') => void;
  onAttendDirectorEvent?: (eventId: string, suggestedAction: string) => void;
  onIgnoreDirectorEvent?: (eventId: string) => void;
  onTriggerEncounter?: () => void;
  onResolveEncounterOption?: (encounterId: string, optionId: string) => void;
  onDismissExtraEdition?: () => void;
  onDismissSurprise?: (surpriseId: string) => void;
  onOpenNewspaper?: () => void;
  onOpenPosters?: (charId?: string) => void;
  statusBanner?: { tone: 'info' | 'warning'; text: string } | null;
  onDismissStatusBanner?: () => void;
}

export function SceneView({
  chronicle,
  isSubmitting,
  errorMessage,
  onDismissError,
  onSubmitAction,
  onInspectCharacter,
  onOpenTimeSkip,
  onOpenMissions,
  onOpenArcs,
  onAdvanceDays,
  onSimulateStay,
  onExecutionAction,
  onAttendDirectorEvent,
  onIgnoreDirectorEvent,
  onTriggerEncounter,
  onResolveEncounterOption,
  onDismissExtraEdition,
  onDismissSurprise,
  onOpenNewspaper,
  onOpenPosters,
  statusBanner,
  onDismissStatusBanner,
}: SceneViewProps) {
  const [freeAction, setFreeAction] = useState('');
  const [advanceMonths, setAdvanceMonths] = useState(0);
  const [useRoll, setUseRoll] = useState(false);
  const [combatAutoSim, setCombatAutoSim] = useState(false);
  const [godMode, setGodMode] = useState(false);
  const [rollAttribute, setRollAttribute] = useState<keyof Attributes>('voluntad');
  const [showDirectorNote, setShowDirectorNote] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSkillsDetail, setShowSkillsDetail] = useState(false);
  const [bannerOk, setBannerOk] = useState(true);
  const [lastAttempt, setLastAttempt] = useState<{
    action: string;
    advanceMonths: number;
    requiresRoll: boolean;
    attribute?: keyof Attributes;
    combatAutoSim?: boolean;
    godMode?: boolean;
    turnId?: string;
  } | null>(null);

  const currentScene = chronicle.scenes[chronicle.scenes.length - 1];
  const previousScenes = useMemo(() => chronicle.scenes.slice(0, -1).reverse(), [chronicle.scenes]);
  const protagonist = useMemo(
    () => chronicle.characters.find((c) => c.isProtagonist),
    [chronicle.characters],
  );
  const presentNpcs: CharacterSheet[] = useMemo(
    () =>
      currentScene
        ? chronicle.characters.filter(
            (c) => !c.isProtagonist && currentScene.presentCharacterIds.includes(c.id),
          )
        : [],
    [chronicle.characters, currentScene],
  );
  const parallelArcCount = useMemo(
    () => Math.max(0, (chronicle.arcs?.filter((a) => a.status !== 'concluido').length ?? 1) - 1),
    [chronicle.arcs],
  );

  const handleChoiceClick = async (choice: SceneChoice) => {
    if (isSubmitting) return;
    const payload = {
      action: choice.label,
      advanceMonths: choice.advanceMonths,
      requiresRoll:
        chronicle.rules.diceMode === 'siempre'
          ? true
          : chronicle.rules.diceMode === 'nunca'
            ? false
            : choice.requiresRoll,
      attribute: choice.attribute ?? 'voluntad',
      difficulty: choice.risk === 'Alto' ? 16 : choice.risk === 'Moderado' ? 13 : 11,
      turnId: `turn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    };
    setLastAttempt(payload);
    await onSubmitAction(payload);
  };

  const handleFreeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !freeAction.trim()) return;
    const shouldRoll =
      chronicle.rules.diceMode === 'siempre'
        ? true
        : chronicle.rules.diceMode === 'nunca'
          ? false
          : useRoll;
    const payload = {
      action: freeAction.trim(),
      advanceMonths,
      requiresRoll: shouldRoll,
      attribute: rollAttribute,
      difficulty: 13,
      combatAutoSim,
      godMode,
      turnId: `turn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    };
    setLastAttempt(payload);
    const ok = await onSubmitAction(payload);
    if (ok) {
      setFreeAction('');
      setAdvanceMonths(0);
      setCombatAutoSim(false);
    }
  };

  const p = chronicle.protagonist;
  const hpPct = Math.round((p.hp / p.maxHp) * 100);
  const stamPct = Math.round((p.stamina / p.maxStamina) * 100);
  const healthLabel = resolveHealthLabel(p.hp, p.maxHp);
  const powerScaleNote = getPowerScaleNote(p.attributes, p.haki, p.devilFruit);

  const directorState = chronicle.worldDirector;
  const visibleDirectorEvents = useMemo(
    () =>
      (directorState?.activeEvents ?? []).filter(
        (ev) => ev.visibility !== 'oculto' || chronicle.rules.hiddenAgendaVisibility === 'director',
      ),
    [directorState?.activeEvents, chronicle.rules.hiddenAgendaVisibility],
  );
  const lastCombat = directorState?.lastCombatSummary;
  const streak = directorState?.notorietyStreak ?? 0;
  const extraAlert = directorState?.extraEditionAlert && !directorState.extraEditionAlert.dismissed
    ? directorState.extraEditionAlert
    : null;
  const activeEncounter = directorState?.activeEncounter;
  const latestSurprise = (directorState?.surpriseEvents ?? []).filter((s) => !s.dismissed).at(-1) ?? null;
  const pacingState = directorState?.pacingState;
  const activeExecutions = useMemo(
    () => (directorState?.executions ?? []).filter((e) => e.status === 'programada'),
    [directorState?.executions],
  );
  const heroPowerRating = useMemo(() => {
    if (typeof protagonist?.powerRating === 'number') return protagonist.powerRating;
    const attrAvg =
      (p.attributes.fuerza +
        p.attributes.resistencia +
        p.attributes.velocidad +
        p.attributes.percepcion +
        p.attributes.voluntad) /
      5;
    const hakiScore =
      p.haki.kenbunshoku * 0.2 + p.haki.busoshoku * 0.22 + (p.haki.haoshoku ? p.haki.haoshokuLevel * 0.25 : 0);
    const fruitScore = p.devilFruit.hasFruit ? p.devilFruit.mastery * 0.2 + (p.devilFruit.awakened ? 15 : 0) : 0;
    return Math.round(attrAvg * 2.2 + hakiScore + fruitScore);
  }, [protagonist?.powerRating, p.attributes, p.haki, p.devilFruit]);
  const heroPowerTier = getPowerTierLabel(heroPowerRating);
  const unlockedMilestones = useMemo(
    () => getUnlockedSkillMilestones(p.haki, p.devilFruit),
    [p.haki, p.devilFruit],
  );
  const sceneBannerSrc = useMemo(() => {
    const type = currentScene?.sceneType;
    if (type === 'Combate' || type === 'Clímax' || protagonist?.isYonko) return YONKO_STORM;
    if (type === 'Exploración' || type === 'Cotidiana' || type === 'Social') return GRAND_LINE_DAWN;
    return ARC_BANNER;
  }, [currentScene?.sceneType, protagonist?.isYonko]);

  return (
    <div className="grid lg:grid-cols-12 gap-10 items-start animate-scene-in">
      <article className="lg:col-span-8 space-y-8 min-w-0">
        {statusBanner && (
          <div
            role="status"
            className={`rounded-md border px-4 py-2.5 flex items-start justify-between gap-3 text-xs ${
              statusBanner.tone === 'warning'
                ? 'border-[#9B2226]/40 bg-[#9B2226]/6 text-[#7F1B1E]'
                : 'border-[#143652]/30 bg-[#143652]/5 text-[#143652]'
            }`}
          >
            <p className="leading-relaxed">{statusBanner.text}</p>
            {onDismissStatusBanner && (
              <button
                type="button"
                onClick={onDismissStatusBanner}
                aria-label="Cerrar aviso"
                className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Ejecuciones públicas activas de la Marina */}
        {activeExecutions.length > 0 && (
          <section className="rounded-md border-2 border-[#9B2226] bg-[#FBF8F1] p-4 space-y-3">
            {activeExecutions.map((exec) => (
              <div key={exec.id} className="space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="font-mono text-[11px] font-semibold tracking-wider text-[#9B2226] flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Ejecución pública de la Marina · {exec.location}
                    </p>
                    <h2 className="font-serif text-lg font-bold text-[#1A1C20] leading-snug">
                      {exec.prisonerName}
                      {exec.prisonerBounty > 0 ? ` (${formatBountyShort(exec.prisonerBounty)})` : ''}
                    </h2>
                    <p className="text-xs text-[#505660] leading-relaxed">{exec.reason}</p>
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#9B2226] shrink-0">
                    {exec.daysLeft} {exec.daysLeft === 1 ? 'día restante' : 'días restantes'}
                  </span>
                </div>
                {onExecutionAction && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => onExecutionAction(exec.id, 'rescatar')}
                      className="px-3.5 py-1.5 rounded bg-[#9B2226] hover:bg-[#7F1B1E] text-[#FBF8F1] text-xs font-medium disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Intervenir y rescatar
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => onExecutionAction(exec.id, 'sabotear')}
                      className="px-3.5 py-1.5 rounded bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Sabotear en sigilo
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => onExecutionAction(exec.id, 'ignorar')}
                      className="px-3.5 py-1.5 rounded border border-[#D6CBB7] bg-[#F6F1E6] hover:bg-[#EDE5D4] text-[#505660] text-xs font-medium disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Dejar seguir su curso
                    </button>
                  </div>
                )}
              </div>
            ))}
          </section>
        )}

        {/* Punto 3: Alerta editorial de Edición Extra */}
        {extraAlert && (
          <section className="rounded-md border-2 border-[#9B2226] bg-[#FBF8F1] p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-mono text-[11px] font-semibold tracking-wider text-[#9B2226] flex items-center gap-1.5">
                  <Newspaper className="w-3.5 h-3.5" />
                  Edición Extra · Diario Económico Mundial
                </p>
                <h2 className="font-serif text-lg font-bold text-[#1A1C20] leading-snug">
                  {extraAlert.headline}
                </h2>
                <p className="text-xs text-[#505660] leading-relaxed">{extraAlert.subtitle}</p>
              </div>
              {onDismissExtraEdition && (
                <button
                  type="button"
                  onClick={onDismissExtraEdition}
                  aria-label="Cerrar alerta de Edición Extra"
                  className="text-[#6E747E] hover:text-[#1A1C20] p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {onOpenNewspaper && (
                <button
                  type="button"
                  onClick={onOpenNewspaper}
                  className="px-3 py-1.5 rounded bg-[#9B2226] hover:bg-[#7F1B1E] text-[#FBF8F1] text-xs font-medium cursor-pointer transition-colors"
                >
                  Leer periódico
                </button>
              )}
              {extraAlert.bountyCharId && onOpenPosters && (
                <button
                  type="button"
                  onClick={() => onOpenPosters(extraAlert.bountyCharId)}
                  className="px-3 py-1.5 rounded border border-[#D6CBB7] bg-[#F6F1E6] hover:bg-[#EDE5D4] text-[#1A1C20] text-xs font-medium cursor-pointer transition-colors"
                >
                  Ver cartel de recompensa
                </button>
              )}
            </div>
          </section>
        )}

        {/* Compact World Director bar: day, sea tension heat, notoriety streak, quick triggers */}
        <section className="rounded-md border border-[#D6CBB7] bg-[#FBF8F1] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#3C3831]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#143652]">
              <Compass className="w-3.5 h-3.5" />
              Día {directorState?.worldDay ?? 1}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Flame
                className={`w-3.5 h-3.5 ${
                  (directorState?.islandHeat ?? 15) >= 70
                    ? 'text-[#9B2226]'
                    : (directorState?.islandHeat ?? 15) >= 35
                      ? 'text-[#A67628]'
                      : 'text-[#505660]'
                }`}
              />
              Calor: {directorState?.islandHeat ?? 15}/100
              {(directorState?.islandHeat ?? 15) >= 70 ? ' (emboscadas activas)' : ''}
            </span>
            {pacingState && (
              <span className="text-[#143652]">
                Compás: {NARRATIVE_BEAT_LABELS[pacingState.currentBeat]}
              </span>
            )}
            {streak > 0 && (
              <span className="text-[#A67628] font-semibold">
                Racha x{streak} · {getNotorietyTitle(streak)}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onTriggerEncounter && !activeEncounter && !chronicle.pendingCombat && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onTriggerEncounter}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#D6CBB7] bg-[#F6F1E6] hover:bg-[#EDE5D4] text-[#143652] text-xs font-medium disabled:opacity-50 cursor-pointer transition-colors"
              >
                <Users className="w-3.5 h-3.5" />
                Explorar encuentro
              </button>
            )}
            {onAdvanceDays && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onAdvanceDays(3)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#EDE5D4] hover:bg-[#E1D5BC] text-[#1A1C20] text-xs font-medium disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
              >
                <FastForward className="w-3.5 h-3.5 text-[#143652]" />
                Avanzar 3 días
              </button>
            )}
            {(onSimulateStay || onAdvanceDays) && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => (onSimulateStay ? onSimulateStay(7) : onAdvanceDays?.(7))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                Simular estancia (7 días)
              </button>
            )}
          </div>
        </section>

        {/* Dynamic Surprise card (diegetic, zero exposed probabilities) */}
        {latestSurprise && !chronicle.pendingCombat && (
          <section
            className={`rounded-md border p-4 space-y-1.5 bg-[#FBF8F1] ${
              latestSurprise.polarity === 'negativa'
                ? 'border-[#9B2226]/55'
                : latestSurprise.polarity === 'positiva'
                  ? 'border-[#2D6A4F]/55'
                  : 'border-[#A67628]/55'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p
                  className={`font-mono text-[11px] uppercase tracking-wider font-semibold ${
                    latestSurprise.polarity === 'negativa'
                      ? 'text-[#9B2226]'
                      : latestSurprise.polarity === 'positiva'
                        ? 'text-[#2D6A4F]'
                        : 'text-[#A67628]'
                  }`}
                >
                  {SURPRISE_TYPE_LABELS[latestSurprise.type]} · {latestSurprise.location}
                </p>
                <h2 className="font-serif text-lg font-semibold text-[#1A1C20] leading-snug">
                  {latestSurprise.title}
                </h2>
                <p className="text-xs text-[#3C3831] leading-relaxed">{latestSurprise.summary}</p>
                <p className="text-[11px] text-[#565B63] pt-0.5">
                  {latestSurprise.consequenceSummary}
                  {latestSurprise.berriesDelta
                    ? ` (${latestSurprise.berriesDelta > 0 ? '+' : ''}${latestSurprise.berriesDelta.toLocaleString('es-ES')} ₿)`
                    : ''}
                </p>
              </div>
              {onDismissSurprise && (
                <button
                  type="button"
                  onClick={() => onDismissSurprise(latestSurprise.id)}
                  aria-label="Cerrar sorpresa"
                  className="text-[#6E747E] hover:text-[#1A1C20] p-1 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </section>
        )}

        {/* Encuentro con Identidad (7 facetas obligatorias) */}
        {activeEncounter && !chronicle.pendingCombat && (
          <section className="rounded-md border border-[#143652]/35 bg-[#FBF8F1] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E5DCCB] pb-3">
              <div>
                <p className="font-mono text-[11px] text-[#143652]">
                  {ENCOUNTER_TYPE_LABELS[activeEncounter.type]} · {activeEncounter.location} ·{' '}
                  {ENCOUNTER_STANCE_LABELS[activeEncounter.stance]}
                </p>
                <h2 className="font-serif text-xl font-semibold text-[#1A1C20] mt-0.5">
                  {activeEncounter.title}
                </h2>
              </div>
              {activeEncounter.isCanon && (
                <span className="font-mono text-[11px] text-[#A67628] font-semibold">Personaje canon</span>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs text-[#3C3831]">
              <div>
                <p className="font-mono text-[10px] text-[#6E747E]">Contexto</p>
                <p className="leading-relaxed mt-0.5">{activeEncounter.context}</p>
              </div>
              <div>
                <p className="font-mono text-[10px] text-[#6E747E]">Entorno</p>
                <p className="leading-relaxed mt-0.5">{activeEncounter.environment}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="font-mono text-[10px] text-[#6E747E]">Presentación</p>
                <p className="leading-relaxed mt-0.5 font-serif text-sm text-[#1A1C20]">
                  {activeEncounter.presentation}
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] text-[#6E747E]">Personalidad</p>
                <p className="leading-relaxed mt-0.5">{activeEncounter.personality}</p>
              </div>
              <div>
                <p className="font-mono text-[10px] text-[#6E747E]">Reacciones</p>
                <p className="leading-relaxed mt-0.5">{activeEncounter.reactions}</p>
              </div>
            </div>

            <div className="rounded bg-[#F6F1E6] border border-[#E5DCCB] p-3 space-y-1">
              <p className="font-mono text-[10px] text-[#6E747E]">Diálogo</p>
              <p className="font-serif italic text-[0.98rem] text-[#1A1C20] leading-relaxed">
                {activeEncounter.dialogue}
              </p>
            </div>

            <p className="text-xs text-[#505660]">
              <span className="font-semibold text-[#1A1C20]">Posibles consecuencias: </span>
              {activeEncounter.possibleConsequences}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {activeEncounter.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onResolveEncounterOption?.(activeEncounter.id, opt.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-medium disabled:opacity-50 cursor-pointer transition-colors ${
                    opt.triggersCombat
                      ? 'bg-[#9B2226] hover:bg-[#7F1B1E] text-[#FBF8F1]'
                      : opt.intent === 'marcharse'
                        ? 'border border-[#D6CBB7] bg-[#F6F1E6] hover:bg-[#EDE5D4] text-[#505660]'
                        : 'bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Último combate resuelto */}
        {lastCombat && currentScene && currentScene.id === `scene-${lastCombat.id}` && (
          <section className="rounded-md border border-[#9B2226]/35 bg-[#9B2226]/5 px-4 py-3 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#9B2226]">
                <Swords className="w-3.5 h-3.5" />
                Último combate · {lastCombat.result.toUpperCase()}
              </span>
              <span className="text-[#3C3831]">
                {lastCombat.berriesEarned > 0 ? `+${lastCombat.berriesEarned.toLocaleString('es-ES')} ₿` : '0 ₿'}
                {lastCombat.bountyDelta > 0 ? ` · Recompensa +${formatBountyShort(lastCombat.bountyDelta)}` : ''}
                {lastCombat.streakAtWin ? ` · Racha x${lastCombat.streakAtWin}` : ''}
                {` · Calor +${lastCombat.heatDelta}`}
              </span>
            </div>
            {lastCombat.publishedHeadline && (
              <p className="text-xs text-[#143652]">
                Publicado en el Diario Económico Mundial: «{lastCombat.publishedHeadline}»
              </p>
            )}
          </section>
        )}

        {/* Eventos activos del Director del Mundo */}
        {visibleDirectorEvents.length > 0 && (
          <section className="rounded-md border border-[#D6CBB7] bg-[#FBF8F1] p-4 space-y-3">
            <div className="flex items-baseline justify-between gap-2 border-b border-[#E5DCCB] pb-2">
              <h2 className="font-serif text-base font-semibold text-[#143652]">
                Director del Mundo · Sucesos en curso
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-[#6E747E]">
                {visibleDirectorEvents.length} activo{visibleDirectorEvents.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="space-y-3">
              {visibleDirectorEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded border border-[#E5DCCB] bg-[#F6F1E6] p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#6E747E]">
                    <span>
                      {DIRECTOR_EVENT_LABELS[ev.type]} · {ev.location}
                      {ev.visibility === 'rumor' ? ' · Rumor' : ''}
                    </span>
                    <span className={ev.turnsRemaining <= 1 ? 'text-[#9B2226] font-semibold' : ''}>
                      {ev.turnsRemaining <= 1 ? 'Última oportunidad' : `Avanza en ${ev.turnsRemaining} turnos`}
                    </span>
                  </div>
                  <p className="font-serif font-semibold text-sm text-[#1A1C20]">{ev.title}</p>
                  <p className="text-xs text-[#505660] leading-relaxed">{ev.summary}</p>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {onAttendDirectorEvent && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => onAttendDirectorEvent(ev.id, ev.suggestedAction)}
                        className="px-3 py-1.5 rounded bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        ¡Atender ahora!
                      </button>
                    )}
                    {onIgnoreDirectorEvent && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => onIgnoreDirectorEvent(ev.id)}
                        className="px-3 py-1.5 rounded border border-[#D6CBB7] bg-[#FBF8F1] hover:bg-[#EDE5D4] text-[#505660] text-xs font-medium disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        Ignorar (el mundo sigue)
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {currentScene && (
          <section className="space-y-5">
            <header className="space-y-3">
              <div className="relative rounded-md overflow-hidden border border-[#D6CBB7] bg-[#0D2539] min-h-[11rem] md:min-h-[13rem] flex items-end shadow-[0_6px_22px_rgba(13,37,57,0.14)]">
                {bannerOk ? (
                  <img
                    src={sceneBannerSrc}
                    alt={`Panorama del capítulo ${currentScene.number}: ${currentScene.location}`}
                    loading="eager"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerOk(false)}
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-88 transition-opacity duration-300"
                  />
                ) : (
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(125deg, #0D2539 0%, #143652 62%, #2B5B78 100%)',
                    }}
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(13,37,57,0.92) 0%, rgba(13,37,57,0.52) 58%, rgba(13,37,57,0.24) 100%)',
                  }}
                />
                <div className="relative z-10 w-full p-4 md:p-5 space-y-1.5">
                  {chronicle.currentArc && (
                    <button
                      type="button"
                      onClick={onOpenArcs}
                      className="text-left text-[11px] font-mono text-[#EEDBB8] hover:text-[#FBF8F1] tracking-wide cursor-pointer"
                    >
                      Arco: {chronicle.currentArc.title} ·{' '}
                      {chronicle.currentArc.origin === 'canon'
                        ? `Canon (${chronicle.currentArc.canonStatus})`
                        : chronicle.currentArc.origin === 'alternativo'
                          ? 'Alternativo'
                          : 'Personal'}{' '}
                      · {chronicle.currentArc.phase}
                      {parallelArcCount > 0 ? ` · +${parallelArcCount} en paralelo` : ''}
                    </button>
                  )}
                  <h1
                    className="font-serif text-2xl md:text-[2.1rem] font-semibold tracking-tight leading-[1.12] text-[#FBF8F1]"
                    style={{ textWrap: 'balance' }}
                  >
                    {currentScene.title}
                  </h1>
                  <p className="text-[11px] font-mono text-[#D6CBB7] tabular-nums">
                    Cap. {currentScene.number} · {currentScene.sceneType}
                    {currentScene.sceneFormat && SCENE_FORMAT_LABELS[currentScene.sceneFormat]
                      ? ` · ${SCENE_FORMAT_LABELS[currentScene.sceneFormat]}`
                      : ''}{' '}
                    · {currentScene.location} · {formatStoryDate(currentScene.date)}
                  </p>
                  <p className="text-[11px] font-mono text-[#EEDBB8] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5">
                    <span>{chronicle.protagonist.seaRegion}</span>
                    <span aria-hidden="true">·</span>
                    <span>Rango: {heroPowerTier} ({heroPowerRating})</span>
                    {protagonist?.isYonko && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#FBF8F1] font-semibold">Emperador del Mar (Yonko)</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>Calor {directorState?.islandHeat ?? 15}/100</span>
                  </p>
                </div>
              </div>
              {currentScene.playerAction && (
                <p className="text-sm text-[#505660] italic">«{currentScene.playerAction}»</p>
              )}
              <div className="nautical-rule" aria-hidden="true" />
            </header>

            {currentScene.roll && (
              <div className="flex items-start gap-4 py-4 px-4 bg-[#FBF8F1] border border-[#D6CBB7] rounded-md">
                <DieGlyph value={currentScene.roll.die} tier={currentScene.roll.tier} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="font-serif font-semibold text-base">{currentScene.roll.tier}</span>
                    <span className="text-xs font-mono text-[#505660] tabular-nums">
                      d20 ({currentScene.roll.die}) · {ATTRIBUTE_LABELS[currentScene.roll.attribute]} ({currentScene.roll.attributeValue})
                      {currentScene.roll.masteryBonus > 0 ? ` · Maestría +${currentScene.roll.masteryBonus}` : ''}{' '}
                      = {currentScene.roll.total} / Dif. {currentScene.roll.difficulty}
                    </span>
                  </div>
                  <p className="text-sm text-[#505660] mt-1">{currentScene.roll.context}</p>
                </div>
              </div>
            )}

            {currentScene.sceneFormat === 'escena_dialogo' &&
            currentScene.lines &&
            currentScene.lines.length > 0 ? (
              <div className="space-y-4 max-w-[66ch]">
                {currentScene.narrative[0] && (
                  <p className="text-sm font-serif italic text-[#505660] leading-relaxed">
                    {currentScene.narrative[0]}
                  </p>
                )}
                <div className="space-y-3.5 pt-1">
                  {currentScene.lines.map((line, index) =>
                    line.type === 'dialogue' ? (
                      <div key={index} className="space-y-0.5 py-0.5">
                        <p className="text-xs font-sans font-semibold text-[#143652]">
                          {line.speaker || 'Personaje'}
                          {line.tone ? (
                            <span className="font-normal text-[#6E747E]"> · {line.tone}</span>
                          ) : null}
                        </p>
                        <p className="font-serif text-[1.06rem] leading-[1.68] text-[#1A1C20]">
                          «{line.text}»
                        </p>
                      </div>
                    ) : (
                      <p key={index} className="font-serif italic text-[0.98rem] leading-[1.68] text-[#505660]">
                        {line.text}
                      </p>
                    ),
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-5 max-w-[66ch]">
                {currentScene.narrative.length > 0 && (
                  <div className="chronicle-prose chronicle-dropcap">
                    {currentScene.narrative.map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                  </div>
                )}
                {currentScene.lines && currentScene.lines.length > 0 && (
                  <div className="space-y-3 pt-4 border-t border-[#E5DCCB]">
                    {currentScene.lines.map((line, index) =>
                      line.type === 'dialogue' ? (
                        <div key={index} className="space-y-0.5">
                          <p className="text-xs font-sans font-semibold text-[#143652]">
                            {line.speaker || 'Personaje'}
                            {line.tone ? (
                              <span className="font-normal text-[#6E747E]"> · {line.tone}</span>
                            ) : null}
                          </p>
                          <p className="font-serif text-[1.02rem] leading-[1.66] text-[#1A1C20]">
                            «{line.text}»
                          </p>
                        </div>
                      ) : (
                        <p key={index} className="font-serif italic text-[0.95rem] leading-[1.64] text-[#505660]">
                          {line.text}
                        </p>
                      ),
                    )}
                  </div>
                )}
              </div>
            )}

            {currentScene.worldPulses &&
              currentScene.worldPulses.filter(
                (wp) => wp.visibility !== 'oculto' || chronicle.rules.hiddenAgendaVisibility === 'director',
              ).length > 0 && (
                <div className="pt-4 border-t border-[#E5DCCB] space-y-2">
                  <p className="text-xs font-mono text-[#A67628]">Mientras tanto, en los mares</p>
                  <div className="space-y-2">
                    {currentScene.worldPulses
                      .filter(
                        (wp) =>
                          wp.visibility !== 'oculto' ||
                          chronicle.rules.hiddenAgendaVisibility === 'director',
                      )
                      .map((wp) => (
                        <p key={wp.id} className="text-sm text-[#505660] leading-relaxed">
                          <span className="font-medium text-[#1A1C20]">
                            {wp.region} — {wp.headline}:{' '}
                          </span>
                          {wp.detail}
                        </p>
                      ))}
                  </div>
                </div>
              )}

            {currentScene.consequencesShown.length > 0 && (
              <div className="pt-4 border-t border-[#E5DCCB]">
                <p className="text-xs font-mono text-[#505660] mb-2">Consecuencias registradas</p>
                <ul className="space-y-1 text-sm">
                  {currentScene.consequencesShown.map((item, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="text-[#A67628] select-none">—</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {currentScene.directorNote && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowDirectorNote((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#505660] hover:text-[#143652] cursor-pointer"
                  aria-expanded={showDirectorNote}
                >
                  {showDirectorNote ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  <span>Nota de planificación del director</span>
                </button>
                {showDirectorNote && (
                  <dl className="mt-3 p-4 bg-[#EDE5D4]/65 border border-[#D6CBB7] rounded-md text-xs space-y-1.5">
                    <div>
                      <dt className="inline font-semibold">Foco central: </dt>
                      <dd className="inline text-[#505660]">{currentScene.directorNote.focus}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold">Tensión: </dt>
                      <dd className="inline text-[#505660]">{currentScene.directorNote.tension}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold">En juego: </dt>
                      <dd className="inline text-[#505660]">{currentScene.directorNote.stakes}</dd>
                    </div>
                  </dl>
                )}
              </div>
            )}
          </section>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex flex-wrap items-start justify-between gap-4 p-4 bg-[#9B2226]/8 border border-[#9B2226]/35 rounded-md text-sm"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 text-[#9B2226] shrink-0 mt-0.5" />
              <p className="leading-snug">{errorMessage}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {lastAttempt && (
                <button
                  type="button"
                  onClick={() => !isSubmitting && onSubmitAction(lastAttempt)}
                  className="text-xs font-medium text-[#9B2226] underline underline-offset-4 cursor-pointer"
                >
                  Reintentar
                </button>
              )}
              <button
                type="button"
                onClick={onDismissError}
                className="text-xs text-[#505660] hover:text-[#1A1C20] cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        <section className="pt-6 border-t border-[#D6CBB7] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-semibold">Siguiente rumbo</h2>
            <button
              type="button"
              onClick={onOpenTimeSkip}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#143652] hover:text-[#0D2539] underline underline-offset-4 disabled:opacity-50 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>Salto temporal o entrenamiento</span>
            </button>
          </div>

          {currentScene && currentScene.choices.length > 0 && (
            <div className="divide-y divide-[#E5DCCB] border-t border-b border-[#D6CBB7]">
              {currentScene.choices.map((choice, idx) => (
                <button
                  key={choice.id}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleChoiceClick(choice)}
                  className="w-full text-left py-3.5 px-2 hover:bg-[#EDE5D4]/60 transition-colors flex items-start justify-between gap-4 disabled:opacity-50 cursor-pointer group"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="font-mono text-xs text-[#A67628] pt-1 shrink-0 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <div className="min-w-0">
                      <p className="text-[0.95rem] text-[#1A1C20] group-hover:text-[#143652] font-medium leading-snug">
                        {choice.label}
                      </p>
                      <p className="text-xs text-[#505660] mt-1 font-mono tabular-nums">
                        {choice.intent} · Riesgo {choice.risk.toLowerCase()}
                        {choice.advanceMonths > 0 ? ` · +${choice.advanceMonths} mes` : ''}
                        {choice.requiresRoll && choice.attribute
                          ? ` · Dado (${ATTRIBUTE_LABELS[choice.attribute]})`
                          : ''}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={handleFreeSubmit}
            className="space-y-3 bg-[#FBF8F1] border border-[#D6CBB7] rounded-md p-4 md:p-5"
          >
            <label htmlFor="free-action" className="block text-sm font-medium">
              O escribe exactamente qué haces, dices u ordenas
            </label>
            <textarea
              id="free-action"
              rows={3}
              value={freeAction}
              disabled={isSubmitting}
              onChange={(e) => setFreeAction(e.target.value)}
              placeholder="Ej. Le propongo a Luffy bajar al arrecife... o comandos libres: SIMULA, GOD MODE, BUFF, NERF, TIMESKIP, PAUSA, ESTADO"
              className="w-full px-3.5 py-2.5 bg-[#F6F1E6] border border-[#C8BCA6] rounded-md text-sm placeholder:text-[#6E747E] disabled:opacity-60"
            />

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#505660]">
                <label className="inline-flex items-center gap-2">
                  <span>Tiempo:</span>
                  <select
                    value={advanceMonths}
                    onChange={(e) => setAdvanceMonths(Number(e.target.value))}
                    className="bg-[#F6F1E6] border border-[#C8BCA6] rounded px-2 py-1 text-xs text-[#1A1C20]"
                  >
                    <option value={0}>Esta escena</option>
                    <option value={1}>+1 mes</option>
                    <option value={3}>+3 meses</option>
                    <option value={24}>+2 años (timeskip)</option>
                  </select>
                </label>

                {chronicle.rules.diceMode === 'dificiles' && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useRoll}
                      onChange={(e) => setUseRoll(e.target.checked)}
                      className="accent-[#143652]"
                    />
                    <Dices className="w-3.5 h-3.5 text-[#A67628]" />
                    <span>Tirar d20</span>
                  </label>
                )}

                {(useRoll || chronicle.rules.diceMode === 'siempre') &&
                  chronicle.rules.diceMode !== 'nunca' && (
                    <select
                      aria-label="Atributo para tirada"
                      value={rollAttribute}
                      onChange={(e) => setRollAttribute(e.target.value as keyof Attributes)}
                      className="bg-[#F6F1E6] border border-[#C8BCA6] rounded px-2 py-1 text-xs text-[#1A1C20]"
                    >
                      {(Object.keys(ATTRIBUTE_LABELS) as Array<keyof Attributes>).map((k) => (
                        <option key={k} value={k}>
                          {ATTRIBUTE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  )}

                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={combatAutoSim}
                    onChange={(e) => setCombatAutoSim(e.target.checked)}
                    className="accent-[#143652]"
                  />
                  <span>Coreografiar combate</span>
                </label>

                <label
                  className="inline-flex items-center gap-1.5 cursor-pointer"
                  title="Ejecuta órdenes directas: otorgar Frutas, Haki, recompensas, crear personajes/bandas o alterar el canon sin límites."
                >
                  <input
                    type="checkbox"
                    checked={godMode}
                    onChange={(e) => setGodMode(e.target.checked)}
                    className="accent-[#9B2226]"
                  />
                  <span className={godMode ? 'font-medium text-[#9B2226]' : undefined}>
                    Modo Dios
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !freeAction.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#143652] hover:bg-[#0D2539] disabled:opacity-50 text-[#FBF8F1] text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Narrando...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Enviar acción</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>

        {previousScenes.length > 0 && (
          <section className="pt-4 border-t border-[#E5DCCB]">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#505660] hover:text-[#1A1C20] cursor-pointer"
            >
              {showHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              <span>Capítulos anteriores ({previousScenes.length})</span>
            </button>
            {showHistory && (
              <div className="mt-5 space-y-8">
                {previousScenes.map((scene) => (
                  <div key={scene.id} className="pb-6 border-b border-[#E5DCCB] last:border-b-0 space-y-2">
                    <p className="text-xs font-mono text-[#505660] tabular-nums">
                      Cap. {scene.number} · {scene.sceneType} · {formatStoryDate(scene.date)} · {scene.location}
                    </p>
                    <h3 className="font-serif text-xl font-semibold">{scene.title}</h3>
                    <div className="text-sm font-serif text-[#505660] leading-relaxed space-y-2 max-w-[66ch]">
                      {scene.narrative.map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </article>

      {/* Right sidebar: Wanted poster + Haki/Fruit + Crew/NPCs */}
      <aside className="lg:col-span-4 space-y-6 pt-6 lg:pt-0 border-t lg:border-t-0 border-[#D6CBB7]">
        {/* Wanted Poster styled vitals */}
        <section className="nautical-frame rounded-md p-4 md:p-5 space-y-4">
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E5DCCB]">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-widest uppercase text-[#9B2226] font-semibold">
                {p.bounty > 0 ? `SE BUSCA · ${p.wantedStatus}` : p.affiliation}
              </p>
              <h2 className="font-serif text-xl font-semibold leading-tight mt-0.5 truncate">
                {protagonist?.name ?? 'Viajero'}
              </h2>
              {p.alias && <p className="text-xs text-[#A67628] font-medium">«{p.alias}»</p>}
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] font-mono text-[#6E747E]">Recompensa</p>
              <p className="font-mono text-sm font-semibold tabular-nums text-[#9B2226]">
                {formatBounty(p.bounty)}
              </p>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium">Salud · {healthLabel}</span>
                <span className="font-mono tabular-nums text-[#505660]">
                  {p.hp}/{p.maxHp}
                </span>
              </div>
              <div className="h-2 bg-[#E5DCCB] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#143652] transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, hpPct))}%` }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium">Aguante / Voluntad</span>
                <span className="font-mono tabular-nums text-[#505660]">
                  {p.stamina}/{p.maxStamina}
                </span>
              </div>
              <div className="h-2 bg-[#E5DCCB] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#A67628] transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, stamPct))}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E5DCCB] text-xs">
              <div>
                <p className="text-[#6E747E]">Berries</p>
                <p className="font-mono font-medium tabular-nums mt-0.5">{formatBerries(p.berries)}</p>
              </div>
              <div>
                <p className="text-[#6E747E]">Fatiga</p>
                <p className="font-mono font-medium tabular-nums mt-0.5">{p.fatigue}%</p>
              </div>
              <div className="col-span-2">
                <p className="text-[#6E747E]">Tripulación / Barco</p>
                <p className="font-medium mt-0.5 truncate">
                  {p.crewName} · {p.shipName}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Devil Fruit & Haki Mastery */}
        <section className="pt-5 border-t border-[#D6CBB7] space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-serif text-base font-semibold">Fruta y Haki</h3>
            <span className="text-xs font-mono text-[#143652]">{p.discipline}</span>
          </div>

          <p className="text-xs text-[#505660] leading-relaxed">
            <span className="font-medium text-[#1A1C20]">Fruta: </span>
            {p.devilFruit.hasFruit
              ? `${p.devilFruit.name} (${p.devilFruit.type}, ${p.devilFruit.mastery}%${p.devilFruit.awakened ? ' · Despertada' : ''})`
              : 'Ninguna (puede nadar)'}
          </p>

          <HakiFruitRadar haki={p.haki} devilFruit={p.devilFruit} compact />

          <div className="space-y-2.5 pt-1">
            {[
              {
                label: 'Observación',
                val: p.haki.kenbunshoku,
                tier: getHakiTierLabel(p.haki.kenbunshoku, 'obs'),
                extra: p.haki.futureSight ? 'Visión del futuro' : undefined,
              },
              {
                label: 'Armadura',
                val: p.haki.busoshoku,
                tier: getHakiTierLabel(p.haki.busoshoku, 'arm'),
                extra: p.haki.internalDestruction
                  ? 'Destrucción interna'
                  : p.haki.emission
                    ? 'Emisión (Ryuo)'
                    : undefined,
              },
              {
                label: 'Conquistador',
                val: p.haki.haoshoku ? p.haki.haoshokuLevel : 0,
                tier: p.haki.haoshoku ? getHakiTierLabel(p.haki.haoshokuLevel, 'rey') : 'Sin despertar',
                extra: p.haki.haoshokuCoating ? 'Recubrimiento del Rey' : undefined,
              },
            ].map((item) => {
              const barScale = Math.max(100, item.val);
              const pct = Math.min(100, Math.round((item.val / barScale) * 100));
              const isBeyond = item.val > 100;
              return (
                <div key={item.label} className="space-y-1 text-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-[#1A1C20]">{item.label}</span>
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        isBeyond ? 'text-[#9B2226] font-semibold' : 'text-[#505660]'
                      }`}
                    >
                      {item.val}% · {item.tier}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#E5DCCB] rounded-sm overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isBeyond ? 'bg-[#9B2226]' : item.val >= 70 ? 'bg-[#A67628]' : 'bg-[#143652]'
                      }`}
                      style={{ width: `${item.val > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                  {item.extra && (
                    <p className="text-[10px] font-mono text-[#6E747E]">{item.extra}</p>
                  )}
                </div>
              );
            })}

            {p.devilFruit.hasFruit && (
              <div className="space-y-1 text-xs pt-1 border-t border-[#E5DCCB]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-[#1A1C20] truncate">Fruta · {p.devilFruit.name}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] shrink-0 ${
                      p.devilFruit.mastery > 100 ? 'text-[#9B2226] font-semibold' : 'text-[#505660]'
                    }`}
                  >
                    {p.devilFruit.mastery}% · {getFruitTierLabel(p.devilFruit.mastery, p.devilFruit.awakened)}
                  </span>
                </div>
                <div className="h-1.5 bg-[#E5DCCB] rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      p.devilFruit.mastery > 100 ? 'bg-[#9B2226]' : 'bg-[#A67628]'
                    }`}
                    style={{ width: `${Math.min(100, Math.round((p.devilFruit.mastery / Math.max(100, p.devilFruit.mastery)) * 100))}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <p className="text-[11px] text-[#6E747E] leading-snug pt-1">{powerScaleNote}</p>

          {unlockedMilestones.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowSkillsDetail((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#143652] hover:underline cursor-pointer"
              >
                {showSkillsDetail ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>Maestrías desbloqueadas ({unlockedMilestones.length})</span>
              </button>
              {showSkillsDetail && (
                <ul className="mt-2.5 space-y-2 border-t border-[#E5DCCB] pt-2.5">
                  {unlockedMilestones.map((m, idx) => (
                    <li key={`${m.domain}-${idx}`} className="text-xs leading-snug">
                      <p className="font-medium text-[#1A1C20]">
                        {m.name} <span className="font-mono text-[10px] text-[#A67628]">· {m.domain} {m.tier}</span>
                      </p>
                      <p className="text-[11px] text-[#565B63] mt-0.5">{m.effect}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Present NPCs */}
        <section className="pt-5 border-t border-[#D6CBB7] space-y-2.5">
          <h3 className="font-serif text-base font-semibold">Presentes en escena</h3>
          {presentNpcs.length === 0 ? (
            <p className="text-xs text-[#505660]">Estás a solas por ahora.</p>
          ) : (
            <ul className="divide-y divide-[#E5DCCB]">
              {presentNpcs.map((npc) => {
                const rel = protagonist?.relationships.find((r) => r.targetId === npc.id);
                return (
                  <li key={npc.id} className="py-2">
                    <button
                      type="button"
                      onClick={() => onInspectCharacter(npc.id)}
                      className="w-full text-left flex items-center justify-between gap-2 group cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1A1C20] group-hover:text-[#143652] flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-[#505660]" />
                          <span className="truncate">{npc.name}</span>
                        </p>
                        <p className="text-xs text-[#505660]">
                          {npc.role}
                          {rel ? ` · ${resolveRelationshipLabel(rel.score)}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-mono text-[#6E747E] group-hover:text-[#143652]">
                        Ficha
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Active Missions */}
        <section className="pt-5 border-t border-[#D6CBB7] space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h3 className="font-serif text-base font-semibold">Misiones y deudas</h3>
            <button
              type="button"
              onClick={onOpenMissions}
              className="text-xs text-[#143652] hover:underline cursor-pointer"
            >
              Ver todas
            </button>
          </div>
          {(chronicle.missions ?? []).filter((m) => m.status === 'activa' || m.status === 'en_riesgo').length === 0 ? (
            <p className="text-xs text-[#505660]">Sin encargos pendientes.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {(chronicle.missions ?? [])
                .filter((m) => m.status === 'activa' || m.status === 'en_riesgo')
                .slice(0, 3)
                .map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={onOpenMissions}
                      className="text-left w-full group cursor-pointer"
                    >
                      <p className="font-medium group-hover:text-[#143652]">{m.title}</p>
                      <p className={`font-mono text-[11px] ${m.status === 'en_riesgo' ? 'text-[#9B2226]' : 'text-[#6E747E]'}`}>
                        {m.status === 'en_riesgo' ? 'En riesgo' : m.category} · {m.rewardOrCost}
                      </p>
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </section>

        {/* Techniques & Inventory */}
        <section className="pt-5 border-t border-[#D6CBB7] space-y-2">
          <h3 className="font-serif text-base font-semibold">Técnicas y equipo</h3>
          <ul className="space-y-1 text-xs text-[#505660]">
            {p.techniques.map((t, i) => (
              <li key={`t-${i}`} className="flex gap-2">
                <span className="text-[#9B2226] select-none">›</span>
                <span className="text-[#1A1C20]">{t}</span>
              </li>
            ))}
            {p.inventory.map((item, i) => (
              <li key={`i-${i}`} className="flex gap-2">
                <span className="text-[#A67628] select-none">·</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
