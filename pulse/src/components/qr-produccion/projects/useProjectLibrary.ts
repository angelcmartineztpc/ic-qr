import { useQuery } from "@tanstack/react-query";

import { useRuntime } from "@/services/qr-produccion/state/StoreProvider";

export const LIBRARY_KEY = ["qr-produccion", "proyectos"] as const;

/** Lista de proyectos visibles para la persona (sin los datos de las piezas). Sin base de datos, la lista queda vacía. */
export function useProjectLibrary() {
  const { projectTable } = useRuntime();
  return useQuery({
    queryKey: LIBRARY_KEY,
    queryFn: () => (projectTable ? projectTable.list() : Promise.resolve([])),
    staleTime: 15_000,
  });
}
