import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  Attributes,
  CanonMode,
  CanonRelationKind,
  CanonRelationshipDraft,
  CharacterDraft,
  CompanionSetup,
  DevilFruitChoice,
  DevilFruitType,
  DynamicFollowUpAnswer,
  FactionAffiliation,
  FightingDiscipline,
  HaoshokuChoice,
  StartingPowerTier,
} from '../simulation/types';
import {
  AFFILIATION_OPTIONS,
  CANON_CHARACTER_CATALOG,
  CANON_RELATION_LABELS,
  DEVIL_FRUIT_CHOICES,
  ONE_PIECE_TIMELINE_PRESETS,
  POWER_TIER_OPTIONS,
  buildSmartFollowUpQuestions,
  createEmptyCharacterDraft,
  getCanonicalEraCanonModeDefault,
  getTimelinePreset,
  validateCreatorStep,
} from '../simulation/characterCreation';
import {
  ATTRIBUTE_LABELS,
  SEA_REGIONS,
  calculateAge,
  formatBerries,
  formatBounty,
} from '../simulation/engine';

interface CharacterCreatorProps {
  onCancel: () => void;
  onCreate: (draft: CharacterDraft) => void;
}

const STEP_META = [
  { id: 1, short: 'Identidad', title: 'Identidad del protagonista' },
  { id: 2, short: 'Afiliación', title: 'Camino, afiliación y compañía' },
  { id: 3, short: 'Fruta', title: 'Fruta del Diablo' },
  { id: 4, short: 'Haki', title: 'Haki y estilo de combate' },
  { id: 5, short: 'Canon', title: 'Relación con personajes canon' },
  { id: 6, short: 'Cronología', title: 'Momento de inicio y edades' },
  { id: 7, short: 'Nivel', title: 'Nivel inicial y atributos' },
  { id: 8, short: 'Mundo', title: 'Aventura y preguntas inteligentes' },
  { id: 9, short: 'Confirmar', title: 'Ficha completa y confirmación' },
] as const;

const DISCIPLINES: FightingDiscipline[] = [
  'Pirata novato',
  'Espadachín',
  'Artes marciales',
  'Rokushiki',
  'Tirador',
  'Navegante / Clima',
  'Científico / Cyborg',
  'Marine',
  'Luchador libre',
];

const FRUIT_TYPES: DevilFruitType[] = [
  'Paramecia',
  'Zoan',
  'Zoan Antigua',
  'Zoan Mitológica',
  'Logia',
];

const RELATION_KEYS: CanonRelationKind[] = [
  'no_se_conocen',
  'amigos',
  'rivales',
  'enemigos',
  'familiares',
  'companeros',
  'deuda_historia',
  'personalizada',
];

