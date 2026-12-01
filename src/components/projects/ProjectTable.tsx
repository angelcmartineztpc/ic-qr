"use client";

import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import Checkbox from "@mui/material/Checkbox";
import { useRouter } from "next/navigation";
import type { KeyboardEvent, MouseEvent } from "react";

import { timeAgo, type LibraryProject, type SortKey } from "@/lib/projects/client";
import { contentLabel, lastChangeLabel, projectLabel, typeLabel, type ProjectGroup } from "@/lib/projects/view";

import { CurrentBadge, OpenTarget, ProjectMenu } from "./ProjectParts";

interface Props {
  groups: ProjectGroup<LibraryProject>[];
  sort: SortKey;
  onSort(sort: SortKey): void;
  currentId: string | null;
  selected: ReadonlySet<string>;
  /** Cuántos de los visibles están marcados (para la casilla de «seleccionar todos»). */
  total: number;
  onToggle(project: LibraryProject, range: boolean): void;
  onToggleAll(): void;
  now: number;
  disabled: boolean;
  onOpen(project: LibraryProject): void;
  onRename(project: LibraryProject): void;
  onDownload(project: LibraryProject): void;
  onDelete(project: LibraryProject): void;
}

const sortButton = "-mx-2 inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-full border-0 bg-transparent px-2 font-[inherit] text-[0.8125rem] font-semibold hover:bg-surface-subtle";

function SortHeader({ label, sortKey, sort, onSort, end }: { label: string; sortKey: SortKey; sort: SortKey; onSort(sort: SortKey): void; end?: boolean }) {
  const active = sort === sortKey;
  return (
    <th scope="col" aria-sort={active ? (sortKey === "name" ? "ascending" : "descending") : "none"} className={`px-4 py-3 font-semibold ${end ? "text-right" : "text-left"}`}>
      <button type="button" onClick={() => onSort(sortKey)} className={`${sortButton} ${active ? "text-primary" : "text-muted"}`}>
        {label}
        {active ? sortKey === "name" ? <ArrowUpwardIcon sx={{ fontSize: 14 }} aria-hidden /> : <ArrowDownwardIcon sx={{ fontSize: 14 }} aria-hidden /> : null}
      </button>
    </th>
  );
}

/** Vista de detalles: columnas ordenables y una fila por proyecto, agrupadas por antigüedad cuando el orden es por fecha. */
export function ProjectTable({ groups, sort, onSort, currentId, selected, total, onToggle, onToggleAll, now, disabled, onOpen, onRename, onDownload, onDelete }: Props) {
  const router = useRouter();
  return (
    <div className="relative overflow-x-auto rounded-3xl bg-surface-subtle">
      <table className="w-full min-w-[48rem] border-collapse text-base">
        <caption className="sr-only">Proyectos guardados</caption>
        <thead>
          <tr className="border-b border-divider">
            <th scope="col" className="w-12 pl-2">
              <Checkbox size="small" checked={total > 0 && selected.size === total} indeterminate={selected.size > 0 && selected.size < total} onChange={onToggleAll} slotProps={{ input: { "aria-label": "Seleccionar todos los proyectos" } }} />
            </th>
            <SortHeader label="Nombre" sortKey="name" sort={sort} onSort={onSort} />
            <th scope="col" className="px-4 py-3 text-left text-[0.8125rem] font-semibold text-muted">
              Tipo
            </th>
            <SortHeader label="Contenido" sortKey="pieces" sort={sort} onSort={onSort} end />
            <SortHeader label="Último cambio" sortKey="recent" sort={sort} onSort={onSort} />
            <th scope="col" className="px-4 py-3 text-left text-[0.8125rem] font-semibold text-muted">
              Modificado por
            </th>
            <th scope="col" className="w-14">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.key}>
            {group.key !== "all" ? (
              <tr>
                <th scope="colgroup" colSpan={7} className="px-4 pb-2 pt-6 text-left text-[0.9375rem] font-semibold text-muted">
                  {group.label}
                </th>
              </tr>
            ) : null}
            {group.items.map((project) => {
              const current = project.id === currentId;
              const label = projectLabel(project);
              // Clic en cualquier parte de la fila abre; el botón del nombre cubre el teclado y los lectores de pantalla.
              const activate = () => (current ? router.push("/editor") : disabled ? undefined : onOpen(project));
              const onRowClick = (event: MouseEvent<HTMLTableRowElement>) => {
                if ((event.target as HTMLElement).closest("button, a, [role='menu']")) return;
                activate();
              };
              const onRowKey = (event: KeyboardEvent<HTMLTableRowElement>) => {
                if (event.target === event.currentTarget && event.key === "Enter") activate();
              };
              return (
                <tr key={project.id} data-testid="project-row" onClick={onRowClick} onKeyDown={onRowKey} className={`cursor-pointer border-t border-divider transition-colors ${selected.has(project.id) ? "bg-primary/15" : current ? "bg-primary/10" : "hover:bg-surface-elevated"}`}>
                  <td className="w-12 pl-2" onClick={(event) => event.stopPropagation()}>
                    <Checkbox size="small" checked={selected.has(project.id)} onChange={(event) => onToggle(project, "shiftKey" in event.nativeEvent && event.nativeEvent.shiftKey === true)} slotProps={{ input: { "aria-label": `Seleccionar ${label}` } }} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <OpenTarget project={project} current={current} disabled={disabled} onOpen={() => onOpen(project)} className="m-0 flex min-w-0 cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left font-[inherit] text-inherit no-underline disabled:cursor-default">
                        <span title={label} className="max-w-96 truncate font-semibold text-foreground">
                          {label}
                        </span>
                      </OpenTarget>
                      {current ? <CurrentBadge /> : null}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{typeLabel(project)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-muted tabular-nums">{contentLabel(project)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted tabular-nums">
                    <time dateTime={project.updatedAt} title={timeAgo(project.updatedAt, now)}>
                      {lastChangeLabel(project.updatedAt)}
                    </time>
                  </td>
                  <td className="max-w-48 truncate px-4 py-3 text-muted" title={project.updatedBy}>
                    {project.updatedBy ?? <span aria-label="Sin dato">—</span>}
                  </td>
                  <td className="w-14 px-2 py-2 text-right">
                    <ProjectMenu project={project} disabled={disabled} onRename={() => onRename(project)} onDownload={() => onDownload(project)} onDelete={() => onDelete(project)} />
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
