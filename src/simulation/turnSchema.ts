import type { TurnUpdatePayload } from './types';

export const VALID_SCENE_TYPES = [
  'Cotidiana',
  'Entrenamiento',
  'Social',
  'Exploración',
  'Combate',
  'Clímax',
  'Elipsis',
] as const;

export const VALID_SCENE_FORMATS = [
  'prosa_cinematografica',
  'escena_dialogo',
  'combate_tactico',
  'investigacion',
  'entrenamiento',
  'mundo_autonomo',
] as const;

const VALID_RISKS = ['Bajo', 'Moderado', 'Alto'] as const;
const VALID_ATTRIBUTES = [
  'fuerza',
  'velocidad',
  'resistencia',
  'intelecto',
  'percepcion',
  'voluntad',
  'carisma',
] as const;
const VALID_LINE_TYPES = ['action', 'dialogue'] as const;
const VALID_FRUIT_TYPES = [
  'Ninguna',
  'Paramecia',
  'Zoan',
  'Zoan Antigua',
  'Zoan Mitológica',
  'Logia',
] as const;
const VALID_FRUIT_TYPES_OR_UNKNOWN = [...VALID_FRUIT_TYPES, 'Desconocida'] as const;
const VALID_WANTED_STATUS = [
  'Sin recompensa',
  'Vivo o Muerto',
  'Solo Vivo',
  'Desconocido',
] as const;
const VALID_CHAR_STATUS = [
  'Vivo',
  'Desaparecido',
  'Herido grave',
  'Capturado',
  'Fallecido',
] as const;
const VALID_INJURY_SEVERITY = ['Leve', 'Moderada', 'Grave', 'Permanente'] as const;
const VALID_ARC_ORIGINS = ['canon', 'alternativo', 'personal'] as const;
const VALID_ARC_STATUS = ['activo', 'latente', 'concluido'] as const;
const VALID_ARC_PHASES = [
  'Planteamiento',
  'Escalada',
  'Revelación',
  'Crisis',
  'Desenlace',
] as const;
const VALID_ARC_TYPES = [
  'Investigación',
  'Exploración',
  'Política',
  'Supervivencia',
  'Navegación',
  'Conspiración',
  'Entrenamiento',
  'Conflicto personal',
  'Guerra / Clímax',
] as const;
const VALID_CANON_STATUS = [
  'En curso',
  'Fiel al canon',
  'Desviado',
  'Roto / Alternativo',
  'Original',
] as const;
const VALID_PULSE_VISIBILITY = ['publico', 'rumor', 'oculto'] as const;
const VALID_HIDDEN_EVENT_STATUS = ['latente', 'en_curso', 'cruzado', 'resuelto'] as const;
const VALID_DELAYED_STATUS = ['latente', 'activada', 'resuelta'] as const;
const VALID_ORG_KINDS = [
  'Marina',
  'Gobierno Mundial',
  'Piratas / Yonko',
  'Shichibukai',
  'Revolucionarios',
  'Cipher Pol',
  'Crimen',
  'Reino',
  'Original',
] as const;
const VALID_BIBLE_CATEGORIES = [
  'ambientacion',
  'reglas',
  'conocido',
  'secreto',
  'nota_jugador',
] as const;
const VALID_RELIABILITY = [
  'confirmado',
  'incompleto',
  'antiguo',
  'manipulado',
  'falso',
  'rumor',
] as const;
const VALID_MISSION_CATEGORIES = ['mision', 'contrato', 'deuda', 'objetivo'] as const;
const VALID_MISSION_STATUS = ['activa', 'en_riesgo', 'completada', 'fallida'] as const;
const VALID_MEMORY_KINDS = [
  'promesa',
  'traicion',
  'derrota',
  'victoria',
  'humillacion',
  'sacrificio',
  'deuda',
  'conversacion',
] as const;
const VALID_CHAR_ROLES = [
  'Protagonista',
  'Tripulación',
  'Familia',
  'Aliado',
  'Rival',
  'Mentor',
  'Neutral',
  'Marina / Gobierno',
  'Antagonista',
] as const;

const ATTRIBUTE_NUMBER_MAP = {
  fuerza: { type: 'number' },
  velocidad: { type: 'number' },
  resistencia: { type: 'number' },
  intelecto: { type: 'number' },
  percepcion: { type: 'number' },
  voluntad: { type: 'number' },
  carisma: { type: 'number' },
};

/**
 * Compact full-feature JSON Schema for Gemini Interactions API structured output:
 * Keeps a compact DFA state budget (enum constraints are enforced strictly in
 * validateTurnUpdatePayload and guided via SYSTEM_INSTRUCTION) while mapping
 * 1-to-1 to One Piece domain systems (Devil Fruits, Haki, Bounties, Berries,
 * Crews, Combat).
 */