export function CharacterCreator({ onCancel, onCreate }: CharacterCreatorProps) {
  const [step, setStep] = useState<number>(1);
  const [draft, setDraft] = useState<CharacterDraft>(() => createEmptyCharacterDraft());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [customCanonName, setCustomCanonName] = useState('');
  const [isLoadingAiQuestions, setIsLoadingAiQuestions] = useState(false);
  const [aiQuestionError, setAiQuestionError] = useState<string | null>(null);
  const [aiFollowUps, setAiFollowUps] = useState<
    Array<{ id: string; contextTag: string; question: string }>
  >([]);

  const update = <K extends keyof CharacterDraft>(key: K, value: CharacterDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (errors[key as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key as string];
        return next;
      });
    }
  };

  // Dynamic deterministic follow-up questions strictly dependent on player choices
  const autoFollowUpQuestions = useMemo(() => buildSmartFollowUpQuestions(draft), [draft]);
  const allFollowUpQuestions = useMemo(() => {
    const merged = [...autoFollowUpQuestions];
    for (const q of aiFollowUps) {
      if (!merged.some((m) => m.id === q.id)) merged.push(q);
    }
    return merged;
  }, [autoFollowUpQuestions, aiFollowUps]);

  // Keep draft.dynamicAnswers synced with answer text keyed by question id
  const getAnswer = (id: string) =>
    draft.dynamicAnswers.find((a) => a.id === id)?.answer ?? '';

  const setAnswer = (
    q: { id: string; contextTag: string; question: string },
    answer: string,
    source: 'auto' | 'ia' = 'auto',
  ) => {
    setDraft((prev) => {
      const rest = prev.dynamicAnswers.filter((a) => a.id !== q.id);
      return {
        ...prev,
        dynamicAnswers: [...rest, { ...q, answer, source }],
      };
    });
  };

  // Sync Fruit flag with explicit choice
  useEffect(() => {
    const has =
      draft.devilFruitChoice !== 'ninguna' && draft.devilFruitChoice !== 'descubrir';
    if (draft.hasDevilFruit !== has) {
      setDraft((prev) => ({ ...prev, hasDevilFruit: has }));
    }
  }, [draft.devilFruitChoice, draft.hasDevilFruit]);

  const selectDevilFruitChoice = (choice: DevilFruitChoice) => {
    const meta = DEVIL_FRUIT_CHOICES.find((c) => c.value === choice);
    setDraft((prev) => ({
      ...prev,
      devilFruitChoice: choice,
      hasDevilFruit: choice !== 'ninguna' && choice !== 'descubrir',
      devilFruitType:
        choice === 'ninguna' || choice === 'descubrir'
          ? 'Ninguna'
          : meta?.fruitType ?? (prev.devilFruitType === 'Ninguna' ? 'Paramecia' : prev.devilFruitType),
      devilFruitName:
        choice === 'ninguna' || choice === 'descubrir' ? '' : prev.devilFruitName,
      devilFruitDesc:
        choice === 'ninguna' || choice === 'descubrir' ? '' : prev.devilFruitDesc,
      devilFruitTechniques:
        choice === 'ninguna' || choice === 'descubrir' ? '' : prev.devilFruitTechniques,
    }));
  };

  const toggleCanonCharacter = (canonId: string, canonName: string) => {
    setDraft((prev) => {
      const exists = prev.canonRelationships.some((r) => r.canonId === canonId);
      if (exists) {
        return {
          ...prev,
          canonRelationships: prev.canonRelationships.filter((r) => r.canonId !== canonId),
        };
      }
      const nextRel: CanonRelationshipDraft = {
        canonId,
        canonName,
        knowsPersonally: true,
        relationKind: 'amigos',
        customRelation: '',
        details: '',
      };
      return { ...prev, canonRelationships: [...prev.canonRelationships, nextRel] };
    });
  };

  const updateCanonRelation = (
    canonId: string,
    patch: Partial<CanonRelationshipDraft>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      canonRelationships: prev.canonRelationships.map((r) =>
        r.canonId === canonId ? { ...r, ...patch } : r,
      ),
    }));
  };

  const handleAddCustomCanon = () => {
    const clean = customCanonName.trim();
    if (!clean) return;
    const id = `custom-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;
    setDraft((prev) => ({
      ...prev,
      canonRelationships: [
        ...prev.canonRelationships,
        {
          canonId: id,
          canonName: clean,
          knowsPersonally: true,
          relationKind: 'personalizada',
          customRelation: '',
          details: '',
        },
      ],
    }));
    setCustomCanonName('');
  };

  const handleSelectPowerTier = (tier: StartingPowerTier) => {
    const opt = POWER_TIER_OPTIONS.find((o) => o.value === tier);
    if (!opt) return;
    setDraft((prev) => ({
      ...prev,
      powerTier: tier,
      attributes: { ...opt.suggestedAttrs },
      startingBounty: tier === 'pirata_reconocido' || tier === 'excepcional' ? opt.suggestedBounty : prev.startingBounty,
      startingBerries: opt.suggestedBerries,
    }));
  };

  const handleSelectEra = (eraId: string) => {
    const preset = getTimelinePreset(eraId);
    setDraft((prev) => ({
      ...prev,
      eraId: preset.id,
      eraLabel: preset.label,
      startYear: preset.phase === 'custom' ? prev.startYear : preset.year,
      startMonth: preset.phase === 'custom' ? prev.startMonth : preset.month,
      seaRegion: preset.phase === 'custom' ? prev.seaRegion : preset.defaultSea,
      canonMode: getCanonicalEraCanonModeDefault(preset.phase),
    }));
  };

  const handleGenerateAiQuestions = async () => {
    setIsLoadingAiQuestions(true);
    setAiQuestionError(null);
    const summaryLines = [
      `Nombre: ${draft.name || '(sin definir)'} | Edad: ${draft.age} | Isla origen: ${draft.origin || '(sin definir)'}`,
      `Padres: ${draft.parents || 'no indicados'} | Familiares: ${draft.familyAndSiblings || 'no indicados'}`,
      `Sueño: ${draft.wantsConscious || 'no indicado'} | Personalidad: ${draft.personality || 'no indicada'}`,
      `Límites morales: ${draft.moralRedLines || 'no indicados'}`,
      `Afiliación: ${draft.affiliation === 'Otra' ? draft.customAffiliation : draft.affiliation} | Compañía: ${draft.companionSetup} (${draft.companionNotes || 'sin notas'})`,
      `Fruta: ${draft.devilFruitChoice} ${draft.devilFruitName ? `(${draft.devilFruitName} - ${draft.devilFruitType})` : ''}`,
      `Haki: Obs ${draft.kenbunshokuLevel}%, Arm ${draft.busoshokuLevel}%, Rey ${draft.haoshokuChoice} (${draft.haoshokuLevel}%)`,
      `Rokushiki: ${draft.rokushikiTrained ? 'Sí' : 'No'} | Estilo: ${draft.customStyle || draft.discipline}`,
      `Relaciones canon: ${
        draft.canonRelationships.length > 0
          ? draft.canonRelationships
              .map(
                (r) =>
                  `${r.canonName}: ${r.knowsPersonally ? 'en persona' : 'de oídas'} (${
                    r.relationKind === 'personalizada' ? r.customRelation : CANON_RELATION_LABELS[r.relationKind]
                  }) ${r.details}`,
              )
              .join('; ')
          : 'Ninguna definida'
      }`,
      `Cronología: ${draft.eraLabel} (Año ${draft.startYear}, Mes ${draft.startMonth}) | Nivel: ${draft.powerTier}`,
      `Preguntas ya mostradas: ${allFollowUpQuestions.map((q) => q.contextTag).join(', ')}`,
    ].join('\n');

    try {
      const res = await fetch('/api/character-followups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: summaryLines }),
      });
      const data = (await res.json()) as {
        questions?: Array<{ id: string; contextTag: string; question: string }>;
        error?: string;
      };
      if (!res.ok || !data.questions?.length) {
        setAiQuestionError(data.error || 'No se pudieron generar preguntas adicionales.');
        return;
      }
      setAiFollowUps(data.questions.map((q) => ({ ...q })));
    } catch {
      setAiQuestionError('No hubo conexión para generar preguntas adicionales.');
    } finally {
      setIsLoadingAiQuestions(false);
    }
  };

  const applyOptionalTemplate = () => {
    const preset = ONE_PIECE_TIMELINE_PRESETS[0];
    setDraft({
      ...createEmptyCharacterDraft(),
      name: 'Kaelen Draven',
      alias: 'Vela Gris',
      age: 18,
      race: 'Humano',
      birthplace: 'Loguetown',
      origin: 'Loguetown',
      parents: 'Un ex-sargento retirado de la Marina y una cartógrafa local.',
      familyAndSiblings: 'Hijo único.',
      personality: 'Sereno, observador, terco cuando da su palabra.',
      motivation: 'Demostrar que puede cruzar Grand Line bajo sus propias reglas.',
      moralRedLines: 'Jamás abandona a un compañero herido ni vende inocentes.',
      wantsConscious: 'Trazar un mapa propio de Grand Line y zarpar con un barco digno.',
      occupation: 'Cazarrecompensas y cartógrafo',
      affiliation: 'Cazarrecompensas',
      companionSetup: 'solo',
      eraId: preset.id,
      eraLabel: preset.label,
      startYear: preset.year,
      startMonth: preset.month,
      seaRegion: 'East Blue',
      discipline: 'Espadachín',
      devilFruitChoice: 'ninguna',
      hasDevilFruit: false,
      powerTier: 'principiante',
      startingBerries: 35000,
      canonRelationships: [],
    });
    setErrors({});
  };

  const goToStep = (next: number) => {
    setStep(Math.max(1, Math.min(9, next)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNext = () => {
    const stepErrors = validateCreatorStep(step, draft);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    goToStep(step + 1);
  };

  const handleFinalConfirm = () => {
    for (let s = 1; s <= 7; s++) {
      const sErr = validateCreatorStep(s, draft);
      if (Object.keys(sErr).length > 0) {
        setErrors(sErr);
        goToStep(s);
        return;
      }
    }
    onCreate({
      ...draft,
      dynamicAnswers: allFollowUpQuestions
        .map((q) => ({
          id: q.id,
          contextTag: q.contextTag,
          question: q.question,
          answer: getAnswer(q.id),
          source: (aiFollowUps.some((a) => a.id === q.id) ? 'ia' : 'auto') as 'auto' | 'ia',
        }))
        .filter((a) => a.answer.trim().length > 0),
    });
  };

  const currentEra = getTimelinePreset(draft.eraId);
  const currentStepMeta = STEP_META[step - 1];
  const attributeTotal = Object.values(draft.attributes).reduce((acc, n) => acc + n, 0);
  const effectiveAffiliation =
    draft.affiliation === 'Otra'
      ? draft.customAffiliation.trim() || 'Por definir'
      : draft.affiliation;

  const agePreviewChars = useMemo(
    () =>
      CANON_CHARACTER_CATALOG.filter((c) =>
        ['canon-luffy', 'canon-zoro', 'canon-ace', 'canon-shanks', 'canon-law', 'canon-garp'].includes(c.id),
      ),
    [],
  );

  return (
    <div className="min-h-screen bg-[#F6F1E6] text-[#1A1C20] py-8 px-5 md:px-10">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#D5CBB7]">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-2 text-sm text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>

          <button
            type="button"
            onClick={applyOptionalTemplate}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#143652] hover:text-[#0D2539] underline underline-offset-4 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Cargar ejemplo opcional</span>
          </button>
        </div>

        {/* Progress & Step Header */}
        <header className="space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-mono text-[#A67628] tabular-nums">
              Módulo de creación profunda · Etapa {step} de {STEP_META.length}
            </p>
            <h1 className="font-serif text-3xl md:text-4xl font-semibold tracking-tight text-[#1A1C20]">
              {currentStepMeta.title}
            </h1>
            <p className="text-sm text-[#565B63] max-w-[68ch]">
              Vos decidís cada rasgo de tu protagonista. El narrador no inventará Frutas del
              Diablo, Haki, familia ni vínculos canon sin tu autorización.
            </p>
          </div>

          <nav
            aria-label="Etapas de creación"
            className="flex items-center gap-1 overflow-x-auto pb-2 border-b border-[#D5CBB7]"
          >
            {STEP_META.map((s) => {
              const active = step === s.id;
              const completed = s.id < step;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToStep(s.id)}
                  className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#143652] text-[#143652]'
                      : completed
                        ? 'border-[#A67628]/60 text-[#1A1C20] hover:text-[#143652]'
                        : 'border-transparent text-[#565B63] hover:text-[#1A1C20]'
                  }`}
                >
                  <span className="font-mono tabular-nums mr-1">{s.id}.</span>
                  {s.short}
                </button>
              );
            })}
          </nav>
        </header>

        {/* STEP 1 — IDENTIDAD */}
        {step === 1 && (
          <section className="grid md:grid-cols-2 gap-5">
            <label className="space-y-1.5">
              <span className="block text-sm font-medium">¿Cómo se llama el protagonista? *</span>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => update('name', e.target.value)}
                placeholder="Escribí el nombre libremente..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
              {errors.name && <p className="text-xs text-[#9B2226]">{errors.name}</p>}
            </label>

            <label className="space-y-1.5">
              <span className="block text-sm font-medium">Apodo / epíteto (opcional)</span>
              <input
                type="text"
                value={draft.alias}
                onChange={(e) => update('alias', e.target.value)}
                placeholder="Solo si ya tiene uno al empezar..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block text-sm font-medium">¿Qué edad tiene? *</span>
              <input
                type="number"
                min={5}
                max={120}
                value={draft.age}
                onChange={(e) => update('age', Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm font-mono tabular-nums"
              />
              {errors.age && <p className="text-xs text-[#9B2226]">{errors.age}</p>}
            </label>

            <label className="space-y-1.5">
              <span className="block text-sm font-medium">Raza</span>
              <input
                type="text"
                value={draft.race}
                onChange={(e) => update('race', e.target.value)}
                placeholder="Humano, Gyojin, Mink, Gigante, Lunaria, personalizada..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block text-sm font-medium">¿Dónde nació?</span>
              <input
                type="text"
                value={draft.birthplace}
                onChange={(e) => update('birthplace', e.target.value)}
                placeholder="Ciudad, reino, barco o mar..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block text-sm font-medium">¿Cuál es su isla de origen / partida? *</span>
              <input
                type="text"
                value={draft.origin}
                onChange={(e) => update('origin', e.target.value)}
                placeholder="Ej. Villa Foosha, Loguetown, isla original..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
              {errors.origin && <p className="text-xs text-[#9B2226]">{errors.origin}</p>}
            </label>

            <label className="space-y-1.5">
              <span className="block text-sm font-medium">¿Quiénes son sus padres?</span>
              <input
                type="text"
                value={draft.parents}
                onChange={(e) => update('parents', e.target.value)}
                placeholder="Libres, desconocidos, originales o un personaje canon..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block text-sm font-medium">¿Tiene hermanos o familiares importantes?</span>
              <input
                type="text"
                value={draft.familyAndSiblings}
                onChange={(e) => update('familyAndSiblings', e.target.value)}
                placeholder="Ninguno, o describí quiénes son..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
            </label>

            <label className="space-y-1.5 md:col-span-2">
              <span className="block text-sm font-medium">¿Cuál es su sueño? *</span>
              <textarea
                rows={2}
                value={draft.wantsConscious}
                onChange={(e) => update('wantsConscious', e.target.value)}
                placeholder="La meta grande que lo empuja a salir al mar..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
              {errors.wantsConscious && <p className="text-xs text-[#9B2226]">{errors.wantsConscious}</p>}
            </label>

            <label className="space-y-1.5">
              <span className="block text-sm font-medium">¿Cuál es su personalidad? *</span>
              <textarea
                rows={2}
                value={draft.personality}
                onChange={(e) => update('personality', e.target.value)}
                placeholder="Carácter, virtudes y defectos..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
              {errors.personality && <p className="text-xs text-[#9B2226]">{errors.personality}</p>}
            </label>

            <label className="space-y-1.5">
              <span className="block text-sm font-medium">¿Qué lo motiva?</span>
              <textarea
                rows={2}
                value={draft.motivation}
                onChange={(e) => update('motivation', e.target.value)}
                placeholder="Promesa, rencor, curiosidad, proteger a alguien..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
            </label>

            <label className="space-y-1.5 md:col-span-2">
              <span className="block text-sm font-medium">¿Qué cosas jamás haría? (límites morales)</span>
              <input
                type="text"
                value={draft.moralRedLines}
                onChange={(e) => update('moralRedLines', e.target.value)}
                placeholder="Ej. Nunca traicionar a un amigo, nunca dañar civiles..."
                className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
            </label>
          </section>
        )}

        {/* STEP 2 — AFILIACIÓN */}
        {step === 2 && (
          <section className="space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-medium">¿Qué camino quiere seguir?</p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {AFFILIATION_OPTIONS.map((opt) => {
                  const selected = draft.affiliation === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update('affiliation', opt.value as FactionAffiliation)}
                      className={`text-left p-4 rounded-md border transition-colors cursor-pointer space-y-1 ${
                        selected
                          ? 'bg-[#143652] border-[#143652] text-[#FBF8F1]'
                          : 'bg-[#FBF8F1] border-[#D5CBB7] hover:border-[#143652] text-[#1A1C20]'
                      }`}
                    >
                      <p className="font-serif text-base font-semibold">{opt.label}</p>
                      <p className={`text-xs ${selected ? 'text-[#E5DEC9]' : 'text-[#565B63]'}`}>
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
              {draft.affiliation === 'Otra' && (
                <label className="block space-y-1.5 max-w-md pt-2">
                  <span className="text-xs font-medium text-[#565B63]">
                    Escribí tu afiliación personalizada *
                  </span>
                  <input
                    type="text"
                    value={draft.customAffiliation}
                    onChange={(e) => update('customAffiliation', e.target.value)}
                    placeholder="Ej. Arqueólogo errante, Agente Cipher Pol..."
                    className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                  />
                  {errors.customAffiliation && (
                    <p className="text-xs text-[#9B2226]">{errors.customAffiliation}</p>
                  )}
                </label>
              )}
            </div>

            <div className="pt-4 border-t border-[#D5CBB7] space-y-3">
              <p className="text-sm font-medium">¿Cómo comienza su viaje?</p>
              <div className="grid sm:grid-cols-3 gap-3">
                {(
                  [
                    { id: 'solo', label: 'Solo', desc: 'Empieza por su cuenta.' },
                    { id: 'companeros', label: 'Con compañeros', desc: 'Uno o más aliados iniciales.' },
                    { id: 'tripulacion', label: 'Con tripulación', desc: 'Ya lidera o integra una banda.' },
                  ] as Array<{ id: CompanionSetup; label: string; desc: string }>
                ).map((c) => {
                  const selected = draft.companionSetup === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => update('companionSetup', c.id)}
                      className={`text-left p-4 rounded-md border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#EDE5D5] border-[#143652] text-[#1A1C20]'
                          : 'bg-[#FBF8F1] border-[#D5CBB7] hover:border-[#143652]'
                      }`}
                    >
                      <p className="font-serif font-semibold text-base">{c.label}</p>
                      <p className="text-xs text-[#565B63] mt-0.5">{c.desc}</p>
                    </button>
                  );
                })}
              </div>

              {draft.companionSetup !== 'solo' && (
                <div className="grid md:grid-cols-2 gap-4 pt-3">
                  <label className="space-y-1.5 md:col-span-2">
                    <span className="block text-xs font-medium text-[#565B63]">
                      ¿Quiénes te acompañan desde el primer día?
                    </span>
                    <textarea
                      rows={2}
                      value={draft.companionNotes}
                      onChange={(e) => update('companionNotes', e.target.value)}
                      placeholder="Nombres, roles o historia breve de tus compañeros iniciales..."
                      className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="block text-xs font-medium text-[#565B63]">
                      Nombre de la tripulación / unidad (opcional)
                    </span>
                    <input
                      type="text"
                      value={draft.crewName}
                      onChange={(e) => update('crewName', e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="block text-xs font-medium text-[#565B63]">
                      Nombre del barco (opcional)
                    </span>
                    <input
                      type="text"
                      value={draft.shipName}
                      onChange={(e) => update('shipName', e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                    />
                  </label>
                </div>
              )}
            </div>
          </section>
        )}

        {/* STEP 3 — FRUTA DEL DIABLO */}
        {step === 3 && (
          <section className="space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-medium">
                ¿El protagonista tiene una Fruta del Diablo?
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                {DEVIL_FRUIT_CHOICES.map((opt) => {
                  const selected = draft.devilFruitChoice === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => selectDevilFruitChoice(opt.value)}
                      className={`text-left p-4 rounded-md border transition-colors cursor-pointer space-y-1 ${
                        selected
                          ? 'bg-[#143652] border-[#143652] text-[#FBF8F1]'
                          : 'bg-[#FBF8F1] border-[#D5CBB7] hover:border-[#143652] text-[#1A1C20]'
                      }`}
                    >
                      <p className="font-serif font-semibold text-base">{opt.label}</p>
                      <p className={`text-xs ${selected ? 'text-[#E5DEC9]' : 'text-[#565B63]'}`}>
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {draft.hasDevilFruit && (
              <div className="p-5 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-4">
                <h2 className="font-serif text-lg font-semibold">
                  Detalles de tu Fruta del Diablo
                </h2>
                <div className="grid md:grid-cols-2 gap-4">
                  <label className="space-y-1.5">
                    <span className="block text-xs font-medium text-[#565B63]">
                      Nombre de la fruta *
                    </span>
                    <input
                      type="text"
                      value={draft.devilFruitName}
                      onChange={(e) => update('devilFruitName', e.target.value)}
                      placeholder="Ej. Mera Mera no Mi o tu fruta original..."
                      className="w-full px-3.5 py-2.5 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-sm"
                    />
                    {errors.devilFruitName && (
                      <p className="text-xs text-[#9B2226]">{errors.devilFruitName}</p>
                    )}
                  </label>

                  <label className="space-y-1.5">
                    <span className="block text-xs font-medium text-[#565B63]">Categoría</span>
                    <select
                      value={draft.devilFruitType}
                      onChange={(e) => update('devilFruitType', e.target.value as DevilFruitType)}
                      className="w-full px-3.5 py-2.5 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-sm"
                    >
                      {FRUIT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5 md:col-span-2">
                    <span className="block text-xs font-medium text-[#565B63]">
                      Habilidades y cómo funciona *
                    </span>
                    <textarea
                      rows={2}
                      value={draft.devilFruitDesc}
                      onChange={(e) => update('devilFruitDesc', e.target.value)}
                      placeholder="Qué poder otorga y cómo se aplica en combate o exploración..."
                      className="w-full px-3.5 py-2.5 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-sm"
                    />
                    {errors.devilFruitDesc && (
                      <p className="text-xs text-[#9B2226]">{errors.devilFruitDesc}</p>
                    )}
                  </label>

                  <label className="space-y-1.5">
                    <span className="block text-xs font-medium text-[#565B63]">
                      Limitaciones y debilidades
                    </span>
                    <input
                      type="text"
                      value={draft.devilFruitWeakness}
                      onChange={(e) => update('devilFruitWeakness', e.target.value)}
                      placeholder="Agua del mar, Kairoseki y contadores propios..."
                      className="w-full px-3.5 py-2.5 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-sm"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="block text-xs font-medium text-[#565B63]">
                      Técnicas conocidas (separadas por comas)
                    </span>
                    <input
                      type="text"
                      value={draft.devilFruitTechniques}
                      onChange={(e) => update('devilFruitTechniques', e.target.value)}
                      placeholder="Ej. Paso de humo, Corte glacial..."
                      className="w-full px-3.5 py-2.5 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-sm"
                    />
                  </label>

                  <label className="space-y-1.5 md:col-span-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#565B63]">Nivel de dominio inicial</span>
                      <span className="font-mono tabular-nums text-[#143652]">
                        {draft.devilFruitMastery}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={95}
                      step={5}
                      value={draft.devilFruitMastery}
                      onChange={(e) => update('devilFruitMastery', Number(e.target.value))}
                      className="w-full accent-[#143652]"
                    />
                  </label>
                </div>
              </div>
            )}
          </section>
        )}

        {/* STEP 4 — HAKI Y HABILIDADES */}
        {step === 4 && (
          <section className="space-y-6">
            <p className="text-sm text-[#565B63]">
              Ningún tipo de Haki se regala al inicio. Configurá cada uno por separado según la
              historia que querés vivir.
            </p>

            <div className="grid md:grid-cols-3 gap-4">
              {/* Kenbunshoku */}
              <div className="p-4 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-3">
                <h2 className="font-serif font-semibold text-base">Kenbunshoku (Observación)</h2>
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-[#565B63]">Dominio</span>
                  <span className="text-[#143652] font-semibold">
                    {draft.kenbunshokuLevel === 0 ? 'No posee' : `${draft.kenbunshokuLevel}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={draft.kenbunshokuLevel}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setDraft((prev) => ({
                      ...prev,
                      kenbunshokuLevel: val,
                      futureSight: val >= 60 ? prev.futureSight : false,
                    }));
                  }}
                  className="w-full accent-[#143652]"
                />
                {draft.kenbunshokuLevel >= 60 && (
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.futureSight}
                      onChange={(e) => update('futureSight', e.target.checked)}
                      className="accent-[#143652]"
                    />
                    <span>Visión del futuro</span>
                  </label>
                )}
              </div>

              {/* Busoshoku */}
              <div className="p-4 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-3">
                <h2 className="font-serif font-semibold text-base">Busoshoku (Armadura)</h2>
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-[#565B63]">Dominio</span>
                  <span className="text-[#143652] font-semibold">
                    {draft.busoshokuLevel === 0 ? 'No posee' : `${draft.busoshokuLevel}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={draft.busoshokuLevel}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setDraft((prev) => ({
                      ...prev,
                      busoshokuLevel: val,
                      emission: val >= 40 ? prev.emission : false,
                      internalDestruction: val >= 65 ? prev.internalDestruction : false,
                    }));
                  }}
                  className="w-full accent-[#143652]"
                />
                {draft.busoshokuLevel >= 40 && (
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.emission}
                      onChange={(e) => update('emission', e.target.checked)}
                      className="accent-[#143652]"
                    />
                    <span>Emisión (Ryuo)</span>
                  </label>
                )}
                {draft.busoshokuLevel >= 65 && (
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.internalDestruction}
                      onChange={(e) => update('internalDestruction', e.target.checked)}
                      className="accent-[#143652]"
                    />
                    <span>Destrucción interna</span>
                  </label>
                )}
              </div>

              {/* Haoshoku */}
              <div className="p-4 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-3">
                <h2 className="font-serif font-semibold text-base">Haoshoku (Conquistador)</h2>
                <select
                  aria-label="Haki del Rey"
                  value={draft.haoshokuChoice}
                  onChange={(e) => {
                    const next = e.target.value as HaoshokuChoice;
                    setDraft((prev) => ({
                      ...prev,
                      haoshokuChoice: next,
                      haoshokuLevel:
                        next === 'no' ? 0 : next === 'latente' ? 5 : Math.max(20, prev.haoshokuLevel),
                      haoshokuCoating: next === 'despierto' ? prev.haoshokuCoating : false,
                    }));
                  }}
                  className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-xs"
                >
                  <option value="no">No lo posee</option>
                  <option value="latente">Latente (sin control consciente)</option>
                  <option value="despierto">Despierto</option>
                </select>
                {draft.haoshokuChoice === 'despierto' && (
                  <>
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-[#565B63]">Dominio</span>
                      <span className="text-[#9B2226] font-semibold">{draft.haoshokuLevel}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={draft.haoshokuLevel}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setDraft((prev) => ({
                          ...prev,
                          haoshokuLevel: val,
                          haoshokuCoating: val >= 65 ? prev.haoshokuCoating : false,
                        }));
                      }}
                      className="w-full accent-[#9B2226]"
                    />
                    {draft.haoshokuLevel >= 65 && (
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.haoshokuCoating}
                          onChange={(e) => update('haoshokuCoating', e.target.checked)}
                          className="accent-[#9B2226]"
                        />
                        <span>Recubrimiento del Rey</span>
                      </label>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-5 pt-4 border-t border-[#D5CBB7]">
              <label className="space-y-1.5">
                <span className="block text-sm font-medium">Estilo de combate principal</span>
                <select
                  value={draft.discipline}
                  onChange={(e) => update('discipline', e.target.value as FightingDiscipline)}
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                >
                  {DISCIPLINES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="block text-sm font-medium">
                  Estilo personalizado (opcional)
                </span>
                <input
                  type="text"
                  value={draft.customStyle}
                  onChange={(e) => update('customStyle', e.target.value)}
                  placeholder="Ej. Nitoryu, Karate Gyojin, alquimia naval..."
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                />
              </label>

              <div className="md:col-span-2 p-4 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-3">
                <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.rokushikiTrained}
                    onChange={(e) => update('rokushikiTrained', e.target.checked)}
                    className="accent-[#143652]"
                  />
                  <span>¿Tiene entrenamiento en Rokushiki?</span>
                </label>
                {draft.rokushikiTrained && (
                  <input
                    type="text"
                    value={draft.rokushikiNotes}
                    onChange={(e) => update('rokushikiNotes', e.target.value)}
                    placeholder="Indicá qué técnicas domina (Soru, Geppo, Tekkai, Shigan, Rankyaku, Kami-e)..."
                    className="w-full px-3.5 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-sm"
                  />
                )}
              </div>
            </div>
          </section>
        )}

        {/* STEP 5 — RELACIÓN CON PERSONAJES CANON */}
        {step === 5 && (
          <section className="space-y-6">
            <p className="text-sm text-[#565B63] max-w-[70ch]">
              Marcá únicamente a los personajes que tu protagonista ya conoce (en persona o solo de
              oídas). Si dejás un personaje sin marcar, el narrador no inventará ninguna relación
              previa.
            </p>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {CANON_CHARACTER_CATALOG.map((char) => {
                const selected = draft.canonRelationships.some((r) => r.canonId === char.id);
                const age = calculateAge(char.birthYear, char.birthMonth, draft.startYear, draft.startMonth);
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => toggleCanonCharacter(char.id, char.name)}
                    className={`text-left px-3 py-2.5 rounded-md border text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#143652] border-[#143652] text-[#FBF8F1]'
                        : 'bg-[#FBF8F1] border-[#D5CBB7] hover:border-[#143652] text-[#1A1C20]'
                    }`}
                  >
                    <p className="font-medium flex items-center justify-between gap-2">
                      <span>{char.name}</span>
                      {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </p>
                    <p className={`text-[11px] font-mono tabular-nums mt-0.5 ${selected ? 'text-[#E5DEC9]' : 'text-[#565B63]'}`}>
                      {age} años · {char.group}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <input
                type="text"
                value={customCanonName}
                onChange={(e) => setCustomCanonName(e.target.value)}
                placeholder="Añadir otro personaje canon (ej. Smoker, Crocodile, Katakuri)..."
                className="flex-1 min-w-[240px] px-3.5 py-2 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
              />
              <button
                type="button"
                onClick={handleAddCustomCanon}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#143652] text-[#143652] hover:bg-[#143652] hover:text-[#FBF8F1] text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir</span>
              </button>
            </div>

            {draft.canonRelationships.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-[#D5CBB7]">
                <h2 className="font-serif text-lg font-semibold">
                  Vínculos configurados ({draft.canonRelationships.length})
                </h2>
                {draft.canonRelationships.map((rel) => (
                  <div
                    key={rel.canonId}
                    className="p-4 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-serif font-semibold text-base text-[#1A1C20]">
                        {rel.canonName}
                      </h3>
                      <button
                        type="button"
                        aria-label={`Quitar ${rel.canonName}`}
                        onClick={() => toggleCanonCharacter(rel.canonId, rel.canonName)}
                        className="text-[#565B63] hover:text-[#9B2226] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3 text-sm">
                      <label className="space-y-1">
                        <span className="block text-xs font-medium text-[#565B63]">Relación</span>
                        <select
                          value={rel.relationKind}
                          onChange={(e) =>
                            updateCanonRelation(rel.canonId, {
                              relationKind: e.target.value as CanonRelationKind,
                            })
                          }
                          className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-xs"
                        >
                          {RELATION_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {CANON_RELATION_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="block text-xs font-medium text-[#565B63]">
                          ¿Cómo lo conoce?
                        </span>
                        <select
                          value={rel.knowsPersonally ? 'personal' : 'oidas'}
                          onChange={(e) =>
                            updateCanonRelation(rel.canonId, {
                              knowsPersonally: e.target.value === 'personal',
                            })
                          }
                          className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-xs"
                        >
                          <option value="personal">Lo conoce personalmente</option>
                          <option value="oidas">Solo sabe de su existencia (nunca se vieron)</option>
                        </select>
                      </label>
                      {rel.relationKind === 'personalizada' && (
                        <label className="space-y-1 sm:col-span-2">
                          <span className="block text-xs font-medium text-[#565B63]">
                            Describí la relación personalizada *
                          </span>
                          <input
                            type="text"
                            value={rel.customRelation}
                            onChange={(e) =>
                              updateCanonRelation(rel.canonId, { customRelation: e.target.value })
                            }
                            placeholder="Ej. Aprendiz secreto, salvado de un naufragio..."
                            className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-xs"
                          />
                          {errors[`canon-${rel.canonId}`] && (
                            <p className="text-xs text-[#9B2226]">{errors[`canon-${rel.canonId}`]}</p>
                          )}
                        </label>
                      )}
                      <label className="space-y-1 sm:col-span-2">
                        <span className="block text-xs font-medium text-[#565B63]">
                          Detalle o historia compartida (opcional)
                        </span>
                        <input
                          type="text"
                          value={rel.details}
                          onChange={(e) =>
                            updateCanonRelation(rel.canonId, { details: e.target.value })
                          }
                          placeholder="Ej. Se conocieron en Villa Foosha o tienen una deuda pendiente..."
                          className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-xs"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* STEP 6 — CRONOLOGÍA */}
        {step === 6 && (
          <section className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ONE_PIECE_TIMELINE_PRESETS.map((era) => {
                const selected = draft.eraId === era.id;
                return (
                  <button
                    key={era.id}
                    type="button"
                    onClick={() => handleSelectEra(era.id)}
                    className={`text-left p-4 rounded-md border transition-colors cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-[#143652] border-[#143652] text-[#FBF8F1]'
                        : 'bg-[#FBF8F1] border-[#D5CBB7] hover:border-[#143652] text-[#1A1C20]'
                    }`}
                  >
                    <p className={`text-[11px] font-mono tabular-nums ${selected ? 'text-[#E5DEC9]' : 'text-[#A67628]'}`}>
                      {era.phase === 'custom' ? 'Fecha libre' : `Año ${era.year} · Mes ${era.month}`}
                    </p>
                    <p className="font-serif font-semibold text-base">{era.shortLabel}</p>
                    <p className={`text-xs ${selected ? 'text-[#E5DEC9]' : 'text-[#565B63]'}`}>
                      {era.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-[#D5CBB7]">
              <label className="space-y-1.5">
                <span className="block text-sm font-medium">Año de inicio</span>
                <input
                  type="number"
                  min={1400}
                  max={1700}
                  value={draft.startYear}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    update('startYear', y);
                    update('eraLabel', `${currentEra.shortLabel} (Año ${y})`);
                  }}
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm font-mono tabular-nums"
                />
                {errors.startYear && <p className="text-xs text-[#9B2226]">{errors.startYear}</p>}
              </label>

              <label className="space-y-1.5">
                <span className="block text-sm font-medium">Mes de inicio</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={draft.startMonth}
                  onChange={(e) => update('startMonth', Math.max(1, Math.min(12, Number(e.target.value))))}
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm font-mono tabular-nums"
                />
              </label>

              <label className="space-y-1.5">
                <span className="block text-sm font-medium">Mar / región de inicio</span>
                <select
                  value={draft.seaRegion}
                  onChange={(e) => update('seaRegion', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                >
                  {SEA_REGIONS.map((sea) => (
                    <option key={sea} value={sea}>
                      {sea}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="p-4 bg-[#EDE5D5]/60 border border-[#D5CBB7] rounded-md space-y-2">
              <p className="text-xs font-mono text-[#565B63]">
                Sincronización de edades canon en Año {draft.startYear}, Mes {draft.startMonth}
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
                {agePreviewChars.map((c) => (
                  <span key={c.id} className="font-mono tabular-nums text-[#1A1C20]">
                    {c.name}:{' '}
                    <strong className="text-[#143652]">
                      {calculateAge(c.birthYear, c.birthMonth, draft.startYear, draft.startMonth)} años
                    </strong>
                  </span>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* STEP 7 — NIVEL INICIAL */}
        {step === 7 && (
          <section className="space-y-6">
            <div className="grid sm:grid-cols-2 gap-3">
              {POWER_TIER_OPTIONS.map((opt) => {
                const selected = draft.powerTier === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelectPowerTier(opt.value)}
                    className={`text-left p-4 rounded-md border transition-colors cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-[#143652] border-[#143652] text-[#FBF8F1]'
                        : 'bg-[#FBF8F1] border-[#D5CBB7] hover:border-[#143652] text-[#1A1C20]'
                    }`}
                  >
                    <p className="font-serif font-semibold text-base">{opt.label}</p>
                    <p className={`text-xs ${selected ? 'text-[#E5DEC9]' : 'text-[#565B63]'}`}>
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-[#D5CBB7]">
              <label className="space-y-1.5">
                <span className="block text-xs font-medium text-[#565B63]">
                  Recompensa inicial (₿)
                </span>
                <input
                  type="number"
                  min={0}
                  step={1000000}
                  value={draft.startingBounty}
                  onChange={(e) => update('startingBounty', Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm font-mono tabular-nums"
                />
              </label>
              <label className="space-y-1.5">
                <span className="block text-xs font-medium text-[#565B63]">
                  Berries iniciales (₿)
                </span>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={draft.startingBerries}
                  onChange={(e) => update('startingBerries', Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm font-mono tabular-nums"
                />
              </label>
              <label className="space-y-1.5">
                <span className="block text-xs font-medium text-[#565B63]">
                  Nota de nivel (si es personalizado)
                </span>
                <input
                  type="text"
                  value={draft.powerTierNote}
                  onChange={(e) => update('powerTierNote', e.target.value)}
                  placeholder="Ej. Oficial veterano retirado..."
                  className="w-full px-3.5 py-2 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                />
              </label>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold">Atributos orientativos</h2>
                <span className="text-xs font-mono tabular-nums text-[#565B63]">
                  Suma: {attributeTotal} (nunca garantizan victorias automáticas)
                </span>
              </div>
              <div className="space-y-2.5">
                {(Object.keys(ATTRIBUTE_LABELS) as Array<keyof Attributes>).map((key) => (
                  <div key={key} className="grid grid-cols-12 items-center gap-3">
                    <label htmlFor={`attr-${key}`} className="col-span-4 text-sm">
                      {ATTRIBUTE_LABELS[key]}
                    </label>
                    <input
                      id={`attr-${key}`}
                      type="range"
                      min={5}
                      max={20}
                      value={draft.attributes[key]}
                      onChange={(e) =>
                        update('attributes', { ...draft.attributes, [key]: Number(e.target.value) })
                      }
                      className="col-span-6 accent-[#143652]"
                    />
                    <span className="col-span-2 text-right font-mono text-sm tabular-nums text-[#143652] font-medium">
                      {draft.attributes[key]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* STEP 8 — CONFIGURACIÓN Y PREGUNTAS INTELIGENTES */}
        {step === 8 && (
          <section className="space-y-8">
            <div className="grid sm:grid-cols-2 gap-5">
              <label className="space-y-1.5">
                <span className="block text-sm font-medium">
                  ¿Seguir el canon o historia alternativa?
                </span>
                <select
                  value={draft.canonMode}
                  onChange={(e) => update('canonMode', e.target.value as CanonMode)}
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                >
                  <option value="canon_estricto">Canon estricto (cambia solo si intervenís)</option>
                  <option value="universo_alternativo">Universo alternativo libre</option>
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="block text-sm font-medium">
                  ¿Querés conocer a los Sombrero de Paja?
                </span>
                <select
                  value={draft.adventurePrefs.meetStrawHats}
                  onChange={(e) =>
                    update('adventurePrefs', {
                      ...draft.adventurePrefs,
                      meetStrawHats: e.target.value as 'si' | 'quizas' | 'no',
                    })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                >
                  <option value="si">Sí, que se crucen en mi camino</option>
                  <option value="quizas">Tal vez, según mis decisiones</option>
                  <option value="no">No, prefiero una historia separada</option>
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="block text-sm font-medium">
                  Protagonismo de personajes canon
                </span>
                <select
                  value={draft.adventurePrefs.canonProminence}
                  onChange={(e) =>
                    update('adventurePrefs', {
                      ...draft.adventurePrefs,
                      canonProminence: e.target.value as 'alta' | 'media' | 'baja',
                    })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
                >
                  <option value="alta">Alta (figuras clave frecuentes)</option>
                  <option value="media">Media (equilibrio con personajes originales)</option>
                  <option value="baja">Baja (protagonismo de personajes originales)</option>
                </select>
              </label>

              <div className="space-y-2.5 pt-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.adventurePrefs.formOwnCrew}
                    onChange={(e) =>
                      update('adventurePrefs', {
                        ...draft.adventurePrefs,
                        formOwnCrew: e.target.checked,
                      })
                    }
                    className="accent-[#143652]"
                  />
                  <span>Quiero formar mi propia tripulación</span>
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.adventurePrefs.dangerousWorld}
                    onChange={(e) =>
                      update('adventurePrefs', {
                        ...draft.adventurePrefs,
                        dangerousWorld: e.target.checked,
                      })
                    }
                    className="accent-[#143652]"
                  />
                  <span>Mundo especialmente peligroso</span>
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.adventurePrefs.permanentConsequences}
                    onChange={(e) =>
                      update('adventurePrefs', {
                        ...draft.adventurePrefs,
                        permanentConsequences: e.target.checked,
                      })
                    }
                    className="accent-[#143652]"
                  />
                  <span>Consecuencias permanentes (heridas y muertes reales)</span>
                </label>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[#D5CBB7]">
              {(
                [
                  { key: 'exploracion', label: 'Exploración' },
                  { key: 'combates', label: 'Combates' },
                  { key: 'politica', label: 'Política e intriga' },
                  { key: 'relaciones', label: 'Relaciones' },
                ] as const
              ).map((w) => (
                <label key={w.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{w.label}</span>
                    <span className="font-mono tabular-nums text-[#143652]">
                      {draft.adventurePrefs.focusWeights[w.key]}/5
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={draft.adventurePrefs.focusWeights[w.key]}
                    onChange={(e) =>
                      update('adventurePrefs', {
                        ...draft.adventurePrefs,
                        focusWeights: {
                          ...draft.adventurePrefs.focusWeights,
                          [w.key]: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#143652]"
                  />
                </label>
              ))}
            </div>

            {/* Dynamic Smart Follow-up Questions */}
            <div className="p-5 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-serif text-xl font-semibold text-[#1A1C20]">
                    Preguntas inteligentes según tus respuestas
                  </h2>
                  <p className="text-xs text-[#565B63] max-w-[62ch]">
                    Se adaptan automáticamente a tu familia, afiliación, Fruta del Diablo, Haki y
                    lazos canon. Todas son opcionales pero enriquecen enormemente la continuidad.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isLoadingAiQuestions}
                  onClick={handleGenerateAiQuestions}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#143652] text-[#143652] hover:bg-[#143652] hover:text-[#FBF8F1] text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {isLoadingAiQuestions ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isLoadingAiQuestions
                      ? 'Pensando preguntas...'
                      : 'Generar 3 preguntas extra con IA'}
                  </span>
                </button>
              </div>

              {aiQuestionError && (
                <p className="text-xs text-[#9B2226]">{aiQuestionError}</p>
              )}

              <div className="space-y-4">
                {allFollowUpQuestions.map((q) => (
                  <label key={q.id} className="block space-y-1.5">
                    <span className="text-[11px] font-mono text-[#A67628]">
                      {q.contextTag}
                    </span>
                    <span className="block text-sm font-medium text-[#1A1C20]">{q.question}</span>
                    <textarea
                      rows={2}
                      value={getAnswer(q.id)}
                      onChange={(e) =>
                        setAnswer(
                          q,
                          e.target.value,
                          aiFollowUps.some((a) => a.id === q.id) ? 'ia' : 'auto',
                        )
                      }
                      placeholder="Escribí tu respuesta personalizada..."
                      className="w-full px-3.5 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-sm"
                    />
                  </label>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* STEP 9 — FICHA COMPLETA Y CONFIRMACIÓN */}
        {step === 9 && (
          <section className="space-y-6">
            <div className="nautical-frame bg-[#FBF8F1] border border-[#143652] rounded-md p-6 space-y-6">
              <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-[#D5CBB7]">
                <div>
                  <p className="text-xs font-mono text-[#A67628]">
                    {draft.eraLabel} · {draft.seaRegion} · {draft.origin}
                  </p>
                  <h2 className="font-serif text-3xl font-semibold text-[#1A1C20]">
                    {draft.name || 'Sin nombre'}
                    {draft.alias ? (
                      <span className="text-xl font-normal text-[#A67628] ml-2">
                        «{draft.alias}»
                      </span>
                    ) : null}
                  </h2>
                  <p className="text-sm text-[#565B63] mt-0.5">
                    {draft.age} años · {draft.race} · {effectiveAffiliation} ·{' '}
                    {draft.companionSetup === 'solo'
                      ? 'Viaja solo'
                      : draft.companionSetup === 'tripulacion'
                        ? `Con tripulación${draft.crewName ? ` (${draft.crewName})` : ''}`
                        : 'Con compañeros'}
                  </p>
                </div>
                <div className="text-right font-mono text-xs tabular-nums space-y-1">
                  <p className="text-[#143652] font-semibold">
                    {formatBerries(draft.startingBerries)}
                  </p>
                  <p className={draft.startingBounty > 0 ? 'text-[#9B2226] font-semibold' : 'text-[#565B63]'}>
                    {draft.startingBounty > 0
                      ? `Recompensa ${formatBounty(draft.startingBounty)}`
                      : 'Sin recompensa inicial'}
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6 text-sm">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif font-semibold">Identidad y moral</h3>
                    <button
                      type="button"
                      onClick={() => goToStep(1)}
                      className="inline-flex items-center gap-1 text-xs text-[#143652] hover:underline cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Editar
                    </button>
                  </div>
                  <p className="text-[#565B63]">
                    <strong className="text-[#1A1C20]">Sueño:</strong> {draft.wantsConscious}
                  </p>
                  <p className="text-[#565B63]">
                    <strong className="text-[#1A1C20]">Personalidad:</strong> {draft.personality}
                  </p>
                  {draft.parents && (
                    <p className="text-[#565B63]">
                      <strong className="text-[#1A1C20]">Padres:</strong> {draft.parents}
                    </p>
                  )}
                  {draft.moralRedLines && (
                    <p className="text-[#565B63]">
                      <strong className="text-[#1A1C20]">Jamás haría:</strong> {draft.moralRedLines}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif font-semibold">Fruta del Diablo y Haki</h3>
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="inline-flex items-center gap-1 text-xs text-[#143652] hover:underline cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Editar
                    </button>
                  </div>
                  <p className="text-[#565B63]">
                    <strong className="text-[#1A1C20]">Fruta:</strong>{' '}
                    {draft.hasDevilFruit
                      ? `${draft.devilFruitName} (${draft.devilFruitType}, ${draft.devilFruitMastery}%)`
                      : draft.devilFruitChoice === 'descubrir'
                        ? 'Sin fruta (desea descubrir una en la aventura)'
                        : 'No posee Fruta del Diablo'}
                  </p>
                  <p className="text-[#565B63]">
                    <strong className="text-[#1A1C20]">Haki:</strong> Obs {draft.kenbunshokuLevel}%
                    {draft.futureSight ? ' (Futuro)' : ''} · Arm {draft.busoshokuLevel}%
                    {draft.emission ? ' (Emisión)' : ''}
                    {draft.internalDestruction ? ' (Destr. int.)' : ''} · Rey:{' '}
                    {draft.haoshokuChoice === 'no'
                      ? 'No'
                      : `${draft.haoshokuChoice} (${draft.haoshokuLevel}%)`}
                  </p>
                  <p className="text-[#565B63]">
                    <strong className="text-[#1A1C20]">Estilo:</strong>{' '}
                    {draft.customStyle || draft.discipline}
                    {draft.rokushikiTrained ? ' + Rokushiki' : ''}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif font-semibold">Relaciones canon</h3>
                    <button
                      type="button"
                      onClick={() => goToStep(5)}
                      className="inline-flex items-center gap-1 text-xs text-[#143652] hover:underline cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Editar
                    </button>
                  </div>
                  {draft.canonRelationships.length === 0 ? (
                    <p className="text-[#565B63]">
                      Sin relaciones previas configuradas (no se inventará ningún vínculo).
                    </p>
                  ) : (
                    <ul className="space-y-1 text-[#565B63]">
                      {draft.canonRelationships.map((r) => (
                        <li key={r.canonId}>
                          <strong className="text-[#1A1C20]">{r.canonName}:</strong>{' '}
                          {r.relationKind === 'personalizada'
                            ? r.customRelation
                            : CANON_RELATION_LABELS[r.relationKind]}{' '}
                          ({r.knowsPersonally ? 'en persona' : 'solo de oídas'})
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif font-semibold">Configuración de aventura</h3>
                    <button
                      type="button"
                      onClick={() => goToStep(8)}
                      className="inline-flex items-center gap-1 text-xs text-[#143652] hover:underline cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Editar
                    </button>
                  </div>
                  <p className="text-[#565B63]">
                    <strong className="text-[#1A1C20]">Modo:</strong>{' '}
                    {draft.canonMode === 'canon_estricto'
                      ? 'Canon estricto'
                      : 'Universo alternativo'}
                  </p>
                  <p className="text-[#565B63]">
                    <strong className="text-[#1A1C20]">Sombrero de Paja:</strong>{' '}
                    {draft.adventurePrefs.meetStrawHats} ·{' '}
                    <strong className="text-[#1A1C20]">Tripulación propia:</strong>{' '}
                    {draft.adventurePrefs.formOwnCrew ? 'Sí' : 'No'}
                  </p>
                  <p className="text-[#565B63]">
                    <strong className="text-[#1A1C20]">Peligro:</strong>{' '}
                    {draft.adventurePrefs.dangerousWorld ? 'Alto' : 'Moderado'} ·{' '}
                    <strong className="text-[#1A1C20]">Consecuencias permanentes:</strong>{' '}
                    {draft.adventurePrefs.permanentConsequences ? 'Sí' : 'No'}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#D5CBB7] flex flex-wrap items-center justify-between gap-2 text-xs text-[#565B63]">
                <span>
                  Regla suprema activa: ningún poder, pasado o vínculo canon será impuesto sin tu
                  confirmación.
                </span>
              </div>
            </div>
          </section>
        )}

        {/* Footer navigation */}
        <div className="pt-6 border-t border-[#D5CBB7] flex items-center justify-between gap-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => goToStep(step - 1)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>
          ) : (
            <span />
          )}

          {step < 9 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-sm font-medium cursor-pointer"
            >
              <span>Siguiente</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinalConfirm}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-sm font-medium cursor-pointer"
            >
              <span>Confirmar y zarpar</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
