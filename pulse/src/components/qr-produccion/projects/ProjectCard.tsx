import { OpenTarget, ProjectBadges, ProjectMenu, SelectBox, type ProjectItemProps } from "./ProjectParts";
import { piecesLabel, projectName, timeAgo } from "./project-library";
import styles from "./ProjectCard.module.css";

/** Vista de cuadrícula: tarjeta compacta de texto; la tarjeta entera abre el proyecto y casilla y menú (arriba a la derecha) quedan por encima. */
export function ProjectCard({ project, current, now, disabled, canDelete, selected, onSelect, onOpen, onRename, onDelete }: ProjectItemProps) {
  const name = projectName(project);
  return (
    <li className={`${styles.card} ${selected ? styles.selected : current ? styles.current : ""}`.trim()} data-testid="project-row">
      <OpenTarget className={styles.open} project={project} current={current} disabled={disabled} onOpen={onOpen}>
        <span className={styles.body}>
          <span className={styles.name} title={name}>
            {name}
          </span>
          <span className={styles.meta}>
            {piecesLabel(project.piezas)} · {timeAgo(project.updatedAt, now)}
          </span>
        </span>
      </OpenTarget>
      <div className={styles.badges}>
        <ProjectBadges project={project} current={current} />
      </div>
      <div className={styles.controls}>
        <SelectBox project={project} selected={selected} onSelect={onSelect} />
        <ProjectMenu project={project} disabled={disabled} canDelete={canDelete} onRename={onRename} onDelete={onDelete} />
      </div>
    </li>
  );
}
