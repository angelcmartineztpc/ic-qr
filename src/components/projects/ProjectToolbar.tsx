"use client";

import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import TableRowsOutlinedIcon from "@mui/icons-material/TableRowsOutlined";
import ViewListOutlinedIcon from "@mui/icons-material/ViewListOutlined";
import ViewModuleOutlinedIcon from "@mui/icons-material/ViewModuleOutlined";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { useRef } from "react";

import type { SortKey } from "@/lib/projects/client";
import type { ViewMode } from "@/lib/projects/view";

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
    <div role="search" className="flex flex-wrap items-center gap-4">
      <div className="flex min-h-14 min-w-0 flex-[1_1_16rem] items-center max-sm:flex-[1_1_100%] gap-2 rounded-full border border-transparent bg-surface-subtle pl-4 pr-2 transition-colors hover:bg-surface-elevated focus-within:border-primary focus-within:bg-surface">
        <SearchIcon fontSize="small" className="shrink-0 text-muted" aria-hidden />
        <input
          ref={input}
          type="search"
          name="busqueda"
          aria-label="Buscar proyecto"
          placeholder="Buscar por nombre…"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className="h-full min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 font-[inherit] text-foreground outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {query !== "" ? (
          <IconButton
            aria-label="Borrar búsqueda"
            size="small"
            onClick={() => {
              onQuery("");
              input.current?.focus();
            }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        ) : null}
      </div>
      {/* El tema de MUI hace los campos de ancho completo: el contenedor fija el ancho del selector. */}
      <div className="w-48 max-sm:min-w-0 max-sm:flex-1">
        <TextField select size="small" label="Ordenar por" name="orden" value={sort} onChange={(e) => onSort(e.target.value as SortKey)} fullWidth>
          <MenuItem value="recent">Más recientes</MenuItem>
          <MenuItem value="name">Nombre (A–Z)</MenuItem>
          <MenuItem value="pieces">Más piezas</MenuItem>
        </TextField>
      </div>
      <ToggleButtonGroup exclusive size="small" aria-label="Vista" value={view} onChange={(_event, next: ViewMode | null) => next && onView(next)}>
        <ToggleButton value="grid" aria-label="Cuadrícula" title="Cuadrícula">
          <ViewModuleOutlinedIcon fontSize="small" />
        </ToggleButton>
        <ToggleButton value="list" aria-label="Lista" title="Lista">
          <ViewListOutlinedIcon fontSize="small" />
        </ToggleButton>
        <ToggleButton value="table" aria-label="Detalles" title="Detalles (tabla)">
          <TableRowsOutlinedIcon fontSize="small" />
        </ToggleButton>
      </ToggleButtonGroup>
    </div>
  );
}
