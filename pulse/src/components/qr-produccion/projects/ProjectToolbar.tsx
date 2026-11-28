import { LayoutGrid, List, Search, Table2, X } from "lucide-react";
import { useRef } from "react";

import { IconButton, MenuItem, TextField, ToggleButton, ToggleButtonGroup } from "@/components/qr-produccion/ui";

import type { SortKey, ViewMode } from "./project-library";
import styles from "./ProjectToolbar.module.css";

interface Props {
  query: string;
  sort: SortKey;
  view: ViewMode;
  onQuery(query: string): void;
  onSort(sort: SortKey): void;
  onView(view: ViewMode): void;
}

/** Búsqueda en píldora (como la barra de búsqueda de Material 3), orden y selector de vista. */
export function ProjectToolbar({ query, sort, view, onQuery, onSort, onView }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={styles.toolbar} role="search">
      <div className={styles.search}>
        <Search size={20} aria-hidden className={styles.searchIcon} />
        <input ref={input} type="search" name="busqueda" aria-label="Buscar proyecto" placeholder="Buscar por nombre…" autoComplete="off" spellCheck={false} value={query} onChange={(e) => onQuery(e.target.value)} className={styles.input} />
        {query !== "" ? (
          <IconButton
            aria-label="Borrar búsqueda"
            onClick={() => {
              onQuery("");
              input.current?.focus();
            }}
          >
            <X size={18} />
          </IconButton>
        ) : null}
      </div>
      <TextField select size="small" label="Ordenar por" name="orden" value={sort} onChange={(e) => onSort(e.target.value as SortKey)} className={styles.sort}>
        <MenuItem value="recent">Más recientes</MenuItem>
        <MenuItem value="name">Nombre (A–Z)</MenuItem>
        <MenuItem value="pieces">Más piezas</MenuItem>
      </TextField>
      <ToggleButtonGroup exclusive size="small" aria-label="Vista" value={view} onChange={(_e, v) => v && onView(v as ViewMode)}>
        <ToggleButton value="grid" aria-label="Cuadrícula" title="Cuadrícula">
          <LayoutGrid size={18} />
        </ToggleButton>
        <ToggleButton value="list" aria-label="Lista" title="Lista">
          <List size={18} />
        </ToggleButton>
        <ToggleButton value="table" aria-label="Detalles" title="Detalles (tabla)">
          <Table2 size={18} />
        </ToggleButton>
      </ToggleButtonGroup>
    </div>
  );
}
