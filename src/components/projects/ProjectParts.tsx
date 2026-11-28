"use client";

import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DownloadIcon from "@mui/icons-material/FileDownloadOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import Checkbox from "@mui/material/Checkbox";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Link from "next/link";
import type { Route } from "next";
import { useId, useState, type ReactNode } from "react";

import type { LibraryProject } from "@/lib/projects/client";
import { projectLabel } from "@/lib/projects/view";

/** Lo que cada vista (cuadrícula, lista, detalles) recibe por proyecto. */
export interface ProjectItemProps {
  project: LibraryProject;
  /** Es el proyecto que esta pestaña tiene abierto. */
  current: boolean;
  now: number;
  disabled: boolean;
  /** Está marcado para una acción por lote. */
  selected: boolean;
  /** `range`: se pulsó con Shift, así que se marca todo el tramo desde la última casilla. */
  onSelect(range?: boolean): void;
  onOpen(): void;
  onRename(): void;
  onDownload(): void;
  onDelete(): void;
}

/** Casilla de selección, siempre a la vista (así la selección múltiple se descubre sola). Con Shift marca un rango. */
export function SelectBox({ project, selected, onSelect, className = "" }: Pick<ProjectItemProps, "project" | "selected" | "onSelect"> & { className?: string }) {
  return (
    <span className={`relative z-10 flex items-center justify-center rounded-full ${className}`}>
      <Checkbox
        size="small"
        checked={selected}
        onChange={(event) => onSelect("shiftKey" in event.nativeEvent && event.nativeEvent.shiftKey === true)}
        slotProps={{ input: { "aria-label": `Seleccionar ${projectLabel(project)}` } }}
      />
    </span>
  );
}

export function CurrentBadge() {
  return <span className="w-fit rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">Abierto aquí</span>;
}

/** Elemento que abre el proyecto: el abierto continúa en el editor; los demás se cargan de la biblioteca. */
export function OpenTarget({ project, current, disabled, onOpen, className, children }: Pick<ProjectItemProps, "project" | "current" | "disabled" | "onOpen"> & { className: string; children: ReactNode }) {
  const label = projectLabel(project);
  if (current) {
    return (
      <Link href={"/editor" as Route} className={className} aria-label={`Continuar con ${label}`}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={className} onClick={onOpen} disabled={disabled} aria-label={`Abrir ${label}`}>
      {children}
    </button>
  );
}

export function ProjectMenu({ project, disabled, onRename, onDownload, onDelete }: Pick<ProjectItemProps, "project" | "disabled" | "onRename" | "onDownload" | "onDelete">) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const label = projectLabel(project);
  const pick = (action: () => void) => () => {
    setAnchor(null);
    action();
  };
  return (
    <>
      <IconButton aria-label={`Más acciones de ${label}`} aria-haspopup="menu" aria-expanded={anchor !== null} aria-controls={anchor ? menuId : undefined} onClick={(e) => setAnchor(e.currentTarget)}>
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu id={menuId} anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
        <MenuItem onClick={pick(onRename)} disabled={disabled}>
          <ListItemIcon>
            <EditOutlinedIcon fontSize="small" />
          </ListItemIcon>
          Renombrar
        </MenuItem>
        <MenuItem onClick={pick(onDownload)}>
          <ListItemIcon>
            <DownloadIcon fontSize="small" />
          </ListItemIcon>
          Descargar .qrproj
        </MenuItem>
        <MenuItem onClick={pick(onDelete)} disabled={disabled} className="!text-error">
          <ListItemIcon className="!text-error">
            <DeleteOutlineIcon fontSize="small" />
          </ListItemIcon>
          Eliminar
        </MenuItem>
      </Menu>
    </>
  );
}
