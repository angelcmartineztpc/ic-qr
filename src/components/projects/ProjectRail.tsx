"use client";

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import NoteAddOutlinedIcon from "@mui/icons-material/NoteAddOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import Button from "@mui/material/Button";
import type { ElementType } from "react";

import type { Scope } from "@/lib/projects/view";

interface Props {
  scope: Scope;
  /** null mientras carga: no se muestran conteos inventados. */
  counts: Record<Scope, number> | null;
  disabled: boolean;
  canSave: boolean;
  onScope(scope: Scope): void;
  onNew(): void;
  onSave(): void;
  onOpenFile(): void;
}

const DESTINATIONS: { scope: Scope; label: string; hint: string; Icon: ElementType }[] = [
  { scope: "all", label: "Todos", hint: "Todos los proyectos guardados", Icon: FolderOpenIcon },
  { scope: "recent", label: "Recientes", hint: "Actualizados en los últimos 30 días", Icon: AccessTimeIcon },
  { scope: "open", label: "Abierto aquí", hint: "El proyecto que esta pestaña tiene abierto", Icon: EditNoteOutlinedIcon },
];

/**
 * Riel de navegación expandido (Material 3 Expressive): la acción principal como botón flotante extendido de esquina
 * redondeada, las acciones secundarias debajo y los destinos con indicador tonal. En pantallas estrechas pasa a fila.
 */
export function ProjectRail({ scope, counts, disabled, canSave, onScope, onNew, onSave, onOpenFile }: Props) {
  return (
    <aside aria-label="Crear, guardar y filtrar proyectos" className="flex flex-col gap-8 p-4 sm:p-6 md:sticky md:top-4 md:self-start">
      <div className="flex flex-wrap gap-3 md:flex-col">
        <Button variant="contained" size="large" startIcon={<NoteAddOutlinedIcon />} onClick={onNew} disabled={disabled} className="!min-h-16 !justify-start !rounded-2xl !px-6 !text-lg !shadow-md max-md:!flex-[1_1_100%]">
          Nuevo proyecto
        </Button>
        <Button variant="outlined" color="inherit" startIcon={<SaveOutlinedIcon />} onClick={onSave} disabled={disabled || !canSave} aria-describedby={canSave ? undefined : "guardar-motivo"} className="!justify-start !rounded-full !border-divider !px-3 !whitespace-nowrap max-md:!flex-[1_1_100%]">
          Guardar proyecto actual
        </Button>
        {!canSave ? (
          <p id="guardar-motivo" className="m-0 px-2 text-xs text-muted max-md:basis-full">
            Agrega al menos una pieza para poder guardarlo.
          </p>
        ) : null}
        <Button variant="outlined" color="inherit" startIcon={<UploadFileIcon />} onClick={onOpenFile} disabled={disabled} className="!justify-start !rounded-full !border-divider !px-3 !whitespace-nowrap max-md:!flex-[1_1_100%]">
          Abrir archivo .qrproj
        </Button>
      </div>
      <nav aria-label="Ubicaciones">
        <ul className="m-0 flex list-none flex-wrap gap-1 p-0 md:flex-col md:flex-nowrap">
          {DESTINATIONS.map(({ scope: value, label, hint, Icon }) => (
            <li key={value}>
              <button
                type="button"
                aria-pressed={scope === value}
                title={hint}
                onClick={() => onScope(value)}
                className="flex min-h-[52px] w-full cursor-pointer items-center gap-3 whitespace-nowrap rounded-full border-0 bg-transparent px-4 text-left font-[inherit] font-medium text-muted transition-colors duration-150 hover:bg-surface-elevated hover:text-foreground aria-pressed:bg-primary/15 aria-pressed:font-semibold aria-pressed:text-foreground"
              >
                <Icon fontSize="small" aria-hidden className={scope === value ? "text-primary" : ""} />
                <span className="flex-1">{label}</span>
                <span className="text-[0.8125rem] tabular-nums text-muted">{counts ? counts[value].toLocaleString("es-MX") : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
