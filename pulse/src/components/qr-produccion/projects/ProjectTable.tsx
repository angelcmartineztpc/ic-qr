import { ArrowDown, ArrowUp } from "lucide-react";
import type { KeyboardEvent, MouseEvent } from "react";
import { useNavigate } from "react-router-dom";

import { Checkbox } from "@/components/qr-produccion/ui";

import { OpenTarget, ProjectBadges, ProjectMenu, type ProjectItemProps } from "./ProjectParts";
import { piecesLabel, projectName, withShift, timeAgo, type ProjectGroup, type SortKey } from "./project-library";
import styles from "./ProjectTable.module.css";

interface Props {
  groups: ProjectGroup[];
  sort: SortKey;
  onSort(sort: SortKey): void;
  currentId: string;
  currentName: string;
  /** Ids marcados entre los visibles. */
  selected: ReadonlySet<string>;
  /** Cuántos proyectos hay a la vista (para la casilla de «seleccionar todos»). */
  total: number;
  onToggle(project: ProjectItemProps["project"], range?: boolean): void;
  onToggleAll(): void;
  now: number;
  disabled: boolean;
  canDelete(project: ProjectItemProps["project"]): boolean;
  onOpen(project: ProjectItemProps["project"]): void;
  onRename(project: ProjectItemProps["project"]): void;
  onDelete(project: ProjectItemProps["project"]): void;
}

const dateOf = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("es-MX", { dateStyle: "medium" });
};

function SortHeader({ label, sortKey, sort, onSort, align }: { label: string; sortKey: SortKey; sort: SortKey; onSort(sort: SortKey): void; align?: "end" }) {
  const active = sort === sortKey;
  return (
    <th scope="col" aria-sort={active ? (sortKey === "name" ? "ascending" : "descending") : "none"} className={align === "end" ? styles.end : undefined}>
      <button type="button" className={`${styles.sortButton} ${active ? styles.sortActive : ""}`.trim()} onClick={() => onSort(sortKey)}>
        {label}
        {active ? sortKey === "name" ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden /> : null}
      </button>
    </th>
  );
}

/** Vista de detalles: columnas ordenables y una fila por proyecto, agrupadas por antigüedad cuando el orden es por fecha. */
export function ProjectTable({ groups, sort, onSort, currentId, currentName, selected, total, onToggle, onToggleAll, now, disabled, canDelete, onOpen, onRename, onDelete }: Props) {
  const navigate = useNavigate();
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <caption className={styles.caption}>Proyectos</caption>
        <thead>
          <tr>
            <th scope="col" className={styles.checkHead}>
              <Checkbox checked={total > 0 && selected.size === total} indeterminate={selected.size > 0 && selected.size < total} onChange={onToggleAll} slotProps={{ input: { "aria-label": "Seleccionar todos los proyectos" } }} />
            </th>
            <SortHeader label="Nombre" sortKey="name" sort={sort} onSort={onSort} />
            <th scope="col">Propietario</th>
            <SortHeader label="Piezas" sortKey="pieces" sort={sort} onSort={onSort} align="end" />
            <SortHeader label="Actualizado" sortKey="recent" sort={sort} onSort={onSort} />
            <th scope="col" className={styles.actionsHead}>
              <span className={styles.caption}>Acciones</span>
            </th>
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.key}>
            {group.key !== "all" ? (
              <tr>
                <th scope="colgroup" colSpan={6} className={styles.group}>
                  {group.label}
                </th>
              </tr>
            ) : null}
            {group.items.map((item) => {
              const current = item.id === currentId;
              const project = current && currentName ? { ...item, nombre: currentName } : item;
              const name = projectName(project);
              const isSelected = selected.has(item.id);
              // Clic en cualquier parte de la fila abre; el botón del nombre cubre el teclado y los lectores de pantalla.
              const activate = () => (current ? navigate("/qr-produccion") : disabled ? undefined : onOpen(item));
              const onRowClick = (event: MouseEvent<HTMLTableRowElement>) => {
                if ((event.target as HTMLElement).closest("button, a, [role='menu']")) return;
                activate();
              };
              const onRowKey = (event: KeyboardEvent<HTMLTableRowElement>) => {
                if (event.target === event.currentTarget && event.key === "Enter") activate();
              };
              return (
                <tr key={item.id} className={`${styles.row} ${isSelected ? styles.selected : current ? styles.current : ""}`.trim()} data-testid="project-row" onClick={onRowClick} onKeyDown={onRowKey}>
                  {/* La casilla marca; no debe abrir el proyecto aunque la fila entera sea clicable. */}
                  <td className={styles.checkCell} onClick={(event) => event.stopPropagation()}>
                    <Checkbox checked={isSelected} onChange={(e) => onToggle(item, withShift(e))} slotProps={{ input: { "aria-label": `Seleccionar ${name}` } }} />
                  </td>
                  <td>
                    <div className={styles.nameCell}>
                      <OpenTarget className={styles.open} project={project} current={current} disabled={disabled} onOpen={() => onOpen(item)}>
                        <span className={styles.name} title={name}>
                          {name}
                        </span>
                      </OpenTarget>
                      <ProjectBadges project={project} current={current} hideTeam />
                    </div>
                  </td>
                  <td className={styles.muted}>{project.esMio ? "Tú" : "Del equipo"}</td>
                  <td className={`${styles.muted} ${styles.end} ${styles.num}`}>{piecesLabel(project.piezas)}</td>
                  <td className={`${styles.muted} ${styles.num}`}>
                    <time dateTime={project.updatedAt} title={dateOf(project.updatedAt)}>
                      {timeAgo(project.updatedAt, now)}
                    </time>
                  </td>
                  <td className={styles.actionsCell}>
                    <ProjectMenu project={project} disabled={disabled} canDelete={canDelete(item)} onRename={() => onRename(item)} onDelete={() => onDelete(item)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}
