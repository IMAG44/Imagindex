import type { ActiveTemplateState, EditorDocument, SiteConfig } from '../types/site';
import { splitEditorDocument } from './templateSeparation';

export const WORKSPACE_STORAGE_KEY = 'imag_studio_editor_doc_v1';
export const SITE_CONTENT_STORAGE_KEY = 'imag_studio_site_content_v1';
export const ACTIVE_TEMPLATE_ID_STORAGE_KEY = 'imag_studio_active_template_id_v1';
export const ACTIVE_TEMPLATE_STATE_STORAGE_KEY = 'imag_studio_active_template_state_v1';
export const CUSTOM_DEFAULT_STORAGE_KEY = 'imag_studio_custom_default_v1';

const IDB_NAME = 'imag_studio_storage_v1';
const IDB_STORE = 'documents';
const IDB_WORKSPACE_KEY = 'workspace';
const IDB_SITE_CONTENT_KEY = 'site_content';
const IDB_ACTIVE_TEMPLATE_KEY = 'active_template_state';
const IDB_DEFAULT_KEY = 'custom_default';
const MAX_LOCALSTORAGE_CHARS = 1_800_000;

export interface StoredDefaultRecord {
  document: EditorDocument;
  savedAt: string;
}

export function isValidSiteConfig(value: unknown): value is SiteConfig {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<SiteConfig>;
  return Boolean(
    typeof candidate.studioName === 'string' &&
      candidate.hero &&
      typeof candidate.hero === 'object' &&
      typeof candidate.hero.title === 'string' &&
      Array.isArray(candidate.portfolio) &&
      Array.isArray(candidate.services) &&
      candidate.digitalInvitations &&
      typeof candidate.digitalInvitations === 'object' &&
      candidate.social &&
      typeof candidate.social === 'object'
  );
}

export function isValidActiveTemplateState(value: unknown): value is ActiveTemplateState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<ActiveTemplateState>;
  return Boolean(
    typeof candidate.activeTemplateId === 'string' &&
      typeof candidate.templateName === 'string' &&
      candidate.theme &&
      typeof candidate.theme === 'object' &&
      typeof candidate.theme.bg === 'string' &&
      typeof candidate.theme.displayFont === 'string' &&
      candidate.sections &&
      typeof candidate.sections === 'object'
  );
}

export function isValidEditorDocument(value: unknown): value is EditorDocument {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<EditorDocument>;
  return Boolean(
    typeof candidate.templateId === 'string' &&
      typeof candidate.templateName === 'string' &&
      candidate.config &&
      typeof candidate.config === 'object' &&
      candidate.config.hero &&
      Array.isArray(candidate.config.portfolio) &&
      candidate.theme &&
      typeof candidate.theme === 'object' &&
      candidate.sections &&
      typeof candidate.sections === 'object'
  );
}

export function parseStoredDefaultRecord(raw: unknown): StoredDefaultRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const maybeRecord = raw as Partial<StoredDefaultRecord>;
  if (maybeRecord.document && isValidEditorDocument(maybeRecord.document)) {
    return {
      document: maybeRecord.document,
      savedAt: typeof maybeRecord.savedAt === 'string' ? maybeRecord.savedAt : new Date(0).toISOString(),
    };
  }
  if (isValidEditorDocument(raw)) {
    return {
      document: raw,
      savedAt: new Date(0).toISOString(),
    };
  }
  return null;
}

export function pickNewestDefaultRecord(
  a: StoredDefaultRecord | null,
  b: StoredDefaultRecord | null
): StoredDefaultRecord | null {
  if (!a) return b;
  if (!b) return a;
  const timeA = Date.parse(a.savedAt) || 0;
  const timeB = Date.parse(b.savedAt) || 0;
  return timeB > timeA ? b : a;
}

function openStudioDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openStudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<boolean> {
  const db = await openStudioDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openStudioDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function tryWriteLocalStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    if (serialized.length <= MAX_LOCALSTORAGE_CHARS) {
      window.localStorage.setItem(key, serialized);
    }
  } catch {
    // IndexedDB handles large payloads cleanly
  }
}

export function loadLocalWorkspaceSync(): EditorDocument | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidEditorDocument(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function loadLocalSiteContentSync(): SiteConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SITE_CONTENT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidSiteConfig(parsed)) return parsed;
    }
  } catch {
    // Fall through to legacy workspace migration
  }
  const legacy = loadLocalWorkspaceSync();
  return legacy ? structuredClone(legacy.config) : null;
}

export function loadLocalActiveTemplateSync(): ActiveTemplateState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_TEMPLATE_STATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidActiveTemplateState(parsed)) return parsed;
    }
  } catch {
    // Fall through to legacy workspace migration
  }
  const legacy = loadLocalWorkspaceSync();
  return legacy ? splitEditorDocument(legacy).templateState : null;
}