export const TURN_UPDATE_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    isAuthorityOrder: { type: 'boolean' },
    sceneTitle: { type: 'string' },
    sceneType: { type: 'string' },
    sceneFormat: { type: 'string' },
    location: { type: 'string' },
    narrative: { type: 'array', items: { type: 'string' } },
    lines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: [...VALID_LINE_TYPES] },
          speaker: { type: 'string' },
          tone: { type: 'string' },
          text: { type: 'string' },
        },
        required: ['type', 'text'],
      },
    },
    directorNote: {
      type: 'object',
      properties: {
        focus: { type: 'string' },
        tension: { type: 'string' },
        stakes: { type: 'string' },
      },
      required: ['focus', 'tension', 'stakes'],
    },
    consequencesShown: { type: 'array', items: { type: 'string' } },
    eventTitle: { type: 'string' },
    eventSummary: { type: 'string' },
    offscreenNote: { type: 'string' },
    presentCharacterIds: { type: 'array', items: { type: 'string' } },
    choices: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          intent: { type: 'string' },
          risk: { type: 'string' },
          attribute: { type: 'string' },
          advanceMonths: { type: 'integer' },
          requiresRoll: { type: 'boolean' },
        },
        required: ['id', 'label', 'intent', 'risk', 'advanceMonths', 'requiresRoll'],
      },
    },
    protagonistDelta: {
      type: 'object',
      properties: {
        hpDelta: { type: 'number' },
        maxHpDelta: { type: 'number' },
        staminaDelta: { type: 'number' },
        maxStaminaDelta: { type: 'number' },
        fatigueDelta: { type: 'number' },
        berriesDelta: { type: 'number' },
        bountyDelta: { type: 'number' },
        setHp: { type: 'number' },
        setMaxHp: { type: 'number' },
        setStamina: { type: 'number' },
        setMaxStamina: { type: 'number' },
        setBerries: { type: 'number' },
        setBounty: { type: 'number' },
        wantedStatus: { type: 'string' },
        alias: { type: 'string' },
        crewName: { type: 'string' },
        shipName: { type: 'string' },
        seaRegion: { type: 'string' },
        reputation: { type: 'string' },
        location: { type: 'string' },
        status: { type: 'string' },
        inventoryAdd: { type: 'array', items: { type: 'string' } },
        inventoryRemove: { type: 'array', items: { type: 'string' } },
        techniqueAdd: { type: 'array', items: { type: 'string' } },
        healInjuryNames: { type: 'array', items: { type: 'string' } },
        attributeChanges: { type: 'object', properties: ATTRIBUTE_NUMBER_MAP },
        newInjuries: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              severity: { type: 'string' },
              effect: { type: 'string' },
              monthsRemaining: { type: 'integer' },
            },
            required: ['name', 'severity', 'effect'],
          },
        },
        devilFruitChanges: {
          type: 'object',
          properties: {
            hasFruit: { type: 'boolean' },
            name: { type: 'string' },
            type: { type: 'string' },
            masteryDelta: { type: 'number' },
            setMastery: { type: 'number' },
            awakened: { type: 'boolean' },
            description: { type: 'string' },
            weaknesses: { type: 'string' },
          },
        },
        hakiChanges: {
          type: 'object',
          properties: {
            kenbunshokuDelta: { type: 'number' },
            busoshokuDelta: { type: 'number' },
            haoshokuLevelDelta: { type: 'number' },
            haoshoku: { type: 'boolean' },
            futureSight: { type: 'boolean' },
            emission: { type: 'boolean' },
            internalDestruction: { type: 'boolean' },
            haoshokuCoating: { type: 'boolean' },
          },
        },
      },
    },
    relationshipUpdates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          characterId: { type: 'string' },
          characterName: { type: 'string' },
          delta: { type: 'number' },
          note: { type: 'string' },
        },
        required: ['delta', 'note'],
      },
    },
    characterArcUpdates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          characterId: { type: 'string' },
          characterName: { type: 'string' },
          arcNote: { type: 'string' },
          status: { type: 'string' },
          location: { type: 'string' },
          isCrewMember: { type: 'boolean' },
          crewRole: { type: 'string' },
          bounty: { type: 'number' },
        },
      },
    },
    newCharacters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          role: { type: 'string' },
          approxAge: { type: 'number' },
          origin: { type: 'string' },
          bounty: { type: 'number' },
          devilFruitName: { type: 'string' },
          devilFruitType: { type: 'string' },
          hakiSummary: { type: 'string' },
          hiddenAgenda: { type: 'string' },
          initialRelationScore: { type: 'number' },
          initialRelationLabel: { type: 'string' },
        },
        required: [
          'name',
          'role',
          'approxAge',
          'origin',
          'initialRelationScore',
          'initialRelationLabel',
        ],
      },
    },
    newBibleEntries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          title: { type: 'string' },
          content: { type: 'string' },
          reliability: { type: 'string' },
        },
        required: ['category', 'title', 'content'],
      },
    },
    revealSecretTitles: { type: 'array', items: { type: 'string' } },
    newMissions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          title: { type: 'string' },
          summary: { type: 'string' },
          issuerOrCreditor: { type: 'string' },
          rewardOrCost: { type: 'string' },
        },
        required: ['category', 'title', 'summary', 'issuerOrCreditor', 'rewardOrCost'],
      },
    },
    missionUpdates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          missionId: { type: 'string' },
          title: { type: 'string' },
          status: { type: 'string' },
          progressNote: { type: 'string' },
        },
      },
    },
    combat: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        power: { type: 'integer' },
        count: { type: 'integer' },
        haki: { type: 'boolean' },
        fruit: { type: 'string' },
        terrain: { type: 'string' },
        war: { type: 'boolean' },
      },
      required: ['name', 'power', 'count', 'haki', 'fruit', 'terrain', 'war'],
    },
    worldPulses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          region: { type: 'string' },
          headline: { type: 'string' },
          detail: { type: 'string' },
          visibility: { type: 'string' },
        },
        required: ['region', 'headline', 'detail', 'visibility'],
      },
    },
    newHiddenEvents: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          region: { type: 'string' },
          summary: { type: 'string' },
          status: { type: 'string' },
        },
        required: ['title', 'region', 'summary'],
      },
    },
    newDelayedConsequences: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          seedEvent: { type: 'string' },
          expectedTrigger: { type: 'string' },
          monthsUntilDue: { type: 'integer' },
        },
        required: ['title', 'seedEvent', 'expectedTrigger'],
      },
    },
    newOrganizations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          kind: { type: 'string' },
          ideology: { type: 'string' },
          longTermGoal: { type: 'string' },
          reputationScore: { type: 'number' },
        },
        required: ['name', 'kind', 'ideology', 'longTermGoal'],
      },
    },
    organizationUpdates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          organizationId: { type: 'string' },
          name: { type: 'string' },
          reputationDelta: { type: 'number' },
          note: { type: 'string' },
        },
      },
    },
    newArcs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          origin: { type: 'string' },
          arcType: { type: 'string' },
          centralConflict: { type: 'string' },
          stakes: { type: 'string' },
          opposingForce: { type: 'string' },
        },
        required: ['title', 'origin', 'arcType', 'centralConflict', 'stakes', 'opposingForce'],
      },
    },
    arcUpdates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          arcId: { type: 'string' },
          title: { type: 'string' },
          status: { type: 'string' },
          phase: { type: 'string' },
          divergenceNote: { type: 'string' },
        },
      },
    },
    npcStatBuffs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          characterId: { type: 'string' },
          characterName: { type: 'string' },
          note: { type: 'string' },
          bounty: { type: 'number' },
          devilFruitName: { type: 'string' },
          hakiSummary: { type: 'string' },
        },
        required: ['note'],
      },
    },
    removeCharacterNames: { type: 'array', items: { type: 'string' } },
    setRuleOverrides: {
      type: 'object',
      properties: {
        canonMode: { type: 'string' },
        tone: { type: 'string' },
        lethality: { type: 'string' },
        powerProgression: { type: 'string' },
        sliceOfLifeFrequency: { type: 'string' },
        hiddenAgendaVisibility: { type: 'string' },
        diceMode: { type: 'string' },
        responseSpeed: { type: 'string' },
      },
    },
  },
  required: [
    'sceneTitle',
    'sceneType',
    'location',
    'narrative',
    'directorNote',
    'consequencesShown',
    'eventTitle',
    'eventSummary',
    'presentCharacterIds',
    'choices',
  ],
} as const;

