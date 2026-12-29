const STORAGE_KEY_SAVES = 'bitacora_gran_azul_saves_v1';
const STORAGE_KEY_ACTIVE = 'bitacora_gran_azul_active_id_v1';

import type { Chronicle } from '../simulation/types';
import { ensureChronicleDefaults } from '../simulation/engine';
import { migrateChronicle } from '../simulation/migration';
import { validateAndRepairChronicle } from '../simulation/validators';

export interface SaveSummary {
  id: string;
  title: string;
  eraLabel: string;
  location: string;
  year: number;
  month: number;
  scenesCount: number;
  updatedAt: string;
}

const STORAGE_KEY_BACKUP = 'bitacora_gran_azul_respaldo_v1';

/** Lee lo guardado tal cual está. `corrupt` indica que el bloque entero es ilegible. */
function readRaw(): { items: unknown[]; corrupt: string | null } {
  const raw = window.localStorage.getItem(STORAGE_KEY_SAVES);
  if (!raw) return { items: [], corrupt: null };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return { items: parsed, corrupt: null };
  } catch {
    /* se trata como bloque dañado */
  }
  return { items: [], corrupt: raw };
}

/** Devuelve null si esa partida no se puede abrir; nunca lanza. */
function hydrate(item: unknown): Chronicle | null {
  try {
    const c = item as Chronicle;
    if (!c || typeof c.id !== 'string' || !c.protagonist || !Array.isArray(c.characters)) return null;
    return migrateChronicle(ensureChronicleDefaults(c));
  } catch {
    return null;
  }
}

const idOf = (item: unknown) => (item as { id?: unknown } | null)?.id;

/** Antes de reemplazar un bloque ilegible se aparta una copia. Si no entra, falla y no se escribe. */
function readForWrite(): unknown[] {
  const { items, corrupt } = readRaw();
  if (corrupt) window.localStorage.setItem(`${STORAGE_KEY_BACKUP}_${Date.now()}`, corrupt);
  return items;
}

export function loadAllChronicles(): Chronicle[] {
  try {
    return readRaw().items.map(hydrate).filter((c): c is Chronicle => c !== null);
  } catch {
    return [];
  }
}

/** Datos que no se pudieron abrir, para descargarlos. null si está todo bien. */
export function getDamagedSaves(): string | null {
  try {
    const { items, corrupt } = readRaw();
    const broken = items.filter((item) => hydrate(item) === null);
    if (broken.length) return JSON.stringify(broken, null, 2);
    if (corrupt) return corrupt;
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(STORAGE_KEY_BACKUP)) return window.localStorage.getItem(key);
    }
    return null;
  } catch {
    return null;
  }
}

/** Devuelve false si el navegador no pudo guardar (almacenamiento lleno o bloqueado). */
export function saveChronicle(chronicle: Chronicle): boolean {
  try {
    const repaired = validateAndRepairChronicle(ensureChronicleDefaults(chronicle)).chronicle;
    const existing = readForWrite();
    const index = existing.findIndex((c) => idOf(c) === repaired.id);
    const updated: Chronicle = {
      ...repaired,
      worldEvents: repaired.worldEvents?.slice(-160),
      newspaperArticles: repaired.newspaperArticles?.slice(-120),
      worldPulses: repaired.worldPulses?.slice(-80),
      updatedAt: new Date().toISOString(),
    };
    // Las demás partidas se reescriben sin tocar, incluidas las que no se pudieron abrir.
    const next =
      index >= 0
        ? existing.map((item, i) => (i === index ? updated : item))
        : [updated, ...existing];
    window.localStorage.setItem(STORAGE_KEY_SAVES, JSON.stringify(next));
    window.localStorage.setItem(STORAGE_KEY_ACTIVE, updated.id);
    return true;
  } catch {
    return false;
  }
}

export function deleteChronicle(id: string): Chronicle[] {
  try {
    const next = readForWrite().filter((c) => idOf(c) !== id);
    window.localStorage.setItem(STORAGE_KEY_SAVES, JSON.stringify(next));
    if (getActiveChronicleId() === id) {
      window.localStorage.removeItem(STORAGE_KEY_ACTIVE);
    }
  } catch {
    /* no se pudo escribir: se devuelve lo que sigue guardado */
  }
  return loadAllChronicles();
}

export function getActiveChronicleId(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY_ACTIVE);
  } catch {
    return null;
  }
}

export function getActiveChronicle(): Chronicle | null {
  const saves = loadAllChronicles();
  if (saves.length === 0) return null;
  const activeId = getActiveChronicleId();
  return saves.find((c) => c.id === activeId) ?? saves[0];
}

export function getSaveSummaries(saves: Chronicle[]): SaveSummary[] {
  return saves.map((c) => ({
    id: c.id,
    title: c.title,
    eraLabel: c.eraLabel,
    location: c.protagonist.location,
    year: c.currentDate.year,
    month: c.currentDate.month,
    scenesCount: c.scenes.length,
    updatedAt: c.updatedAt,
  }));
}

export function downloadJsonFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
