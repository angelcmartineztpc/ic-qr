import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useNotify } from "@/components/qr-produccion/layout/NotificationsProvider";
import { LIBRARY_KEY } from "@/components/qr-produccion/projects/useProjectLibrary";
import type { QrStyle } from "@/services/qr-produccion/schemas/qr-style";
import { useRuntime } from "@/services/qr-produccion/state/StoreProvider";
import type { UniversalQrData } from "@/services/qr-produccion/universal-qr/payload-builders";
import { loadQuick, QuickConflictError, saveQuick, type QuickProject, type QuickRef } from "@/services/qr-produccion/universal-qr/quick-project";

/** Lo que el generador necesita para guardar y reabrir un QR rápido en Proyectos. */
export interface QuickSaver {
  /** Hay base de datos a la que guardar. */
  available: boolean;
  /** Se está abriendo `?proyecto=<id>`. */
  loading: boolean;
  /** Id del QR rápido abierto (o recién guardado); null = aún no se ha guardado. */
  id: string | null;
  /** Contenido del proyecto abierto; null si se parte de cero. */
  initial: QuickProject | null;
  save(name: string, data: UniversalQrData, style: QrStyle): Promise<void>;
}

/** Abre `?proyecto=<id>` y guarda el QR rápido en `qr_proyectos` (crea la primera vez, actualiza con la revisión después). */
export function useQuickProject(): QuickSaver {
  const { projectTable } = useRuntime();
  const notify = useNotify();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const wanted = params.get("proyecto");
  const [initial, setInitial] = useState<QuickProject | null>(null);
  const [loading, setLoading] = useState(wanted !== null && projectTable !== null);
  const ref = useRef<QuickRef | null>(null);
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    if (!wanted || !projectTable) return;
    let cancelled = false;
    loadQuick(projectTable, wanted)
      .then((result) => {
        if (cancelled) return;
        if (result.kind === "loaded") {
          ref.current = { id: result.id, revision: result.revision };
          setId(result.id);
          setInitial({ name: result.name, data: result.data, style: result.style });
        } else notify({ message: result.kind === "missing" ? "Ese QR ya no existe. Se muestra uno nuevo." : "Ese proyecto no es un QR rápido que esta versión pueda leer.", severity: "warning", group: "persistence" });
      })
      .catch(() => notify({ message: "No hay conexión con la base de datos.", severity: "error", group: "persistence" }))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [wanted, projectTable, notify]);

  const save = useCallback(
    async (name: string, data: UniversalQrData, style: QrStyle) => {
      if (!projectTable) return;
      try {
        ref.current = await saveQuick(projectTable, ref.current, name, data, style);
        setId(ref.current.id);
        await queryClient.invalidateQueries({ queryKey: LIBRARY_KEY });
        notify({ message: `«${name}» guardado en Proyectos`, severity: "success", group: "persistence" });
      } catch (error) {
        notify({
          message: error instanceof QuickConflictError ? "Otra persona guardó este QR después de que lo abriste. Ábrelo de nuevo desde Proyectos para no pisar su cambio." : "No se pudo guardar en Proyectos. Revisa tu conexión e inténtalo de nuevo.",
          severity: error instanceof QuickConflictError ? "warning" : "error",
          group: "persistence",
        });
      }
    },
    [projectTable, notify, queryClient],
  );

  return { available: projectTable !== null, loading, id, initial, save };
}
