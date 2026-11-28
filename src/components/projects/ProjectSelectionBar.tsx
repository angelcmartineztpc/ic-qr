"use client";

import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import SelectAllIcon from "@mui/icons-material/SelectAll";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";

interface Props {
  count: number;
  total: number;
  disabled: boolean;
  onClear(): void;
  onSelectAll(): void;
  onDelete(): void;
}

/** Barra contextual de selección: sustituye al contador mientras haya proyectos marcados (como en Drive y Files). */
export function ProjectSelectionBar({ count, total, disabled, onClear, onSelectAll, onDelete }: Props) {
  return (
    <div role="toolbar" aria-label="Acciones sobre los proyectos seleccionados" className="flex min-h-12 flex-wrap items-center gap-1 rounded-full bg-primary/15 py-1 pl-1 pr-2">
      <IconButton aria-label="Cancelar la selección" onClick={onClear}>
        <CloseIcon fontSize="small" />
      </IconButton>
      <span className="mr-auto px-1 text-sm font-semibold tabular-nums" aria-live="polite">
        {count.toLocaleString("es-MX")} {count === 1 ? "seleccionado" : "seleccionados"}
      </span>
      {count < total ? (
        <Button size="small" color="inherit" startIcon={<SelectAllIcon />} onClick={onSelectAll} className="!rounded-full">
          Seleccionar todos
        </Button>
      ) : null}
      <Button size="small" color="error" startIcon={<DeleteOutlineIcon />} onClick={onDelete} disabled={disabled} className="!rounded-full">
        Eliminar
      </Button>
    </div>
  );
}