export const EXPECTED_TURN_SCHEMA_SUMMARY = {
  required: [...TURN_UPDATE_RESPONSE_SCHEMA.required],
  sceneTypeEnum: [...VALID_SCENE_TYPES],
  sceneFormatEnum: [...VALID_SCENE_FORMATS],
  choiceRequired: ['id', 'label', 'intent', 'risk', 'advanceMonths', 'requiresRoll'],
  directorNoteRequired: ['focus', 'tension', 'stakes'],
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isEnumValue(v: unknown, allowed: readonly string[]): boolean {
  return typeof v === 'string' && allowed.includes(v);
}

function validateStringArray(v: unknown, path: string, errors: string[], required = false): void {
  if (v === undefined) {
    if (required) errors.push(`${path}: campo obligatorio faltante (se esperaba string[]).`);
    return;
  }
  if (!Array.isArray(v)) {
    errors.push(`${path}: tipo inválido (se esperaba string[], recibido ${typeof v}).`);
    return;
  }
  v.forEach((item, idx) => {
    if (typeof item !== 'string') {
      errors.push(`${path}[${idx}]: tipo inválido (se esperaba string, recibido ${typeof item}).`);
    }
  });
}

function validateOptionalString(obj: Record<string, unknown>, key: string, path: string, errors: string[]): void {
  if (obj[key] !== undefined && typeof obj[key] !== 'string') {
    errors.push(`${path}.${key}: tipo inválido (se esperaba string, recibido ${typeof obj[key]}).`);
  }
}

function validateOptionalNumber(obj: Record<string, unknown>, key: string, path: string, errors: string[]): void {
  if (obj[key] !== undefined && !isFiniteNumber(obj[key])) {
    errors.push(`${path}.${key}: tipo inválido (se esperaba number finito, recibido ${typeof obj[key]}).`);
  }
}

function validateOptionalBoolean(obj: Record<string, unknown>, key: string, path: string, errors: string[]): void {
  if (obj[key] !== undefined && typeof obj[key] !== 'boolean') {
    errors.push(`${path}.${key}: tipo inválido (se esperaba boolean, recibido ${typeof obj[key]}).`);
  }
}

function validateOptionalEnum(
  obj: Record<string, unknown>,
  key: string,
  allowed: readonly string[],
  path: string,
  errors: string[],
): void {
  if (obj[key] !== undefined && !isEnumValue(obj[key], allowed)) {
    errors.push(`${path}.${key}: valor inválido "${String(obj[key])}" (permitidos: ${allowed.join('|')}).`);
  }
}

const CHARACTER_STATUS_ALIASES: Record<string, (typeof VALID_CHAR_STATUS)[number]> = {
  vivo: 'Vivo',
  viva: 'Vivo',
  activo: 'Vivo',
  activa: 'Vivo',
  alive: 'Vivo',
  'con vida': 'Vivo',
  restaurado: 'Vivo',
  restaurada: 'Vivo',
  resucitado: 'Vivo',
  resucitada: 'Vivo',
  sano: 'Vivo',
  sana: 'Vivo',
  desaparecido: 'Desaparecido',
  desaparecida: 'Desaparecido',
  perdido: 'Desaparecido',
  perdida: 'Desaparecido',
  missing: 'Desaparecido',
  'herido grave': 'Herido grave',
  'herida grave': 'Herido grave',
  herido: 'Herido grave',
  herida: 'Herido grave',
  malherido: 'Herido grave',
  malherida: 'Herido grave',
  'gravemente herido': 'Herido grave',
  capturado: 'Capturado',
  capturada: 'Capturado',
  detenido: 'Capturado',
  detenida: 'Capturado',
  preso: 'Capturado',
  presa: 'Capturado',
  fallecido: 'Fallecido',
  fallecida: 'Fallecido',
  muerto: 'Fallecido',
  muerta: 'Fallecido',
  caido: 'Fallecido',
  'caído': 'Fallecido',
  caida: 'Fallecido',
  'caída': 'Fallecido',
  dead: 'Fallecido',
};

function normalizeCharacterStatus(obj: Record<string, unknown>, key = 'status'): void {
  const val = obj[key];
  if (typeof val !== 'string') return;
  const mapped = CHARACTER_STATUS_ALIASES[val.trim().toLowerCase()];
  if (mapped) obj[key] = mapped;
}

function validateNumberMap(v: unknown, allowedKeys: readonly string[], path: string, errors: string[]): void {
  if (v === undefined) return;
  if (!isPlainObject(v)) {
    errors.push(`${path}: tipo inválido (se esperaba object de números).`);
    return;
  }
  for (const [k, val] of Object.entries(v)) {
    if (!allowedKeys.includes(k)) {
      errors.push(`${path}.${k}: clave no reconocida.`);
    } else if (!isFiniteNumber(val)) {
      errors.push(`${path}.${k}: tipo inválido (se esperaba number finito, recibido ${typeof val}).`);
    }
  }
}

export type TurnValidationResult =
  | { ok: true; value: TurnUpdatePayload }
  | { ok: false; errors: string[] };

export function validateTurnUpdatePayload(raw: unknown): TurnValidationResult {
  const errors: string[] = [];

  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: [
        `root: se esperaba un objeto JSON, recibido ${raw === null ? 'null' : Array.isArray(raw) ? 'array' : typeof raw}.`,
      ],
    };
  }

  if (!isNonEmptyString(raw.sceneTitle)) {
    errors.push('sceneTitle: campo obligatorio vacío o de tipo inválido (se esperaba string no vacío).');
  }
  if (!isEnumValue(raw.sceneType, VALID_SCENE_TYPES)) {
    errors.push(`sceneType: valor inválido "${String(raw.sceneType)}".`);
  }
  if (!isNonEmptyString(raw.location)) {
    errors.push('location: campo obligatorio vacío o de tipo inválido.');
  }
  if (!isNonEmptyString(raw.eventTitle)) {
    errors.push('eventTitle: campo obligatorio vacío o de tipo inválido.');
  }
  if (typeof raw.eventSummary !== 'string') {
    errors.push('eventSummary: campo obligatorio de tipo inválido (se esperaba string).');
  }

  validateOptionalBoolean(raw, 'isAuthorityOrder', 'root', errors);
  validateOptionalEnum(raw, 'sceneFormat', VALID_SCENE_FORMATS, 'root', errors);
  validateOptionalString(raw, 'offscreenNote', 'root', errors);

  validateStringArray(raw.narrative, 'narrative', errors, true);
  validateStringArray(raw.consequencesShown, 'consequencesShown', errors, true);
  validateStringArray(raw.presentCharacterIds, 'presentCharacterIds', errors, true);

  if (raw.lines !== undefined) {
    if (!Array.isArray(raw.lines)) {
      errors.push('lines: tipo inválido (se esperaba array).');
    } else {
      raw.lines.forEach((line, idx) => {
        if (!isPlainObject(line)) {
          errors.push(`lines[${idx}]: se esperaba objeto.`);
          return;
        }
        if (!isEnumValue(line.type, VALID_LINE_TYPES)) {
          errors.push(`lines[${idx}].type: valor inválido "${String(line.type)}".`);
        }
        if (typeof line.text !== 'string') {
          errors.push(`lines[${idx}].text: tipo inválido (se esperaba string).`);
        }
        validateOptionalString(line, 'speaker', `lines[${idx}]`, errors);
        validateOptionalString(line, 'tone', `lines[${idx}]`, errors);
      });
    }
  }

  const hasNarrativeText =
    Array.isArray(raw.narrative) && raw.narrative.some((p) => typeof p === 'string' && p.trim().length > 0);
  const hasLinesText =
    Array.isArray(raw.lines) &&
    raw.lines.some((l) => isPlainObject(l) && typeof l.text === 'string' && l.text.trim().length > 0);
  if (!hasNarrativeText && !hasLinesText) {
    errors.push('narrative/lines: la escena debe incluir al menos un párrafo o una línea.');
  }

  if (!isPlainObject(raw.directorNote)) {
    errors.push('directorNote: campo obligatorio faltante o de tipo inválido.');
  } else {
    for (const k of ['focus', 'tension', 'stakes'] as const) {
      if (typeof raw.directorNote[k] !== 'string') {
        errors.push(`directorNote.${k}: campo obligatorio de tipo inválido (se esperaba string).`);
      }
    }
  }

  if (!Array.isArray(raw.choices)) {
    errors.push('choices: campo obligatorio faltante o de tipo inválido.');
  } else {
    raw.choices.forEach((choice, idx) => {
      if (!isPlainObject(choice)) {
        errors.push(`choices[${idx}]: se esperaba objeto.`);
        return;
      }
      if (!isNonEmptyString(choice.id)) errors.push(`choices[${idx}].id: se esperaba string no vacío.`);
      if (!isNonEmptyString(choice.label)) errors.push(`choices[${idx}].label: se esperaba string no vacío.`);
      if (!isEnumValue(choice.intent, VALID_SCENE_TYPES)) errors.push(`choices[${idx}].intent: valor inválido.`);
      if (!isEnumValue(choice.risk, VALID_RISKS)) errors.push(`choices[${idx}].risk: valor inválido.`);
      if (choice.attribute !== undefined && !isEnumValue(choice.attribute, VALID_ATTRIBUTES)) {
        errors.push(`choices[${idx}].attribute: valor inválido.`);
      }
      if (!isFiniteNumber(choice.advanceMonths)) errors.push(`choices[${idx}].advanceMonths: se esperaba number.`);
      if (typeof choice.requiresRoll !== 'boolean') errors.push(`choices[${idx}].requiresRoll: se esperaba boolean.`);
    });
  }

  if (raw.protagonistDelta !== undefined) {
    if (!isPlainObject(raw.protagonistDelta)) {
      errors.push('protagonistDelta: se esperaba objeto.');
    } else {
      const pd = raw.protagonistDelta;
      for (const k of [
        'hpDelta',
        'maxHpDelta',
        'staminaDelta',
        'maxStaminaDelta',
        'fatigueDelta',
        'berriesDelta',
        'bountyDelta',
        'setHp',
        'setMaxHp',
        'setStamina',
        'setMaxStamina',
        'setBerries',
        'setBounty',
      ]) {
        validateOptionalNumber(pd, k, 'protagonistDelta', errors);
      }
      validateOptionalEnum(pd, 'wantedStatus', VALID_WANTED_STATUS, 'protagonistDelta', errors);
      validateOptionalString(pd, 'alias', 'protagonistDelta', errors);
      validateOptionalString(pd, 'crewName', 'protagonistDelta', errors);
      validateOptionalString(pd, 'shipName', 'protagonistDelta', errors);
      validateOptionalString(pd, 'seaRegion', 'protagonistDelta', errors);
      validateOptionalString(pd, 'reputation', 'protagonistDelta', errors);
      validateOptionalString(pd, 'location', 'protagonistDelta', errors);
      normalizeCharacterStatus(pd, 'status');
      validateOptionalEnum(pd, 'status', VALID_CHAR_STATUS, 'protagonistDelta', errors);
      validateStringArray(pd.inventoryAdd, 'protagonistDelta.inventoryAdd', errors);
      validateStringArray(pd.inventoryRemove, 'protagonistDelta.inventoryRemove', errors);
      validateStringArray(pd.techniqueAdd, 'protagonistDelta.techniqueAdd', errors);
      validateStringArray(pd.healInjuryNames, 'protagonistDelta.healInjuryNames', errors);
      validateNumberMap(pd.attributeChanges, VALID_ATTRIBUTES, 'protagonistDelta.attributeChanges', errors);
      validateNumberMap(pd.setAttributes, VALID_ATTRIBUTES, 'protagonistDelta.setAttributes', errors);

      if (pd.devilFruitChanges !== undefined) {
        if (!isPlainObject(pd.devilFruitChanges)) {
          errors.push('protagonistDelta.devilFruitChanges: se esperaba objeto.');
        } else {
          const df = pd.devilFruitChanges;
          validateOptionalBoolean(df, 'hasFruit', 'protagonistDelta.devilFruitChanges', errors);
          validateOptionalString(df, 'name', 'protagonistDelta.devilFruitChanges', errors);
          validateOptionalEnum(df, 'type', VALID_FRUIT_TYPES, 'protagonistDelta.devilFruitChanges', errors);
          validateOptionalNumber(df, 'masteryDelta', 'protagonistDelta.devilFruitChanges', errors);
          validateOptionalNumber(df, 'setMastery', 'protagonistDelta.devilFruitChanges', errors);
          validateOptionalBoolean(df, 'awakened', 'protagonistDelta.devilFruitChanges', errors);
          validateOptionalString(df, 'description', 'protagonistDelta.devilFruitChanges', errors);
          validateOptionalString(df, 'weaknesses', 'protagonistDelta.devilFruitChanges', errors);
        }
      }

      if (pd.hakiChanges !== undefined) {
        if (!isPlainObject(pd.hakiChanges)) {
          errors.push('protagonistDelta.hakiChanges: se esperaba objeto.');
        } else {
          const hk = pd.hakiChanges;
          validateOptionalNumber(hk, 'kenbunshokuDelta', 'protagonistDelta.hakiChanges', errors);
          validateOptionalNumber(hk, 'busoshokuDelta', 'protagonistDelta.hakiChanges', errors);
          validateOptionalNumber(hk, 'haoshokuLevelDelta', 'protagonistDelta.hakiChanges', errors);
          validateOptionalBoolean(hk, 'haoshoku', 'protagonistDelta.hakiChanges', errors);
          validateOptionalBoolean(hk, 'futureSight', 'protagonistDelta.hakiChanges', errors);
          validateOptionalBoolean(hk, 'emission', 'protagonistDelta.hakiChanges', errors);
          validateOptionalBoolean(hk, 'internalDestruction', 'protagonistDelta.hakiChanges', errors);
          validateOptionalBoolean(hk, 'haoshokuCoating', 'protagonistDelta.hakiChanges', errors);
        }
      }

      if (pd.newInjuries !== undefined) {
        if (!Array.isArray(pd.newInjuries)) {
          errors.push('protagonistDelta.newInjuries: se esperaba array.');
        } else {
          pd.newInjuries.forEach((inj, idx) => {
            if (!isPlainObject(inj)) {
              errors.push(`protagonistDelta.newInjuries[${idx}]: se esperaba objeto.`);
              return;
            }
            if (!isNonEmptyString(inj.name)) errors.push(`protagonistDelta.newInjuries[${idx}].name: string requerido.`);
            if (!isEnumValue(inj.severity, VALID_INJURY_SEVERITY)) {
              errors.push(`protagonistDelta.newInjuries[${idx}].severity: valor inválido.`);
            }
            if (typeof inj.effect !== 'string') errors.push(`protagonistDelta.newInjuries[${idx}].effect: string requerido.`);
            if (inj.monthsRemaining !== undefined && inj.monthsRemaining !== null && !isFiniteNumber(inj.monthsRemaining)) {
              errors.push(`protagonistDelta.newInjuries[${idx}].monthsRemaining: number o null.`);
            }
          });
        }
      }
    }
  }

  const checkArrayOfObjects = (
    key: string,
    fn: (item: Record<string, unknown>, path: string) => void,
  ): void => {
    const val = raw[key];
    if (val === undefined) return;
    if (!Array.isArray(val)) {
      errors.push(`${key}: tipo inválido (se esperaba array).`);
      return;
    }
    val.forEach((item, idx) => {
      if (!isPlainObject(item)) {
        errors.push(`${key}[${idx}]: se esperaba objeto.`);
        return;
      }
      fn(item, `${key}[${idx}]`);
    });
  };

  checkArrayOfObjects('relationshipUpdates', (item, path) => {
    validateOptionalString(item, 'characterId', path, errors);
    validateOptionalString(item, 'characterName', path, errors);
    if (!isFiniteNumber(item.delta)) errors.push(`${path}.delta: se esperaba number finito.`);
    if (typeof item.note !== 'string') errors.push(`${path}.note: se esperaba string.`);
    validateOptionalString(item, 'newLabel', path, errors);
  });

  checkArrayOfObjects('characterArcUpdates', (item, path) => {
    validateOptionalString(item, 'characterId', path, errors);
    validateOptionalString(item, 'characterName', path, errors);
    validateOptionalString(item, 'arcNote', path, errors);
    validateOptionalString(item, 'hiddenAgenda', path, errors);
    validateOptionalString(item, 'philosophy', path, errors);
    validateOptionalString(item, 'strategyNote', path, errors);
    validateOptionalString(item, 'location', path, errors);
    normalizeCharacterStatus(item, 'status');
    validateOptionalEnum(item, 'status', VALID_CHAR_STATUS, path, errors);
    validateOptionalBoolean(item, 'isCrewMember', path, errors);
    validateOptionalString(item, 'crewRole', path, errors);
    validateOptionalNumber(item, 'bounty', path, errors);
    if (item.memory !== undefined) {
      if (!isPlainObject(item.memory)) {
        errors.push(`${path}.memory: se esperaba objeto.`);
      } else {
        if (!isEnumValue(item.memory.kind, VALID_MEMORY_KINDS)) errors.push(`${path}.memory.kind: valor inválido.`);
        if (typeof item.memory.note !== 'string') errors.push(`${path}.memory.note: se esperaba string.`);
      }
    }
  });

  checkArrayOfObjects('newCharacters', (item, path) => {
    if (!isNonEmptyString(item.name)) errors.push(`${path}.name: se esperaba string no vacío.`);
    if (!isEnumValue(item.role, VALID_CHAR_ROLES)) errors.push(`${path}.role: valor inválido.`);
    if (!isFiniteNumber(item.approxAge)) errors.push(`${path}.approxAge: se esperaba number finito.`);
    validateOptionalNumber(item, 'bounty', path, errors);
    validateOptionalString(item, 'devilFruitName', path, errors);
    validateOptionalEnum(item, 'devilFruitType', VALID_FRUIT_TYPES_OR_UNKNOWN, path, errors);
    validateOptionalString(item, 'hakiSummary', path, errors);
    if (!isFiniteNumber(item.initialRelationScore)) {
      errors.push(`${path}.initialRelationScore: se esperaba number finito.`);
    }
  });

  checkArrayOfObjects('newBibleEntries', (item, path) => {
    if (!isEnumValue(item.category, VALID_BIBLE_CATEGORIES)) errors.push(`${path}.category: valor inválido.`);
    if (!isNonEmptyString(item.title)) errors.push(`${path}.title: se esperaba string no vacío.`);
    if (typeof item.content !== 'string') errors.push(`${path}.content: se esperaba string.`);
    validateOptionalBoolean(item, 'discovered', path, errors);
    validateOptionalEnum(item, 'reliability', VALID_RELIABILITY, path, errors);
  });

  checkArrayOfObjects('newMissions', (item, path) => {
    if (!isEnumValue(item.category, VALID_MISSION_CATEGORIES)) errors.push(`${path}.category: valor inválido.`);
    if (!isNonEmptyString(item.title)) errors.push(`${path}.title: se esperaba string no vacío.`);
    if (typeof item.summary !== 'string') errors.push(`${path}.summary: se esperaba string.`);
    if (typeof item.issuerOrCreditor !== 'string') errors.push(`${path}.issuerOrCreditor: se esperaba string.`);
    if (typeof item.rewardOrCost !== 'string') errors.push(`${path}.rewardOrCost: se esperaba string.`);
  });

  checkArrayOfObjects('missionUpdates', (item, path) => {
    validateOptionalString(item, 'missionId', path, errors);
    validateOptionalString(item, 'title', path, errors);
    validateOptionalEnum(item, 'status', VALID_MISSION_STATUS, path, errors);
    validateOptionalString(item, 'progressNote', path, errors);
  });

  checkArrayOfObjects('worldPulses', (item, path) => {
    if (!isNonEmptyString(item.region)) errors.push(`${path}.region: se esperaba string no vacío.`);
    if (!isNonEmptyString(item.headline)) errors.push(`${path}.headline: se esperaba string no vacío.`);
    if (typeof item.detail !== 'string') errors.push(`${path}.detail: se esperaba string.`);
    if (!isEnumValue(item.visibility, VALID_PULSE_VISIBILITY)) errors.push(`${path}.visibility: valor inválido.`);
  });

  checkArrayOfObjects('newHiddenEvents', (item, path) => {
    if (!isNonEmptyString(item.title)) errors.push(`${path}.title: se esperaba string no vacío.`);
    if (!isNonEmptyString(item.region)) errors.push(`${path}.region: se esperaba string no vacío.`);
    if (typeof item.summary !== 'string') errors.push(`${path}.summary: se esperaba string.`);
    validateOptionalEnum(item, 'status', VALID_HIDDEN_EVENT_STATUS, path, errors);
  });

  checkArrayOfObjects('newDelayedConsequences', (item, path) => {
    if (!isNonEmptyString(item.title)) errors.push(`${path}.title: se esperaba string no vacío.`);
    if (typeof item.seedEvent !== 'string') errors.push(`${path}.seedEvent: se esperaba string.`);
    if (typeof item.expectedTrigger !== 'string') errors.push(`${path}.expectedTrigger: se esperaba string.`);
    validateOptionalNumber(item, 'monthsUntilDue', path, errors);
  });

  checkArrayOfObjects('newOrganizations', (item, path) => {
    if (!isNonEmptyString(item.name)) errors.push(`${path}.name: se esperaba string no vacío.`);
    if (!isEnumValue(item.kind, VALID_ORG_KINDS)) errors.push(`${path}.kind: valor inválido.`);
    if (typeof item.ideology !== 'string') errors.push(`${path}.ideology: se esperaba string.`);
    if (typeof item.longTermGoal !== 'string') errors.push(`${path}.longTermGoal: se esperaba string.`);
    validateOptionalNumber(item, 'reputationScore', path, errors);
  });

  checkArrayOfObjects('organizationUpdates', (item, path) => {
    validateOptionalString(item, 'organizationId', path, errors);
    validateOptionalString(item, 'name', path, errors);
    validateOptionalNumber(item, 'reputationDelta', path, errors);
    validateOptionalString(item, 'note', path, errors);
  });

  checkArrayOfObjects('newArcs', (item, path) => {
    if (!isNonEmptyString(item.title)) errors.push(`${path}.title: se esperaba string no vacío.`);
    if (!isEnumValue(item.origin, VALID_ARC_ORIGINS)) errors.push(`${path}.origin: valor inválido.`);
    if (!isEnumValue(item.arcType, VALID_ARC_TYPES)) errors.push(`${path}.arcType: valor inválido.`);
    if (typeof item.centralConflict !== 'string') errors.push(`${path}.centralConflict: se esperaba string.`);
    if (typeof item.stakes !== 'string') errors.push(`${path}.stakes: se esperaba string.`);
    if (typeof item.opposingForce !== 'string') errors.push(`${path}.opposingForce: se esperaba string.`);
  });

  checkArrayOfObjects('arcUpdates', (item, path) => {
    validateOptionalString(item, 'arcId', path, errors);
    validateOptionalString(item, 'title', path, errors);
    validateOptionalEnum(item, 'status', VALID_ARC_STATUS, path, errors);
    validateOptionalEnum(item, 'canonStatus', VALID_CANON_STATUS, path, errors);
    validateOptionalEnum(item, 'phase', VALID_ARC_PHASES, path, errors);
    validateOptionalString(item, 'divergenceNote', path, errors);
  });

  checkArrayOfObjects('npcStatBuffs', (item, path) => {
    validateOptionalString(item, 'characterId', path, errors);
    validateOptionalString(item, 'characterName', path, errors);
    if (typeof item.note !== 'string') errors.push(`${path}.note: se esperaba string.`);
    validateOptionalNumber(item, 'bounty', path, errors);
    validateOptionalString(item, 'devilFruitName', path, errors);
    validateOptionalString(item, 'hakiSummary', path, errors);
    normalizeCharacterStatus(item, 'status');
    validateOptionalEnum(item, 'status', VALID_CHAR_STATUS, path, errors);
  });

  validateStringArray(raw.revealSecretTitles, 'revealSecretTitles', errors);
  validateStringArray(raw.removeCharacterNames, 'removeCharacterNames', errors);

  if (raw.setRuleOverrides !== undefined) {
    if (!isPlainObject(raw.setRuleOverrides)) {
      errors.push('setRuleOverrides: se esperaba objeto.');
    } else {
      const ro = raw.setRuleOverrides;
      validateOptionalEnum(ro, 'canonMode', ['canon_estricto', 'universo_alternativo'], 'setRuleOverrides', errors);
      validateOptionalEnum(ro, 'tone', ['realista', 'canon', 'aventura'], 'setRuleOverrides', errors);
      validateOptionalEnum(ro, 'lethality', ['alta', 'media', 'moderada'], 'setRuleOverrides', errors);
      validateOptionalEnum(ro, 'powerProgression', ['lenta', 'estandar', 'prodigio'], 'setRuleOverrides', errors);
      validateOptionalEnum(ro, 'sliceOfLifeFrequency', ['alta', 'media', 'baja'], 'setRuleOverrides', errors);
      validateOptionalEnum(ro, 'hiddenAgendaVisibility', ['oculta', 'al_descubrir', 'director'], 'setRuleOverrides', errors);
      validateOptionalEnum(ro, 'diceMode', ['dificiles', 'siempre', 'nunca'], 'setRuleOverrides', errors);
      validateOptionalEnum(ro, 'responseSpeed', ['rapido', 'equilibrado', 'profundo'], 'setRuleOverrides', errors);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, value: raw as unknown as TurnUpdatePayload };
}