export function loadLocalCustomDefaultSync(): StoredDefaultRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CUSTOM_DEFAULT_STORAGE_KEY);
    if (!raw) return null;
    return parseStoredDefaultRecord(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveSiteContent(content: SiteConfig): Promise<void> {
  tryWriteLocalStorage(SITE_CONTENT_STORAGE_KEY, content);
  await idbSet(IDB_SITE_CONTENT_KEY, content);
}

export async function saveActiveTemplateState(templateState: ActiveTemplateState): Promise<void> {
  tryWriteLocalStorage(ACTIVE_TEMPLATE_ID_STORAGE_KEY, templateState.activeTemplateId);
  tryWriteLocalStorage(ACTIVE_TEMPLATE_STATE_STORAGE_KEY, templateState);
  await idbSet(IDB_ACTIVE_TEMPLATE_KEY, templateState);
}

export async function loadSiteContentAsync(): Promise<SiteConfig | null> {
  const fromIdb = await idbGet<unknown>(IDB_SITE_CONTENT_KEY);
  if (isValidSiteConfig(fromIdb)) return fromIdb;

  const fromLocal = loadLocalSiteContentSync();
  if (fromLocal) return fromLocal;

  const legacyIdb = await idbGet<unknown>(IDB_WORKSPACE_KEY);
  if (isValidEditorDocument(legacyIdb)) return structuredClone(legacyIdb.config);
  return null;
}

export async function loadActiveTemplateAsync(): Promise<ActiveTemplateState | null> {
  const fromIdb = await idbGet<unknown>(IDB_ACTIVE_TEMPLATE_KEY);
  if (isValidActiveTemplateState(fromIdb)) return fromIdb;

  const fromLocal = loadLocalActiveTemplateSync();
  if (fromLocal) return fromLocal;

  const legacyIdb = await idbGet<unknown>(IDB_WORKSPACE_KEY);
  if (isValidEditorDocument(legacyIdb)) return splitEditorDocument(legacyIdb).templateState;
  return null;
}

export async function saveWorkspaceDocument(doc: EditorDocument): Promise<void> {
  tryWriteLocalStorage(WORKSPACE_STORAGE_KEY, doc);
  await idbSet(IDB_WORKSPACE_KEY, doc);
}

export async function loadWorkspaceDocumentAsync(): Promise<EditorDocument | null> {
  const fromIdb = await idbGet<unknown>(IDB_WORKSPACE_KEY);
  if (isValidEditorDocument(fromIdb)) return fromIdb;
  return loadLocalWorkspaceSync();
}

export async function saveCustomDefaultTemplate(
  doc: EditorDocument
): Promise<{ record: StoredDefaultRecord; persistedToProject: boolean }> {
  const record: StoredDefaultRecord = {
    document: structuredClone(doc),
    savedAt: new Date().toISOString(),
  };

  tryWriteLocalStorage(CUSTOM_DEFAULT_STORAGE_KEY, record);
  await idbSet(IDB_DEFAULT_KEY, record);

  // Also persist to project public/default-template.json when running with server.ts
  let persistedToProject = false;
  if (typeof fetch === 'function') {
    try {
      const response = await fetch('/api/default-template', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });
      if (response.ok) {
        const data = (await response.json()) as { persistedToDisk?: boolean };
        persistedToProject = Boolean(data?.persistedToDisk);
      }
    } catch {
      // Static hosting fallback — IndexedDB + localStorage already saved cleanly
    }
  }

  return { record, persistedToProject };
}

export async function loadCustomDefaultTemplateAsync(): Promise<StoredDefaultRecord | null> {
  const localSync = loadLocalCustomDefaultSync();
  const fromIdbRaw = await idbGet<unknown>(IDB_DEFAULT_KEY);
  const fromIdb = parseStoredDefaultRecord(fromIdbRaw);
  const browserRecord = pickNewestDefaultRecord(localSync, fromIdb);

  let serverRecord: StoredDefaultRecord | null = null;
  if (typeof fetch === 'function') {
    try {
      const response = await fetch('/default-template.json', { cache: 'no-store' });
      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const parsed = await response.json();
          serverRecord = parseStoredDefaultRecord(parsed);
        }
      }
    } catch {
      // No bundled default-template.json yet
    }
  }

  return pickNewestDefaultRecord(browserRecord, serverRecord);
}

export async function clearCustomDefaultTemplate(): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(CUSTOM_DEFAULT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  await idbDelete(IDB_DEFAULT_KEY);
  if (typeof fetch === 'function') {
    try {
      await fetch('/api/default-template', {
        method: 'DELETE',
        credentials: 'include',
      });
    } catch {
      // Ignore on static hosting
    }
  }
}
