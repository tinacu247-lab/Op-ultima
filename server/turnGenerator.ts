import type { GoogleGenAI } from '@google/genai';
import type { TurnUpdatePayload } from '../src/simulation/types';
import {
  EXPECTED_TURN_SCHEMA_SUMMARY,
  TURN_UPDATE_RESPONSE_SCHEMA,
  parseAndValidateTurnJson,
} from '../src/simulation/turnSchema';

export const DEFAULT_NARRATOR_MODEL = 'gemini-3.5-flash-lite';
export const MAX_GENERATION_ATTEMPTS = 3;

export interface GenerationConfigSnapshot {
  model: string;
  thinkingLevel: 'minimal' | 'low' | 'medium';
  store: boolean;
  responseFormat: {
    type: 'text';
    mime_type: 'application/json';
    hasSchema: boolean;
  };
}

export interface TurnDiagnosticEntry {
  id: string;
  turnId: string;
  timestamp: string;
  model: string;
  generationConfig: GenerationConfigSnapshot;
  attempt: number;
  maxAttempts: number;
  stage: 'empty' | 'json_parse' | 'schema_validation' | 'api_error';
  errorName: string;
  errorMessage: string;
  errorPosition?: number;
  validationErrors: string[];
  rawResponse: string;
  expectedSchema: typeof EXPECTED_TURN_SCHEMA_SUMMARY;
}

const MAX_DIAGNOSTICS_STORED = 25;
const diagnosticsRingBuffer: TurnDiagnosticEntry[] = [];

function recordDiagnostic(entry: TurnDiagnosticEntry): void {
  diagnosticsRingBuffer.push(entry);
  if (diagnosticsRingBuffer.length > MAX_DIAGNOSTICS_STORED) {
    diagnosticsRingBuffer.shift();
  }
  console.error(
    '[TurnGenerator][Diagnostic]',
    JSON.stringify({
      id: entry.id,
      turnId: entry.turnId,
      timestamp: entry.timestamp,
      model: entry.model,
      generationConfig: entry.generationConfig,
      attempt: entry.attempt,
      maxAttempts: entry.maxAttempts,
      stage: entry.stage,
      errorName: entry.errorName,
      errorMessage: entry.errorMessage,
      errorPosition: entry.errorPosition,
      validationErrors: entry.validationErrors,
      rawResponseLength: entry.rawResponse.length,
      rawResponsePreview: entry.rawResponse.slice(0, 1200),
      expectedSchema: entry.expectedSchema,
    }),
  );
}

export function getRecentTurnDiagnostics(): TurnDiagnosticEntry[] {
  return [...diagnosticsRingBuffer].reverse();
}

function isRetryableApiStatus(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  return status === 429 || status === 503 || status === 500 || status === 504;
}

export interface RawGenerationParams {
  ai: GoogleGenAI;
  model: string;
  prompt: string;
  systemInstruction: string;
  thinkingLevel: 'minimal' | 'low' | 'medium';
  useSchema?: boolean;
}

/**
 * Layer 1 — Pure narrative generation via Gemini Interactions API.
 * Never parses JSON, never mutates game state, never repairs output.
 */
export async function generateRawTurnResponse(params: RawGenerationParams): Promise<{
  rawText: string;
  generationConfig: GenerationConfigSnapshot;
}> {
  const useSchema = params.useSchema !== false;
  const responseFormat = useSchema
    ? {
        type: 'text' as const,
        mime_type: 'application/json' as const,
        schema: TURN_UPDATE_RESPONSE_SCHEMA,
      }
    : {
        type: 'text' as const,
        mime_type: 'application/json' as const,
      };

  const generationConfig: GenerationConfigSnapshot = {
    model: params.model,
    thinkingLevel: params.thinkingLevel,
    store: false,
    responseFormat: {
      type: 'text',
      mime_type: 'application/json',
      hasSchema: useSchema,
    },
  };

  const interaction = await params.ai.interactions.create({
    model: params.model,
    input: params.prompt,
    system_instruction: params.systemInstruction,
    store: false,
    generation_config: {
      thinking_level: params.thinkingLevel,
    },
    response_format: responseFormat,
  });

  return {
    rawText: interaction.output_text ?? '',
    generationConfig,
  };
}

export interface TurnPipelineSuccess {
  ok: true;
  update: TurnUpdatePayload;
  attemptsUsed: number;
  model: string;
  generationConfig: GenerationConfigSnapshot;
  diagnosticsIds: string[];
}

export interface TurnPipelineFailure {
  ok: false;
  stage: 'empty' | 'json_parse' | 'schema_validation' | 'api_error';
  attemptsUsed: number;
  model: string;
  lastErrorName: string;
  lastErrorMessage: string;
  validationErrors: string[];
  rawError?: unknown;
  diagnosticsIds: string[];
}

export type TurnPipelineResult = TurnPipelineSuccess | TurnPipelineFailure;

