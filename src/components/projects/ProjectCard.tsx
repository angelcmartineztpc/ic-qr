"use client";

import { timeAgo } from "@/lib/projects/client";
import { projectLabel, sizeLabel } from "@/lib/projects/view";

import { CurrentBadge, OpenTarget, ProjectMenu, SelectBox, type ProjectItemProps } from "./ProjectParts";

/**
 * Vista de cuadrícula: una tarjeta de texto donde el nombre es lo que distingue al proyecto (no hay miniatura: todos son
 * QR y no habría nada que los diferenciara). La tarjeta entera abre el proyecto (el botón se estira con ::after);
 * casilla y menú quedan arriba a la derecha, por encima.
 */
export function ProjectCard(props: ProjectItemProps) {
  const { project, current, now, disabled, selected } = props;
  const label = projectLabel(project);
  return (
    <li
      data-testid="project-row"
      className={`group relative flex min-h-[136px] flex-col rounded-3xl transition-[border-radius,transform,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.2,0,0,1)] hover:rounded-[20px] motion-safe:active:scale-[0.98] ${
        selected ? "bg-primary/15 ring-2 ring-primary" : current ? "bg-primary/10 ring-2 ring-primary/50" : "bg-surface-subtle hover:bg-surface-elevated"
      }`}
    >
      <OpenTarget project={project} current={current} disabled={disabled} onOpen={props.onOpen} className="m-0 flex flex-1 cursor-pointer flex-col justify-between gap-3 rounded-[inherit] border-0 bg-transparent p-6 text-left font-[inherit] text-inherit no-underline after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] disabled:cursor-default max-sm:p-4 max-sm:pt-12">
        <span title={label} className="line-clamp-2 break-words pr-20 text-[1.0625rem] font-semibold leading-snug text-foreground max-sm:pr-0">
          {label}
        </span>
        <span className="flex flex-col gap-1.5">
          <span className="text-sm text-muted tabular-nums">
            {sizeLabel(project)} · {timeAgo(project.updatedAt, now)}
            {project.updatedBy ? ` · por ${project.updatedBy}` : ""}
          </span>
          {current ? (
            <span>
              <CurrentBadge />
            </span>
          ) : null}
        </span>
      </OpenTarget>
      <div className="absolute right-3 top-3 z-10 flex items-center">
        <SelectBox project={project} selected={selected} onSelect={props.onSelect} />
        <ProjectMenu project={project} disabled={disabled} onRename={props.onRename} onDownload={props.onDownload} onDelete={props.onDelete} />
      </div>
    </li>
  );
}
