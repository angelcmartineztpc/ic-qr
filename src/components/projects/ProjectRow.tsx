"use client";

import { timeAgo } from "@/lib/projects/client";
import { projectLabel, sizeLabel } from "@/lib/projects/view";

import { CurrentBadge, OpenTarget, ProjectMenu, SelectBox, type ProjectItemProps } from "./ProjectParts";

/**
 * Elemento de una lista segmentada (Material 3 Expressive): esquinas externas grandes en el primero y el último, pequeñas
 * entre vecinos, 2 px de separación, y la forma se redondea al pasar el ratón o enfocar. Sin miniatura: el nombre distingue
 * al proyecto. La casilla va siempre a la vista a la izquierda (así la selección múltiple se descubre sola).
 */
export function ProjectRow(props: ProjectItemProps) {
  const { project, current, now, disabled, selected } = props;
  const label = projectLabel(project);
  return (
    <li
      data-testid="project-row"
      className={`group relative flex min-h-[72px] items-center gap-1 rounded-[4px] py-2 pl-3 pr-3 transition-[border-radius,transform,background-color] duration-300 ease-[cubic-bezier(0.2,0,0,1)] first:rounded-t-3xl last:rounded-b-3xl hover:rounded-2xl! has-[:focus-visible]:rounded-2xl! motion-safe:active:scale-[0.985] ${
        selected ? "rounded-2xl! bg-primary/15" : current ? "bg-primary/10" : "bg-surface-subtle hover:bg-surface-elevated"
      }`}
    >
      <SelectBox project={project} selected={selected} onSelect={props.onSelect} className="shrink-0" />
      <OpenTarget project={project} current={current} disabled={disabled} onOpen={props.onOpen} className="m-0 flex min-w-0 flex-1 cursor-pointer flex-col justify-center gap-0.5 rounded-[inherit] border-0 bg-transparent px-2 py-1 text-left font-[inherit] text-inherit no-underline after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] disabled:cursor-default">
        <span title={label} className="truncate text-[1.0625rem] font-semibold text-foreground">
          {label}
        </span>
        <span className="truncate text-sm text-muted tabular-nums">
          {sizeLabel(project)} · actualizado {timeAgo(project.updatedAt, now)}
          {project.updatedBy ? ` · por ${project.updatedBy}` : ""}
        </span>
      </OpenTarget>
      {current ? (
        <span className="relative z-10 shrink-0 max-sm:hidden">
          <CurrentBadge />
        </span>
      ) : null}
      <span className="relative z-10 shrink-0">
        <ProjectMenu project={project} disabled={disabled} onRename={props.onRename} onDownload={props.onDownload} onDelete={props.onDelete} />
      </span>
    </li>
  );
}
