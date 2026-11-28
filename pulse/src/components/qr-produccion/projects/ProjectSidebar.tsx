import { Clock, FilePlus2, FolderOpen, FolderPlus, User, Users } from "lucide-react";
import type { ComponentType } from "react";

import { Button } from "@/components/qr-produccion/ui";

import type { Scope } from "./project-library";
import styles from "./ProjectSidebar.module.css";

interface Props {
  scope: Scope;
  /** null mientras carga: no se muestran conteos inventados. */
  counts: Record<Scope, number> | null;
  disabled: boolean;
  onScope(scope: Scope): void;
  onNew(): void;
  onOpenFile(): void;
}

const LOCATIONS: { scope: Scope; label: string; hint: string; Icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }> }[] = [
  { scope: "all", label: "Todos", hint: "Todos los proyectos", Icon: FolderOpen },
  { scope: "recent", label: "Recientes", hint: "Actualizados en los últimos 30 días", Icon: Clock },
  { scope: "mine", label: "Míos", hint: "Los que tú creaste", Icon: User },
  { scope: "team", label: "Del equipo", hint: "Los que creó otra persona del equipo", Icon: Users },
];

/**
 * Riel de navegación expandido: la acción principal como botón flotante extendido de esquina redondeada, la secundaria
 * debajo y los destinos con indicador tonal y conteo. En pantallas estrechas pasa a ser una fila: las acciones arriba
 * (cada una en su renglón) y los destinos en renglones que se envuelven (sin esconder ninguno detrás de un deslizamiento).
 */
export function ProjectSidebar({ scope, counts, disabled, onScope, onNew, onOpenFile }: Props) {
  return (
    <aside className={styles.sidebar} aria-label="Crear y filtrar proyectos">
      <div className={styles.actions}>
        <Button variant="contained" size="large" startIcon={<FolderPlus size={20} />} onClick={onNew} disabled={disabled} className={styles.primary}>
          Nuevo proyecto
        </Button>
        <Button variant="outlined" color="inherit" startIcon={<FilePlus2 size={18} />} onClick={onOpenFile} disabled={disabled} className={styles.secondary}>
          Abrir archivo .qrproj
        </Button>
      </div>
      <nav aria-label="Ubicaciones">
        <ul className={styles.locations}>
          {LOCATIONS.map(({ scope: value, label, hint, Icon }) => (
            <li key={value}>
              <button type="button" className={styles.location} aria-pressed={scope === value} title={hint} onClick={() => onScope(value)}>
                <Icon size={18} aria-hidden />
                <span className={styles.label}>{label}</span>
                <span className={styles.count}>{counts ? counts[value].toLocaleString("es-MX") : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
