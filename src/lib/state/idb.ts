import { clear, createStore, del, get, keys, set } from "idb-keyval";

import type { KeyValueStore } from "./persistence";

/** Adaptador de IndexedDB (solo navegador). La base se crea al primer uso. */
export function createIdbStore(): KeyValueStore {
  let store: ReturnType<typeof createStore> | undefined;
  const open = () => (store ??= createStore("qr-production-generator", "project"));
  return {
    get: (key) => get(key, open()),
    set: (key, value) => set(key, value, open()),
    del: (key) => del(key, open()),
  };
}

/** Sin persistencia: no guarda ni devuelve nada. */
export const noStore: KeyValueStore = { get: async () => undefined, set: async () => undefined, del: async () => undefined };

/** Borra lo que versiones anteriores dejaron guardado en este navegador (proyecto, última importación y copias). */
export async function clearLegacyStore(): Promise<void> {
  try {
    await clear(createStore("qr-production-generator", "project"));
  } catch {
    /* sin IndexedDB no hay nada que borrar */
  }
}

const SESSION_ID_KEY = "qr-session-id";
const STALE_SESSION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Almacén ligado a ESTA pestaña: el id vive en sessionStorage (sobrevive a recargar, no se comparte
 * entre pestañas ni personas), y cada clave de IndexedDB lleva ese id como prefijo.
 * Devuelve undefined si el navegador no tiene IndexedDB o sessionStorage (se trabaja en memoria).
 */
export function createSessionKv(): { kv: KeyValueStore; id: string } | undefined {
  try {
    if (typeof indexedDB === "undefined" || typeof sessionStorage === "undefined") return undefined;
    let id = sessionStorage.getItem(SESSION_ID_KEY);
    if (!id) {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(SESSION_ID_KEY, id);
    }
    const base = createIdbStore();
    const prefix = `s:${id}:`;
    return { id, kv: { get: (k) => base.get(prefix + k), set: (k, v) => base.set(prefix + k, v), del: (k) => base.del(prefix + k) } };
  } catch {
    return undefined;
  }
}

/** Borra proyectos de pestañas cerradas hace más de 7 días y lo que dejaron versiones sin prefijo de sesión. */
export async function pruneStaleSessions(currentId: string): Promise<void> {
  try {
    const store = createStore("qr-production-generator", "project");
    for (const key of await keys(store)) {
      const match = typeof key === "string" ? /^s:([^:]+):/.exec(key) : null;
      const started = match ? Number.parseInt(match[1]!.split("-")[0]!, 36) : 0;
      if (match?.[1] === currentId || (match && Date.now() - started < STALE_SESSION_MS)) continue;
      await del(key, store);
    }
  } catch {
    /* sin IndexedDB no hay nada que limpiar */
  }
}
