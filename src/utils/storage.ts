const STORAGE_KEY_SAVES = 'bitacora_gran_azul_saves_v1';
const STORAGE_KEY_ACTIVE = 'bitacora_gran_azul_active_id_v1';

import type { Chronicle } from '../simulation/types';
import { ensureChronicleDefaults } from '../simulation/engine';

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

export function loadAllChronicles(): Chronicle[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SAVES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as Chronicle[]).map(ensureChronicleDefaults);
  } catch {
    return [];
  }
}

/** Devuelve false si el navegador no pudo guardar (almacenamiento lleno o bloqueado). */
export function saveChronicle(chronicle: Chronicle): boolean {
  try {
    const existing = loadAllChronicles();
    const index = existing.findIndex((c) => c.id === chronicle.id);
    const updated = { ...chronicle, updatedAt: new Date().toISOString() };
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
    const next = loadAllChronicles().filter((c) => c.id !== id);
    window.localStorage.setItem(STORAGE_KEY_SAVES, JSON.stringify(next));
    if (getActiveChronicleId() === id) {
      window.localStorage.removeItem(STORAGE_KEY_ACTIVE);
    }
    return next;
  } catch {
    return [];
  }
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