export interface RunTurnPipelineParams {
  ai: GoogleGenAI;
  turnId: string;
  prompt: string;
  systemInstruction: string;
  thinkingLevel: 'minimal' | 'low' | 'medium';
  model?: string;
  maxAttempts?: number;
  /** Optional injection for deterministic unit tests */
  rawGenerator?: (
    params: RawGenerationParams & { attempt: number },
  ) => Promise<{ rawText: string; generationConfig: GenerationConfigSnapshot }>;
}

/**
 * Layer 1 + Layer 2 orchestration:
 * - Requests structured JSON from Gemini.
 * - Strictly parses & validates without quote rewriting or regex hacks.
 * - On empty/parse/schema failure, logs full diagnostic and retries with the SAME original context.
 * - Stops at maxAttempts and never alters game state.
 */
export async function runTurnGenerationPipeline(
  params: RunTurnPipelineParams,
): Promise<TurnPipelineResult> {
  const model = params.model ?? DEFAULT_NARRATOR_MODEL;
  const maxAttempts = Math.max(1, Math.min(5, params.maxAttempts ?? MAX_GENERATION_ATTEMPTS));
  const startedAt = Date.now();
  const diagnosticsIds: string[] = [];

  let lastStage: TurnPipelineFailure['stage'] = 'api_error';
  let lastErrorName = 'UnknownError';
  let lastErrorMessage = 'No se pudo generar una escena válida.';
  let lastValidationErrors: string[] = [];
  let lastRawError: unknown;
  let lastGenerationConfig: GenerationConfigSnapshot = {
    model,
    thinkingLevel: params.thinkingLevel,
    store: false,
    responseFormat: {
      type: 'text',
      mime_type: 'application/json',
      hasSchema: true,
    },
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      // Uses Gemini native constrained decoding with TURN_UPDATE_RESPONSE_SCHEMA so
      // unquoted keys, malformed JSON, and invalid scene/choice enums are impossible at token time.
      const useWireSchema = true;
      const generated = params.rawGenerator
        ? await params.rawGenerator({
            ai: params.ai,
            model,
            prompt: params.prompt,
            systemInstruction: params.systemInstruction,
            thinkingLevel: params.thinkingLevel,
            useSchema: useWireSchema,
            attempt,
          })
        : await generateRawTurnResponse({
            ai: params.ai,
            model,
            prompt: params.prompt,
            systemInstruction: params.systemInstruction,
            thinkingLevel: params.thinkingLevel,
            useSchema: useWireSchema,
          });

      lastGenerationConfig = generated.generationConfig;

      // Strict parse + schema validation (zero automatic regex/quote repair)
      const parsedResult = parseAndValidateTurnJson(generated.rawText);
      if (parsedResult.ok) {
        return {
          ok: true,
          update: parsedResult.value,
          attemptsUsed: attempt,
          model,
          generationConfig: generated.generationConfig,
          diagnosticsIds,
        };
      }

      // Record complete original response and exact parser/schema error for diagnosis
      const diagId = `diag-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      diagnosticsIds.push(diagId);
      recordDiagnostic({
        id: diagId,
        turnId: params.turnId,
        timestamp: new Date().toISOString(),
        model,
        generationConfig: generated.generationConfig,
        attempt,
        maxAttempts,
        stage: parsedResult.stage,
        errorName: parsedResult.errorName,
        errorMessage: parsedResult.errorMessage,
        errorPosition: parsedResult.errorPosition,
        validationErrors: parsedResult.validationErrors,
        rawResponse: parsedResult.rawText,
        expectedSchema: EXPECTED_TURN_SCHEMA_SUMMARY,
      });

      lastStage = parsedResult.stage;
      lastErrorName = parsedResult.errorName;
      lastErrorMessage = parsedResult.errorMessage;
      lastValidationErrors = parsedResult.validationErrors;

      // Recovery retry with the SAME exact original context (bounded)
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
        continue;
      }
    } catch (err) {
      lastRawError = err;
      lastStage = 'api_error';
      lastErrorName = err instanceof Error ? err.name : 'ApiError';
      lastErrorMessage = err instanceof Error ? err.message : String(err);
      lastValidationErrors = [lastErrorMessage];

      const diagId = `diag-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      diagnosticsIds.push(diagId);
      recordDiagnostic({
        id: diagId,
        turnId: params.turnId,
        timestamp: new Date().toISOString(),
        model,
        generationConfig: lastGenerationConfig,
        attempt,
        maxAttempts,
        stage: 'api_error',
        errorName: lastErrorName,
        errorMessage: lastErrorMessage,
        validationErrors: lastValidationErrors,
        rawResponse: '',
        expectedSchema: EXPECTED_TURN_SCHEMA_SUMMARY,
      });

      const elapsed = Date.now() - startedAt;
      if (attempt < maxAttempts && elapsed < 15000 && isRetryableApiStatus(err)) {
        await new Promise((resolve) => setTimeout(resolve, 350 * attempt));
        continue;
      }
      break;
    }
  }

  return {
    ok: false,
    stage: lastStage,
    attemptsUsed: diagnosticsIds.length || 1,
    model,
    lastErrorName,
    lastErrorMessage,
    validationErrors: lastValidationErrors,
    rawError: lastRawError,
    diagnosticsIds,
  };
}