export type ParseAndValidateResult =
  | {
      ok: true;
      value: TurnUpdatePayload;
      rawText: string;
    }
  | {
      ok: false;
      stage: 'empty' | 'json_parse' | 'schema_validation';
      rawText: string;
      errorName: string;
      errorMessage: string;
      errorPosition?: number;
      validationErrors: string[];
    };

/**
 * Strictly parses and validates a raw Gemini response string.
 * Deliberately performs NO regex stripping, quote rewriting, or silent repairs.
 */
export function parseAndValidateTurnJson(rawText: string | undefined | null): ParseAndValidateResult {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return {
      ok: false,
      stage: 'empty',
      rawText: typeof rawText === 'string' ? rawText : '',
      errorName: 'EmptyResponseError',
      errorMessage: 'La respuesta del narrador llegó vacía.',
      validationErrors: ['output_text vacío o ausente.'],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const name = err instanceof Error ? err.name : 'SyntaxError';
    const posMatch = message.match(/position\s+(\d+)/i);
    return {
      ok: false,
      stage: 'json_parse',
      rawText,
      errorName: name,
      errorMessage: message,
      errorPosition: posMatch ? Number(posMatch[1]) : undefined,
      validationErrors: [`Error de sintaxis JSON (${name}): ${message}`],
    };
  }

  const validation = validateTurnUpdatePayload(parsed);
  if (!validation.ok) {
    return {
      ok: false,
      stage: 'schema_validation',
      rawText,
      errorName: 'SchemaValidationError',
      errorMessage: `La respuesta JSON no cumple el esquema esperado (${validation.errors.length} error(es)).`,
      validationErrors: validation.errors,
    };
  }

  return {
    ok: true,
    value: validation.value,
    rawText,
  };
}
