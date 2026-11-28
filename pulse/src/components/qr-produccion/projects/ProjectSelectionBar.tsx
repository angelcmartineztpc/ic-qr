import { CheckCheck, Trash2, X } from "lucide-react";

import { Button, IconButton } from "@/components/qr-produccion/ui";

import styles from "./ProjectSelectionBar.module.css";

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
    <div role="toolbar" aria-label="Acciones sobre los proyectos seleccionados" className={styles.bar}>
      <IconButton aria-label="Cancelar la selección" onClick={onClear}>
        <X size={18} />
      </IconButton>
      <span className={styles.count} aria-live="polite">
        {count.toLocaleString("es-MX")} {count === 1 ? "seleccionado" : "seleccionados"}
      </span>
      {count < total ? (
        <Button size="small" color="inherit" startIcon={<CheckCheck size={18} />} onClick={onSelectAll}>
          Seleccionar todos
        </Button>
      ) : null}
      <Button size="small" color="error" startIcon={<Trash2 size={18} />} onClick={onDelete} disabled={disabled}>
        Eliminar
      </Button>
    </div>
  );
}
