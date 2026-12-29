import { DAYS_PER_SCENE, passDays, registerPulses } from './simulation/worldClock';
import { monthsFromText } from './utils/duration';
import { Extras } from './components/Extras';
import { STARTING_NPCS } from './simulation/world';
import {
  isEligibleForYonko,
  promoteCharacterToYonko,
  simulateWorldMonths,
} from './simulation/livingWorld';
import { migrateChronicle } from './simulation/migration';
import { validateAndRepairChronicle } from './simulation/validators';
import {
  dismissExtraEditionAlert,
  ensureDirectorState,
  ignoreDirectorEvent,
  markDirectorEventAttended,
  runWorldDirector,
} from './simulation/worldDirector';
import { generateEncounter, resolveEncounterOption } from './simulation/encounters';
import { createHeatAmbushCombat, detectCombatTrigger } from './simulation/combatDetector';
import { CombatPanel } from './components/CombatPanel';
import { toPendingCombat } from './simulation/combat';
import { AdventureView } from './components/AdventureView';
import { NewspaperView } from './components/NewspaperView';
import { PostersView } from './components/PostersView';
import { WorldMapView } from './components/WorldMapView';
import { ensureCrewProfiles, resolveCrewEvent, tickCrewAutonomy } from './simulation/crewSystem';
import { claimIslandOpportunity, ensureIslandMap, rotateIslandMap } from './simulation/islandMap';
import { ensureRivalProfiles, evolvePersistentRivals } from './simulation/rivals';
import { dismissSurpriseEvent, maybeTriggerDynamicSurprise } from './simulation/surprises';
import { evaluateNarrativePacing } from './simulation/narrativePacing';
import {
  maybeScheduleMarineExecution,
  resolveExecutionIntervention,
  tickExecutions,
} from './simulation/executions';
import { performRomanceAction, type RomanceActionKind } from './simulation/romance';
import { buildTurnContext } from './utils/turnContext';
import { serializeChronicle } from './simulation/engine';
import { useEffect, useState } from 'react';
import type {
  ActiveTab,
  Attributes,
  BibleEntry,
  CharacterDraft,
  CharacterSheet,
  Chronicle,
  MissionEntry,
  PortraitAsset,
  SimulationRules,
  StoryArc,
} from './simulation/types';
import {
  advanceDate,
  applyTurnUpdate,
  calculateAge,
  createChronicleFromDraft,
  formatBerries,
  formatBounty,
  formatShortDate,
  getMasteryBonus,
  getProtagonist,
  rollCheck,
} from './simulation/engine';
import { validateTurnUpdatePayload } from './simulation/turnSchema';
import { createDemoChronicle } from './simulation/seed';
import {
  deleteChronicle,
  getDamagedSaves,
  getActiveChronicle,
  loadAllChronicles,
  saveChronicle,
  downloadJsonFile,
} from './utils/storage';
import { TitleScreen } from './components/TitleScreen';
import { CharacterCreator } from './components/CharacterCreator';
import { SceneView } from './components/SceneView';
import { ArcsView } from './components/ArcsView';
import { MissionsView } from './components/MissionsView';
import { CharactersView } from './components/CharactersView';
import { BibleView } from './components/BibleView';
import { TimelineView } from './components/TimelineView';
import { RulesView } from './components/RulesView';
import { TimeSkipModal } from './components/TimeSkipModal';

type AppMode = 'title' | 'create' | 'playing';

const NAV_TABS: Array<{ id: ActiveTab; label: string; groupIds?: ActiveTab[] }> = [
  { id: 'escena', label: 'Escena' },
  { id: 'mapa', label: 'Mapa', groupIds: ['mapa', 'aventura'] },
  { id: 'periodico', label: 'Periódico' },
  { id: 'carteles', label: 'Carteles' },
  { id: 'personajes', label: 'Tripulación' },
  { id: 'misiones', label: 'Misiones', groupIds: ['misiones', 'arcos'] },
  { id: 'biblia', label: 'Bitácora', groupIds: ['biblia', 'linea-temporal'] },
  { id: 'reglas', label: 'Reglas' },
];

