import { advanceWorld } from './simulation/world';
import { CombatPanel } from './components/CombatPanel';
import { toPendingCombat } from './simulation/combat';
import { AdventureView } from './components/AdventureView';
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
  SimulationRules,
  StoryArc,
} from './simulation/types';
import {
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

const NAV_TABS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'escena', label: 'Escena' },
  { id: 'aventura', label: 'Aventura' },
  { id: 'arcos', label: 'Sagas y arcos' },
  { id: 'misiones', label: 'Misiones' },
  { id: 'personajes', label: 'Tripulación' },
  { id: 'biblia', label: 'Bitácora' },
  { id: 'linea-temporal', label: 'Cronología' },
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isTimeSkipOpen, setIsTimeSkipOpen] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (mode === 'playing' && !activeChronicle) {
      const demo = createDemoChronicle();
      saveChronicle(demo);
      setActiveChronicle(demo);
      setSavedRuns(loadAllChronicles());
    }
  }, [activeChronicle, mode]);

  useEffect(() => {
    document.body.dataset.state = mode;
  }, [mode]);

  const persist = (next: Chronicle) => {
    setActiveChronicle(next);
    setSaveFailed(!saveChronicle(next));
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
    const demo = createDemoChronicle();
    persist(demo);
    setTab('escena');
    setErrorMessage(null);
    setMode('playing');
  };

  const handleCreateChronicle = (draft: CharacterDraft) => {
    const created = createChronicleFromDraft(draft);
    persist(created);
    setTab('escena');
    setErrorMessage(null);
    setMode('playing');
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
  }): Promise<boolean> => {
    if (!activeChronicle || isSubmitting) return false;
    if (activeChronicle.pendingCombat) {
      setTab('escena');
      setErrorMessage('Primero resolvé el combate.');
      return false;
    }
    setIsSubmitting(true);
    setErrorMessage(null);

    const previousSnapshot = activeChronicle;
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

      const nextChronicle = applyTurnUpdate(previousSnapshot, validation.value, {
        advanceMonths: params.advanceMonths,
        playerAction: params.action,
        roll,
        godMode: Boolean(params.godMode),
        turnId: typeof payload.turnId === 'string' ? payload.turnId : turnId,
      });
      nextChronicle.pendingCombat = toPendingCombat((validation.value as { combat?: unknown }).combat);
      if (nextChronicle.pendingCombat) setTab('escena');
      // El mundo avanza con el tiempo, o un poco cada cuatro escenas.
      const ticks = params.advanceMonths || (nextChronicle.scenes.length % 4 === 0 ? 1 : 0);
      const world = advanceWorld(nextChronicle, ticks);
      nextChronicle.npcs = world.npcs;
      nextChronicle.worldPulses = world.worldPulses;
      if (params.discovery) {
        nextChronicle.discovered = [...(nextChronicle.discovered ?? []), params.discovery];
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
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === item.id
                    ? 'border-[#143652] text-[#143652]'
                    : 'border-transparent text-[#505660] hover:text-[#1A1C20]'
                }`}
              >
                {item.label}
              </button>
            ))}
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
          {NAV_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-1 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'border-[#143652] text-[#143652]'
                  : 'border-transparent text-[#505660]'
              }`}
            >
              {item.label}
            </button>
          ))}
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
          />
        )}

        {tab === 'aventura' && (
          <AdventureView
            chronicle={activeChronicle}
            busy={isSubmitting}
            onUpdate={persist}
            onExplore={(action, discovery) => {
              setTab('escena');
              handleRunTurn({ action, discovery, advanceMonths: 0, requiresRoll: false });
            }}
            onTravel={(island) => {
              setTab('escena');
              handleRunTurn({ action: `Zarpo rumbo a ${island}.`, advanceMonths: 1, requiresRoll: false });
            }}
          />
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
            onSelectId={setSelectedCharId}
            onAddCharacter={(character: CharacterSheet) =>
              persist({ ...activeChronicle, characters: [...activeChronicle.characters, character] })
            }
            onUpdateCharacter={(character: CharacterSheet) =>
              persist({
                ...activeChronicle,
                characters: activeChronicle.characters.map((c) => (c.id === character.id ? character : c)),
              })
            }
          />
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
