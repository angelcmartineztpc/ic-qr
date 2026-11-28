"use client";

import { useCallback, useSyncExternalStore } from "react";

import { parseView, type ViewMode } from "@/lib/projects/view";

const KEY = "qr-proyectos-vista";
const EVENT = "qr-proyectos-vista-cambio";

const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify);
  window.addEventListener(EVENT, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(EVENT, notify);
  };
};

const read = (): ViewMode => {
  try {
    return parseView(localStorage.getItem(KEY));
  } catch {
    return "grid"; // sin almacenamiento (ventana privada): se usa la cuadrícula y no se recuerda
  }
};

/** Vista elegida, recordada en este navegador. El servidor y la primera pintura del cliente usan la cuadrícula (sin desajuste de hidratación). */
export function useStoredView(): [ViewMode, (view: ViewMode) => void] {
  const view = useSyncExternalStore<ViewMode>(subscribe, read, () => "grid");
  const setView = useCallback((next: ViewMode) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* sin almacenamiento: no se recuerda */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [view, setView];
}
