import { OpenTarget, ProjectBadges, ProjectMenu, SelectBox, type ProjectItemProps } from "./ProjectParts";
import { piecesLabel, projectName, timeAgo } from "./project-library";
import styles from "./ProjectRow.module.css";

/**
 * Elemento de una lista segmentada: esquinas externas grandes en el primero y el último de cada grupo, pequeñas entre
 * vecinos, 2 px de separación, y la forma se redondea al pasar el ratón, enfocar o marcar. Sin miniatura: casilla fija a la izquierda, nombre + meta, insignia y menú.
 */
export function ProjectRow({ project, current, now, disabled, canDelete, selected, onSelect, onOpen, onRename, onDelete }: ProjectItemProps) {
  const name = projectName(project);
  return (
    <li className={`${styles.row} ${selected ? styles.selected : current ? styles.current : ""}`.trim()} data-testid="project-row">
      <SelectBox project={project} selected={selected} onSelect={onSelect} />
      <OpenTarget className={styles.open} project={project} current={current} disabled={disabled} onOpen={onOpen}>
        <span className={styles.main}>
          <span className={styles.name} title={name}>
            {name}
          </span>
          <span className={styles.meta}>
            {piecesLabel(project.piezas)} · actualizado {timeAgo(project.updatedAt, now)}
          </span>
        </span>
      </OpenTarget>
      <ProjectBadges project={project} current={current} />
      <ProjectMenu project={project} disabled={disabled} canDelete={canDelete} onRename={onRename} onDelete={onDelete} />
    </li>
  );
}