export default function App() {
  const [savedRuns, setSavedRuns] = useState<Chronicle[]>(() => loadAllChronicles());
  const [activeChronicle, setActiveChronicle] = useState<Chronicle | null>(() =>
    getActiveChronicle(),
  );
  const [mode, setMode] = useState<AppMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });
  const [tab, setTab] = useState<ActiveTab>('escena');
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [selectedPosterId, setSelectedPosterId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isTimeSkipOpen, setIsTimeSkipOpen] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [damagedSaves] = useState(() => getDamagedSaves());
  const [statusBanner, setStatusBanner] = useState<{ tone: 'info' | 'warning'; text: string } | null>(null);
  const [romanceFeedback, setRomanceFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'playing' && !activeChronicle) {
      const demo = migrateChronicle(createDemoChronicle());
      saveChronicle(demo);
      setActiveChronicle(demo);
      setSavedRuns(loadAllChronicles());
    }
  }, [activeChronicle, mode]);

  useEffect(() => {
    document.body.dataset.state = mode;
  }, [mode]);

  const persist = (next: Chronicle) => {
    const hydrated = ensureRivalProfiles(ensureIslandMap(ensureCrewProfiles(next)));
    const validated = validateAndRepairChronicle(hydrated).chronicle;
    setActiveChronicle(validated);
    setSaveFailed(!saveChronicle(validated));
    setSavedRuns(loadAllChronicles());
  };

  const handleManualSave = () => {
    if (!activeChronicle) return;
    const ok = saveChronicle(activeChronicle);
    setSaveFailed(!ok);
    if (!ok) return;
    setSavedRuns(loadAllChronicles());
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleStartDemo = () => {
    const demo = migrateChronicle(createDemoChronicle());
    persist(demo);
    setTab('escena');
    setErrorMessage(null);
    setMode('playing');
  };

  const handleCreateChronicle = (draft: CharacterDraft) => {
    const created = migrateChronicle(createChronicleFromDraft(draft));
    persist(created);
    setTab('escena');
    setErrorMessage(null);
    setMode('playing');
  };

  const handleUpdatePortrait = (characterId: string, asset: PortraitAsset | null) => {
    if (!activeChronicle) return;
    const nextPortraits = { ...(activeChronicle.portraits ?? {}) };
    if (asset) nextPortraits[characterId] = asset;
    else delete nextPortraits[characterId];
    persist({ ...activeChronicle, portraits: nextPortraits });
  };

  const handleSimulateWorldMonth = (forceMajorEvent = false) => {
    if (!activeChronicle) return;
    const advancedDate = forceMajorEvent
      ? activeChronicle.currentDate
      : advanceDate(activeChronicle.currentDate, 1);
    const { chronicle: simulated } = simulateWorldMonths(
      { ...activeChronicle, currentDate: advancedDate },
      1,
      STARTING_NPCS,
      Math.random,
      { forceMajorEvent },
    );
    persist(simulated);
  };

  const handlePromoteProtagonistYonko = () => {
    if (!activeChronicle) return;
    const hero = activeChronicle.characters.find((c) => c.isProtagonist);
    if (!hero) return;
    const res = promoteCharacterToYonko(activeChronicle, hero.id);
    setStatusBanner({ tone: res.ok ? 'info' : 'warning', text: res.message });
    if (res.ok) {
      persist(res.chronicle);
    }
  };

  const handleAdvanceDays = (days = 3) => {
    if (!activeChronicle || isSubmitting) return;
    let { chronicle: next } = runWorldDirector(passDays(activeChronicle, days), {
      daysElapsed: days,
      trigger: 'days',
      forceEvent: true,
    });
    next = rotateIslandMap(next, days);
    next = tickCrewAutonomy(next, { daysElapsed: days }).chronicle;
    next = evolvePersistentRivals(next, { daysElapsed: days }).chronicle;
    next = tickExecutions(next, days);
    next = maybeScheduleMarineExecution(next).chronicle;
    next = {
      ...next,
      worldDirector: {
        ...ensureDirectorState(next),
        pacingState: evaluateNarrativePacing(next),
      },
    };
    if (Math.random() < 0.45) {
      next = maybeTriggerDynamicSurprise(next).chronicle;
    }
    // Punto 3: Emboscada dinámica si el calor >= 70 y no hay combate abierto
    if (!next.pendingCombat && (next.worldDirector?.islandHeat ?? 0) >= 70) {
      const ambush = createHeatAmbushCombat(next);
      if (ambush) {
        next = { ...next, pendingCombat: ambush };
        setTab('escena');
      }
    }
    persist(next);
  };

  const handleSimulateStay = (days = 7) => {
    if (!activeChronicle || isSubmitting) return;
    const prevCrewEvents = activeChronicle.worldDirector?.crewEvents?.length ?? 0;
    const prevExecs = activeChronicle.worldDirector?.executions?.length ?? 0;
    const prevSurprises = activeChronicle.worldDirector?.surpriseEvents?.length ?? 0;
    const prevDirEvents = activeChronicle.worldDirector?.activeEvents?.length ?? 0;

    let { chronicle: next } = runWorldDirector(passDays(activeChronicle, days), {
      daysElapsed: days,
      trigger: 'days',
      forceEvent: true,
    });
    next = rotateIslandMap(next, days);
    next = tickCrewAutonomy(next, { daysElapsed: days, force: true }).chronicle;
    next = evolvePersistentRivals(next, { daysElapsed: days }).chronicle;
    next = tickExecutions(next, days);
    const execCheck = maybeScheduleMarineExecution(next);
    next = execCheck.chronicle;
    next = {
      ...next,
      worldDirector: {
        ...ensureDirectorState(next),
        pacingState: evaluateNarrativePacing(next),
      },
    };
    const surpriseRes = maybeTriggerDynamicSurprise(next, { force: Math.random() < 0.72 });
    next = surpriseRes.chronicle;

    const crewDelta = Math.max(0, (next.worldDirector?.crewEvents?.length ?? 0) - prevCrewEvents);
    const execDelta = Math.max(0, (next.worldDirector?.executions?.length ?? 0) - prevExecs);
    const surpriseDelta = Math.max(0, (next.worldDirector?.surpriseEvents?.length ?? 0) - prevSurprises);
    const dirDelta = Math.max(0, (next.worldDirector?.activeEvents?.length ?? 0) - prevDirEvents);

    const bits: string[] = [`Estancia simulada (${days} días en ${next.protagonist.location}).`];
    if (dirDelta > 0) bits.push(`${dirDelta} suceso(s) del Director.`);
    if (crewDelta > 0) bits.push(`${crewDelta} momento(s) de la tripulación.`);
    if (surpriseDelta > 0) bits.push('Nueva sorpresa en puerto.');
    if (execDelta > 0) bits.push('¡Alerta de ejecución pública de la Marina!');
    bits.push('Rivales y rutas de islas actualizados.');
    setStatusBanner({ tone: execDelta > 0 ? 'warning' : 'info', text: bits.join(' ') });

    if (!next.pendingCombat && (next.worldDirector?.islandHeat ?? 0) >= 70) {
      const ambush = createHeatAmbushCombat(next);
      if (ambush) {
        next = { ...next, pendingCombat: ambush };
        setTab('escena');
      }
    }
    persist(next);
  };

  const handleExecutionAction = (executionId: string, action: 'rescatar' | 'sabotear' | 'ignorar') => {
    if (!activeChronicle || isSubmitting) return;
    const res = resolveExecutionIntervention(activeChronicle, executionId, action);
    setStatusBanner({ tone: action === 'ignorar' ? 'warning' : 'info', text: res.message });
    if (res.ok) {
      persist(res.chronicle);
    }
  };

  const handleRomanceAction = (targetId: string, action: RomanceActionKind) => {
    if (!activeChronicle || isSubmitting) return;
    const res = performRomanceAction(activeChronicle, targetId, action);
    setRomanceFeedback(res.message);
    if (res.ok) {
      persist(res.chronicle);
    }
  };

  const handleRotateMap = () => {
    if (!activeChronicle || isSubmitting) return;
    const rotated = rotateIslandMap(passDays(activeChronicle, 3), 3, Math.random, true);
    const { chronicle: next } = runWorldDirector(rotated, {
      daysElapsed: 3,
      trigger: 'days',
    });
    persist(tickCrewAutonomy(next, { daysElapsed: 3 }).chronicle);
  };

  const handleClaimOpportunity = (islandName: string) => {
    if (!activeChronicle || isSubmitting) return;
    const res = claimIslandOpportunity(activeChronicle, islandName);
    if (res.ok) {
      persist(res.chronicle);
    } else {
      setErrorMessage(res.message);
    }
  };

  const handleTriggerCrewMoment = () => {
    if (!activeChronicle || isSubmitting) return;
    const res = tickCrewAutonomy(activeChronicle, { force: true });
    persist(res.chronicle);
  };

  const handleAcceptCrewDestination = (eventId: string, islandName: string) => {
    if (!activeChronicle || isSubmitting) return;
    const resolved = resolveCrewEvent(activeChronicle, eventId);
    persist(resolved);
    setTab('escena');
    void handleRunTurn({
      action: `Zarpo rumbo a ${islandName} siguiendo la sugerencia de mi tripulación.`,
      advanceMonths: 1,
      requiresRoll: false,
      directorTrigger: 'travel',
      overrideChronicle: resolved,
    });
  };

  const handleDismissExtraEdition = () => {
    if (!activeChronicle) return;
    persist(dismissExtraEditionAlert(activeChronicle));
  };

  const handleDismissSurprise = (surpriseId: string) => {
    if (!activeChronicle) return;
    persist(dismissSurpriseEvent(activeChronicle, surpriseId));
  };

  const handleTriggerEncounter = () => {
    if (!activeChronicle || isSubmitting || activeChronicle.pendingCombat) return;
    const enc = generateEncounter(activeChronicle);
    if (!enc) return;
    const dir = ensureDirectorState(activeChronicle);
    persist({
      ...activeChronicle,
      worldDirector: {
        ...dir,
        activeEncounter: enc,
        lastTickNote: `Encuentro en ${enc.location}: ${enc.title}`,
      },
    });
    setTab('escena');
  };

  const handleResolveEncounterOption = (encounterId: string, optionId: string) => {
    if (!activeChronicle || isSubmitting) return;
    const res = resolveEncounterOption(activeChronicle, encounterId, optionId);
    persist(res.chronicle);
    if (res.triggeredCombat) {
      setTab('escena');
    }
  };

  const handleAttendDirectorEvent = (eventId: string, suggestedAction: string) => {
    if (!activeChronicle || isSubmitting) return;
    const updated = markDirectorEventAttended(activeChronicle, eventId);
    persist(updated);
    setTab('escena');
    void handleRunTurn({
      action: suggestedAction,
      advanceMonths: 0,
      requiresRoll: false,
      overrideChronicle: updated,
    });
  };

  const handleIgnoreDirectorEvent = (eventId: string) => {
    if (!activeChronicle || isSubmitting) return;
    const updated = ignoreDirectorEvent(activeChronicle, eventId);
    persist(updated);
  };

  const handleContinueAfterCombat = (nextChronicle: Chronicle, outcomeSummary: string) => {
    persist(nextChronicle);
    setTab('escena');
    void handleRunTurn({
      action: `El combate recién terminó: ${outcomeSummary} Continuá la historia reaccionando de inmediato a este resultado, sus recompensas y el ambiente en la isla.`,
      advanceMonths: 0,
      requiresRoll: false,
      overrideChronicle: nextChronicle,
    });
  };

  const handleRunTurn = async (params: {
    action: string;
    advanceMonths: number;
    requiresRoll: boolean;
    discovery?: string;
    attribute?: keyof Attributes;
    difficulty?: number;
    isTimeSkip?: boolean;
    timeSkipFocus?: string;
    combatAutoSim?: boolean;
    godMode?: boolean;
    turnId?: string;
    directorTrigger?: 'turn' | 'explore' | 'travel' | 'timeskip';
    overrideChronicle?: Chronicle;
  }): Promise<boolean> => {
    const baseChronicle = params.overrideChronicle ?? activeChronicle;
    if (!baseChronicle || isSubmitting) return false;
    const asked = params.advanceMonths ? 0 : monthsFromText(params.action);
    if (asked) params = { ...params, advanceMonths: asked, isTimeSkip: true, timeSkipFocus: params.action.slice(0, 400) };
    if (baseChronicle.pendingCombat) {
      setTab('escena');
      setErrorMessage('Primero resolvé el combate.');
      return false;
    }
    setIsSubmitting(true);
    setErrorMessage(null);

    const previousSnapshot = baseChronicle;
    const turnId =
      params.turnId ?? `turn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (previousSnapshot.processedTurnIds?.includes(turnId)) {
      setIsSubmitting(false);
      return true;
    }

    const attribute = params.attribute ?? 'voluntad';
    const roll = params.requiresRoll
      ? rollCheck({
          attribute,
          attributeValue: previousSnapshot.protagonist.attributes[attribute],
          masteryBonus: getMasteryBonus(
            previousSnapshot.protagonist.haki,
            previousSnapshot.protagonist.devilFruit,
          ),
          difficulty: params.difficulty ?? 13,
          context: params.isTimeSkip
            ? `Elipsis de ${params.advanceMonths} mes(es): ${params.timeSkipFocus || params.action}`
            : params.action,
        })
      : undefined;

    try {
      const response = await fetch('/api/simulate-turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chronicle: buildTurnContext(previousSnapshot),
          playerAction: params.action,
          advanceMonths: params.advanceMonths,
          roll,
          isTimeSkip: params.isTimeSkip,
          timeSkipFocus: params.timeSkipFocus,
          combatAutoSim: Boolean(params.combatAutoSim),
          godMode: Boolean(params.godMode),
          turnId,
        }),
      });

      const rawResponseText = await response.text();
      let payload: { turnId?: string; update?: unknown; error?: string };
      try {
        payload = JSON.parse(rawResponseText) as {
          turnId?: string;
          update?: unknown;
          error?: string;
        };
      } catch {
        setErrorMessage(
          'El servidor devolvió una respuesta no JSON. El estado anterior permanece intacto.',
        );
        return false;
      }

      if (!response.ok || !payload.update) {
        setErrorMessage(
          payload.error || 'No se pudo completar el turno. El estado anterior permanece intacto.',
        );
        return false;
      }

      const validation = validateTurnUpdatePayload(payload.update);
      if (!validation.ok) {
        console.error('[Client][TurnValidationError]', validation.errors, payload.update);
        setErrorMessage(
          `La escena no cumplió el esquema esperado (${validation.errors[0]}). El estado anterior permanece intacto.`,
        );
        return false;
      }

      let nextChronicle = applyTurnUpdate(previousSnapshot, validation.value, {
        advanceMonths: params.advanceMonths,
        playerAction: params.action,
        roll,
        godMode: Boolean(params.godMode),
        turnId: typeof payload.turnId === 'string' ? payload.turnId : turnId,
      });
      const rawCombat = toPendingCombat((validation.value as { combat?: unknown }).combat);
      const detection = detectCombatTrigger(nextChronicle, `${params.action} ${(validation.value as { narrative?: string[] }).narrative?.join(' ') ?? ''}`, {
        sourceKey: turnId,
        explicitCombatFromNarrator: rawCombat,
      });
      if (rawCombat) {
        nextChronicle.pendingCombat = rawCombat;
        setTab('escena');
      } else if (detection.shouldStartCombat && detection.proposedEnemies.length > 0 && !params.action.startsWith('El combate recién terminó:')) {
        nextChronicle.pendingCombat = {
          enemy: detection.proposedEnemies[0],
          participants: detection.proposedEnemies,
          terrain: detection.suggestedTerrain,
          war: false,
          ambush: detection.ambush,
          objective: detection.suggestedObjective,
          combatKey: detection.combatKey,
          situation: detection.situation,
          intro: detection.reason,
        };
        setTab('escena');
      }
      // El mundo avanza solo si avanza el calendario.
      nextChronicle = registerPulses(nextChronicle, previousSnapshot.worldPulses);
      if (params.advanceMonths > 0) {
        nextChronicle = simulateWorldMonths(nextChronicle, params.advanceMonths, STARTING_NPCS).chronicle;
      } else {
        nextChronicle = passDays(nextChronicle, DAYS_PER_SCENE);
      }
      if (params.discovery) {
        nextChronicle.discovered = [...(nextChronicle.discovered ?? []), params.discovery];
      }
      // Director del Mundo: evoluciona el entorno autónomamente sin llamadas extra a Gemini.
      const elapsedDays = params.advanceMonths > 0 ? params.advanceMonths * 30 : DAYS_PER_SCENE;
      nextChronicle = runWorldDirector(nextChronicle, {
        daysElapsed: elapsedDays,
        trigger: params.directorTrigger ?? (params.isTimeSkip ? 'timeskip' : 'turn'),
      }).chronicle;
      nextChronicle = rotateIslandMap(nextChronicle, elapsedDays);
      nextChronicle = tickCrewAutonomy(nextChronicle, { daysElapsed: elapsedDays }).chronicle;
      nextChronicle = evolvePersistentRivals(nextChronicle, { daysElapsed: elapsedDays }).chronicle;
      nextChronicle = tickExecutions(nextChronicle, elapsedDays);
      if (elapsedDays >= 7 || nextChronicle.scenes.length % 4 === 0) {
        nextChronicle = maybeScheduleMarineExecution(nextChronicle).chronicle;
      }
      nextChronicle = {
        ...nextChronicle,
        worldDirector: {
          ...ensureDirectorState(nextChronicle),
          pacingState: evaluateNarrativePacing(nextChronicle),
        },
      };
      if (Math.random() < 0.32) {
        nextChronicle = maybeTriggerDynamicSurprise(nextChronicle).chronicle;
      }
      // Si el calor >= 70 y no hay combate activo al explorar, puede dispararse una emboscada real
      if (!nextChronicle.pendingCombat && params.directorTrigger === 'explore' && (nextChronicle.worldDirector?.islandHeat ?? 0) >= 70) {
        const ambush = createHeatAmbushCombat(nextChronicle);
        if (ambush) {
          nextChronicle.pendingCombat = ambush;
          setTab('escena');
        }
      }

      // Auto-ascenso si el protagonista ya supera el umbral de recompensa Yonko (1.500M ₿)
      const updatedHero = nextChronicle.characters.find((c) => c.isProtagonist);
      if (
        updatedHero &&
        !updatedHero.isYonko &&
        nextChronicle.protagonist.bounty >= 1_500_000_000 &&
        isEligibleForYonko(nextChronicle, updatedHero.id)
      ) {
        const promo = promoteCharacterToYonko(nextChronicle, updatedHero.id);
        if (promo.ok) {
          nextChronicle = promo.chronicle;
          setStatusBanner({ tone: 'info', text: promo.message });
        }
      }

      persist(nextChronicle);
      setTab('escena');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Error de conexión: ${err.message}. El estado anterior permanece intacto.`
          : 'Error de conexión al servidor. El estado anterior permanece intacto.',
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  if (mode === 'title') {
    return (
      <TitleScreen
        savedChronicle={activeChronicle}
        onStartNew={() => setMode('create')}
        onContinue={() => (activeChronicle ? setMode('playing') : handleStartDemo())}
        onStartDemo={handleStartDemo}
      />
    );
  }

  if (mode === 'create') {
    return (
      <CharacterCreator
        onCancel={() => setMode(activeChronicle ? 'playing' : 'title')}
        onCreate={handleCreateChronicle}
      />
    );
  }

  if (!activeChronicle) return null;

  const protagonist = getProtagonist(activeChronicle);
  const protagonistAge = protagonist
    ? calculateAge(
        protagonist.birthYear,
        protagonist.birthMonth,
        activeChronicle.currentDate.year,
        activeChronicle.currentDate.month,
      )
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F1E6] text-[#1A1C20]">
      <header className="sticky top-0 z-30 bg-[#F6F1E6]/98">
        <div className="max-w-7xl mx-auto px-5 md:px-8 h-14 md:h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setMode('title')}
            className="font-serif text-lg font-semibold tracking-tight text-[#143652] hover:text-[#0D2539] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Bitácora del Gran Azul
          </button>

          <nav
            aria-label="Secciones de la bitácora"
            className="hidden md:flex items-center gap-4 text-[13px] font-medium"
          >
            {NAV_TABS.map((item) => {
              const isActive = item.groupIds ? item.groupIds.includes(tab) : tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[#143652] text-[#143652]'
                      : 'border-transparent text-[#505660] hover:text-[#1A1C20]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleManualSave}
            className="px-4 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            {savedFeedback ? 'Guardado' : 'Guardar'}
          </button>
        </div>

        <nav
          aria-label="Navegación móvil"
          className="md:hidden flex items-center gap-4 px-5 pb-2.5 overflow-x-auto text-xs font-medium"
        >
          {NAV_TABS.map((item) => {
            const isActive = item.groupIds ? item.groupIds.includes(tab) : tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-1 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#143652] text-[#143652]'
                    : 'border-transparent text-[#505660]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="nautical-rule" aria-hidden="true" />
      </header>

      <div className="border-b border-[#E5DCCB] bg-[#FBF8F1]/65">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#505660]">
          <span className="text-[#1A1C20] font-medium">
            {protagonist?.name ?? activeChronicle.title}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatShortDate(activeChronicle.currentDate)}</span>
          {protagonistAge !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span>{protagonistAge} años</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{activeChronicle.protagonist.seaRegion}</span>
          <span aria-hidden="true">·</span>
          <span>{activeChronicle.protagonist.location}</span>
          <span aria-hidden="true">·</span>
          <span>{formatBerries(activeChronicle.protagonist.berries)}</span>
          {activeChronicle.protagonist.bounty > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#9B2226]">
                Recompensa {formatBounty(activeChronicle.protagonist.bounty)}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>
            {activeChronicle.rules.canonMode === 'canon_estricto'
              ? 'Canon estricto'
              : 'Universo alternativo'}
          </span>
        </div>
      </div>

      {damagedSaves && (
        <div role="alert" className="bg-[#9B2226] text-[#FBF8F1] text-sm px-5 py-2.5 flex flex-wrap items-center justify-center gap-3">
          <span>Hay datos guardados que no se pudieron abrir. No se borraron.</span>
          <button type="button" className="underline font-medium cursor-pointer"
            onClick={() => downloadJsonFile('partidas-danadas.json', damagedSaves)}>
            Descargar copia
          </button>
        </div>
      )}
      {saveFailed && (
        <div role="alert" className="bg-[#9B2226] text-[#FBF8F1] text-sm px-5 py-2.5 flex flex-wrap items-center justify-center gap-3">
          <span>No se pudo guardar la partida en este navegador. Exportá una copia para no perderla.</span>
          <button
            type="button"
            className="underline font-medium cursor-pointer"
            onClick={() => downloadJsonFile('partida.json', serializeChronicle(activeChronicle))}
          >
            Exportar partida
          </button>
        </div>
      )}

      <main className="flex-1 w-full max-w-7xl mx-auto px-5 md:px-8 py-8 md:py-10">
        {tab === 'escena' && activeChronicle.pendingCombat && (
          <div className="mb-6">
            <CombatPanel
              key={activeChronicle.id + activeChronicle.pendingCombat.enemy.name}
              chronicle={activeChronicle}
              pending={activeChronicle.pendingCombat}
              onUpdate={persist}
              onContinueStory={handleContinueAfterCombat}
            />
          </div>
        )}

        {tab === 'escena' && (
          <SceneView
            chronicle={activeChronicle}
            isSubmitting={isSubmitting}
            errorMessage={errorMessage}
            onDismissError={() => setErrorMessage(null)}
            onSubmitAction={(params) => handleRunTurn(params)}
            onInspectCharacter={(id) => {
              setSelectedCharId(id);
              setTab('personajes');
            }}
            onOpenTimeSkip={() => setIsTimeSkipOpen(true)}
            onOpenMissions={() => setTab('misiones')}
            onOpenArcs={() => setTab('arcos')}
            onAdvanceDays={handleAdvanceDays}
            onSimulateStay={handleSimulateStay}
            onExecutionAction={handleExecutionAction}
            onAttendDirectorEvent={handleAttendDirectorEvent}
            onIgnoreDirectorEvent={handleIgnoreDirectorEvent}
            onTriggerEncounter={handleTriggerEncounter}
            onResolveEncounterOption={handleResolveEncounterOption}
            onDismissExtraEdition={handleDismissExtraEdition}
            onDismissSurprise={handleDismissSurprise}
            onOpenNewspaper={() => setTab('periodico')}
            onOpenPosters={(charId) => {
              setSelectedPosterId(charId ?? null);
              setTab('carteles');
            }}
            statusBanner={statusBanner}
            onDismissStatusBanner={() => setStatusBanner(null)}
          />
        )}

        {(tab === 'mapa' || tab === 'aventura') && (
          <div className="mb-6 flex items-center gap-2 border-b border-[#D5CBB7] pb-3">
            <button
              type="button"
              onClick={() => setTab('mapa')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'mapa' ? 'bg-[#143652] text-[#FBF8F1]' : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              Mapa vivo
            </button>
            <button
              type="button"
              onClick={() => setTab('aventura')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'aventura' ? 'bg-[#143652] text-[#FBF8F1]' : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              Barco y exploración
            </button>
          </div>
        )}

        {tab === 'aventura' && (
          <AdventureView
            chronicle={activeChronicle}
            busy={isSubmitting}
            onUpdate={persist}
            onExplore={(action, discovery) => {
              setTab('escena');
              handleRunTurn({ action, discovery, advanceMonths: 0, requiresRoll: false, directorTrigger: 'explore' });
            }}
            onTravel={(island) => {
              setTab('escena');
              handleRunTurn({ action: `Zarpo rumbo a ${island}.`, advanceMonths: 1, requiresRoll: false, directorTrigger: 'travel' });
            }}
            onOpenNewspaper={() => setTab('periodico')}
            onOpenPosters={(charId) => {
              setSelectedPosterId(charId ?? null);
              setTab('carteles');
            }}
            onOpenMap={() => setTab('mapa')}
          />
        )}

        {tab === 'mapa' && (
          <WorldMapView
            chronicle={activeChronicle}
            busy={isSubmitting}
            onTravel={(island) => {
              setTab('escena');
              void handleRunTurn({
                action: `Zarpo rumbo a ${island}.`,
                advanceMonths: 1,
                requiresRoll: false,
                directorTrigger: 'travel',
              });
            }}
            onClaimOpportunity={handleClaimOpportunity}
            onRotateMap={handleRotateMap}
          />
        )}

        {tab === 'periodico' && (
          <NewspaperView
            chronicle={activeChronicle}
            onSimulateMonth={() => handleSimulateWorldMonth(false)}
            onTriggerMajorEvent={() => handleSimulateWorldMonth(true)}
            onOpenPosterFor={(charId) => {
              setSelectedPosterId(charId);
              setTab('carteles');
            }}
            onOpenCharacter={(charId) => {
              setSelectedCharId(charId);
              setTab('personajes');
            }}
            onPromoteProtagonistYonko={handlePromoteProtagonistYonko}
          />
        )}

        {tab === 'carteles' && (
          <PostersView
            key={selectedPosterId ?? 'posters-all'}
            chronicle={activeChronicle}
            initialSelectedId={selectedPosterId}
            onUpdatePortrait={handleUpdatePortrait}
            onOpenCharacter={(charId) => {
              setSelectedCharId(charId);
              setTab('personajes');
            }}
          />
        )}

        {(tab === 'misiones' || tab === 'arcos') && (
          <div className="mb-6 flex items-center gap-2 border-b border-[#D5CBB7] pb-3">
            <button
              type="button"
              onClick={() => setTab('misiones')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'misiones' ? 'bg-[#143652] text-[#FBF8F1]' : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              Misiones
            </button>
            <button
              type="button"
              onClick={() => setTab('arcos')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'arcos' ? 'bg-[#143652] text-[#FBF8F1]' : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              Arcos
            </button>
          </div>
        )}

        {tab === 'arcos' && (
          <ArcsView
            chronicle={activeChronicle}
            onSetActiveArc={(arcId) => {
              const arcs = activeChronicle.arcs ?? [];
              const target = arcs.find((a) => a.id === arcId);
              if (!target) return;
              persist({
                ...activeChronicle,
                arcs: arcs.map((a) => (a.id === arcId && a.status === 'latente' ? { ...a, status: 'activo' } : a)),
                activeArcId: arcId,
                currentArc: target.status === 'latente' ? { ...target, status: 'activo' } : target,
              });
            }}
            onAddArc={(arc: StoryArc, makeFocus = false) => {
              const nextArcs = [arc, ...(activeChronicle.arcs ?? [])];
              const nextFocusId = makeFocus ? arc.id : activeChronicle.activeArcId ?? arc.id;
              persist({
                ...activeChronicle,
                arcs: nextArcs,
                activeArcId: nextFocusId,
                currentArc: nextArcs.find((a) => a.id === nextFocusId) ?? arc,
              });
            }}
            onUpdateArc={(updated: StoryArc) => {
              const nextArcs = (activeChronicle.arcs ?? []).map((a) => (a.id === updated.id ? updated : a));
              const focusArc =
                nextArcs.find((a) => a.id === activeChronicle.activeArcId) ??
                nextArcs.find((a) => a.status === 'activo') ??
                nextArcs[0];
              persist({ ...activeChronicle, arcs: nextArcs, activeArcId: focusArc?.id, currentArc: focusArc });
            }}
            onDeleteArc={(arcId) => {
              const nextArcs = (activeChronicle.arcs ?? []).filter((a) => a.id !== arcId);
              const focusArc =
                nextArcs.find((a) => a.id === activeChronicle.activeArcId) ?? nextArcs[0];
              persist({ ...activeChronicle, arcs: nextArcs, activeArcId: focusArc?.id, currentArc: focusArc });
            }}
          />
        )}

        {tab === 'misiones' && (
          <MissionsView
            chronicle={activeChronicle}
            onAddMission={(mission: MissionEntry) =>
              persist({ ...activeChronicle, missions: [mission, ...(activeChronicle.missions ?? [])] })
            }
            onUpdateMission={(mission: MissionEntry) =>
              persist({
                ...activeChronicle,
                missions: (activeChronicle.missions ?? []).map((m) => (m.id === mission.id ? mission : m)),
              })
            }
            onDeleteMission={(id) =>
              persist({
                ...activeChronicle,
                missions: (activeChronicle.missions ?? []).filter((m) => m.id !== id),
              })
            }
          />
        )}

        {tab === 'personajes' && (
          <CharactersView
            chronicle={activeChronicle}
            selectedId={selectedCharId}
            onSelectId={(id) => {
              setSelectedCharId(id);
              setRomanceFeedback(null);
            }}
            onAddCharacter={(character: CharacterSheet) =>
              persist({ ...activeChronicle, characters: [...activeChronicle.characters, character] })
            }
            onUpdateCharacter={(character: CharacterSheet) =>
              persist({
                ...activeChronicle,
                characters: activeChronicle.characters.map((c) => (c.id === character.id ? character : c)),
              })
            }
            onOpenPoster={(charId) => {
              setSelectedPosterId(charId);
              setTab('carteles');
            }}
            onTriggerCrewMoment={handleTriggerCrewMoment}
            onAcceptCrewDestination={handleAcceptCrewDestination}
            onRomanceAction={handleRomanceAction}
            romanceFeedback={romanceFeedback}
          />
        )}

        {(tab === 'biblia' || tab === 'linea-temporal') && (
          <div className="mb-6 flex items-center gap-2 border-b border-[#D5CBB7] pb-3">
            <button
              type="button"
              onClick={() => setTab('biblia')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'biblia' ? 'bg-[#143652] text-[#FBF8F1]' : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              Bitácora
            </button>
            <button
              type="button"
              onClick={() => setTab('linea-temporal')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'linea-temporal' ? 'bg-[#143652] text-[#FBF8F1]' : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              Cronología
            </button>
          </div>
        )}

        {tab === 'biblia' && (
          <BibleView
            chronicle={activeChronicle}
            onAddEntry={(entry: BibleEntry) =>
              persist({ ...activeChronicle, bible: [entry, ...activeChronicle.bible] })
            }
            onUpdateEntry={(entry: BibleEntry) =>
              persist({
                ...activeChronicle,
                bible: activeChronicle.bible.map((e) => (e.id === entry.id ? entry : e)),
              })
            }
            onDeleteEntry={(id) =>
              persist({ ...activeChronicle, bible: activeChronicle.bible.filter((e) => e.id !== id) })
            }
          />
        )}

        {tab === 'linea-temporal' && (
          <TimelineView chronicle={activeChronicle} onOpenTimeSkip={() => setIsTimeSkipOpen(true)} />
        )}

        {tab === 'reglas' && (
          <RulesView
            chronicle={activeChronicle}
            savedRuns={savedRuns}
            onUpdateRules={(rules: SimulationRules) => persist({ ...activeChronicle, rules })}
            onLoadRun={(run) => {
              persist(run);
              setTab('escena');
              setErrorMessage(null);
            }}
            onDeleteRun={(id) => {
              const remaining = deleteChronicle(id);
              setSavedRuns(remaining);
              if (activeChronicle.id === id) {
                if (remaining.length > 0) setActiveChronicle(remaining[0]);
                else {
                  setActiveChronicle(null);
                  setMode('title');
                }
              }
            }}
            onImportRun={(run) => {
              persist(run);
              setTab('escena');
            }}
            onNewRun={() => setMode('create')}
          />
        )}
      </main>

      <Extras chronicle={activeChronicle} onUpdate={persist} />

      <TimeSkipModal
        isOpen={isTimeSkipOpen}
        isSubmitting={isSubmitting}
        onClose={() => setIsTimeSkipOpen(false)}
        onConfirm={({ months, focus, attribute, withRoll }) =>
          handleRunTurn({
            action: `Elipsis de ${months} ${months === 1 ? 'mes' : 'meses'}: ${focus}`,
            advanceMonths: months,
            requiresRoll: withRoll,
            attribute,
            difficulty: months >= 6 ? 15 : 13,
            isTimeSkip: true,
            timeSkipFocus: focus,
          })
        }
      />
    </div>
  );
}
