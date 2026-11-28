import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { Checkbox, Chip, IconButton, ListItemIcon, Menu, MenuItem } from "@/components/qr-produccion/ui";
import type { ProjectSummary } from "@/services/qr-produccion/state/remote-persistence";

import { projectName, withShift } from "./project-library";
import styles from "./ProjectParts.module.css";

/** Lo que cada vista (cuadrícula, lista, detalles) recibe por proyecto. */
export interface ProjectItemProps {
  project: ProjectSummary;
  /** Es el proyecto que está abierto en esta sesión. */
  current: boolean;
  now: number;
  /** Bloquea las acciones que cambian datos (pestaña de solo lectura o una acción en curso). */
  disabled: boolean;
  /** Solo el propietario o un Admin pueden borrar (el RLS lo exige de todos modos). */
  canDelete: boolean;
  /** Está marcado para una acción por lote. */
  selected: boolean;
  /** `range`: se marcó con Shift (selección por rango). */
  onSelect(range?: boolean): void;
  onOpen(): void;
  onRename(): void;
  onDelete(): void;
}

/** Casilla de selección: siempre visible en las tres vistas. */
export function SelectBox({ project, selected, onSelect }: Pick<ProjectItemProps, "project" | "selected" | "onSelect">) {
  return (
    <span className={styles.selectBox}>
      <Checkbox checked={selected} onChange={(e) => onSelect(withShift(e))} slotProps={{ input: { "aria-label": `Seleccionar ${projectName(project)}` } }} />
    </span>
  );
}

/** `hideTeam`: la vista de detalles ya tiene su columna «Propietario», así que no repite «Del equipo». */
export function ProjectBadges({ project, current, hideTeam }: { project: ProjectSummary; current: boolean; hideTeam?: boolean }) {
  const team = !project.esMio && !hideTeam;
  if (!current && !team) return null;
  return (
    <span className={styles.badges}>
      {current ? <Chip size="small" color="primary" label="Abierto" /> : null}
      {team ? <Chip size="small" variant="outlined" label="Del equipo" /> : null}
    </span>
  );
}

/** Elemento que abre el proyecto: el abierto continúa en el editor; los demás se cargan desde la base. */
export function OpenTarget({ project, current, disabled, onOpen, className, children }: Pick<ProjectItemProps, "project" | "current" | "disabled" | "onOpen"> & { className?: string | undefined; children: ReactNode }) {
  const name = projectName(project);
  if (current) {
    return (
      <Link to="/qr-produccion" className={className} aria-label={`Continuar con ${name}`}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={className} onClick={onOpen} disabled={disabled} aria-label={`Abrir ${name}`}>
      {children}
    </button>
  );
}

export function ProjectMenu({ project, disabled, canDelete, onRename, onDelete }: Pick<ProjectItemProps, "project" | "disabled" | "canDelete" | "onRename" | "onDelete">) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const close = () => setAnchor(null);
  return (
    <>
      <IconButton aria-label={`Más acciones de ${project.nombre || "proyecto sin nombre"}`} aria-haspopup="menu" aria-expanded={anchor !== null} aria-controls={anchor ? menuId : undefined} onClick={(e) => setAnchor(e.currentTarget)}>
        <MoreVertical size={18} />
      </IconButton>
      <Menu id={menuId} anchorEl={anchor} open={anchor !== null} onClose={close}>
        <MenuItem
          disabled={disabled}
          onClick={() => {
            close();
            onRename();
          }}
        >
          <ListItemIcon>
            <Pencil size={16} />
          </ListItemIcon>
          Renombrar
        </MenuItem>
        <MenuItem
          disabled={disabled || !canDelete}
          onClick={() => {
            close();
            onDelete();
          }}
        >
          <ListItemIcon>
            <Trash2 size={16} />
          </ListItemIcon>
          {canDelete ? "Eliminar" : "Eliminar (solo su propietario)"}
        </MenuItem>
      </Menu>
    </>
  );
}
