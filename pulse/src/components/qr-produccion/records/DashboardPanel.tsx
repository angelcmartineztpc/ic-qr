import { ArrowRight, FileCheck, FilePlus, FileUp, FolderOpen, Play, QrCode, Save, Sparkles, type LucideIcon } from "lucide-react";
import { useId, useMemo, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import { useShallow } from "zustand/react/shallow";

import { StartOverDialog } from "@/components/qr-produccion/records/StartOverDialog";
import { countRecords } from "@/services/qr-produccion/state/counters";
import { orderedRecords } from "@/services/qr-produccion/state/project";
import { useProject, useSession } from "@/services/qr-produccion/state/StoreProvider";

import styles from "./DashboardPanel.module.css";
import { PersistenceBanners } from "./PersistenceBanners";
import { useBuilderActions } from "./useBuilderActions";

interface StartTile {
  label: string;
  desc: string;
  icon: LucideIcon;
  to?: string;
  onClick?: () => void;
  /** Abre el selector de archivo; el ref solo se toca dentro del JSX (regla react-hooks/refs). */
  pickFile?: boolean;
  disabled?: boolean;
}

function TileItem({ tile, onClick }: { tile: StartTile; onClick?: () => void }) {
  const id = useId();
  const aria = { "aria-labelledby": `${id}-label`, "aria-describedby": `${id}-desc` };
  const Icon = tile.icon;
  const content = (
    <>
      <span className={styles.top}>
        <span className={styles.tileIcon} aria-hidden>
          <Icon size={22} />
        </span>
        {!tile.disabled ? <ArrowRight size={18} className={styles.arrowTop} aria-hidden /> : null}
      </span>
      <span className={styles.tileText}>
        <span id={`${id}-label`} className={styles.tileLabel}>
          {tile.label}
        </span>
        <span id={`${id}-desc`} className={styles.tileDesc}>
          {tile.desc}
        </span>
      </span>
      {!tile.disabled ? <ArrowRight size={18} className={styles.arrowSide} aria-hidden /> : null}
    </>
  );
  return (
    <li className={styles.cell}>
      {tile.to ? (
        <Link to={tile.to} onClick={onClick} {...aria} className={styles.tile}>
          {content}
        </Link>
      ) : (
        <button type="button" onClick={onClick} disabled={tile.disabled} {...aria} className={styles.tile}>
          {content}
        </button>
      )}
    </li>
  );
}

/** Inicio: retomar el proyecto abierto o empezar uno nuevo, en tarjetas tipo bento. El resto del flujo vive en los pasos. */
export function DashboardPanel() {
  const actions = useBuilderActions();
  const hydrated = useSession((s) => s.hydrated);
  const readOnly = useSession((s) => s.writer === "read-only");
  const records = useProject(useShallow((p) => orderedRecords(p)));
  const name = useProject((p) => p.name);
  const counts = useMemo(() => countRecords(records), [records]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  const hasProject = hydrated && records.length > 0;

  const openFile = (file: File | undefined) => {
    if (file) void actions.openProjectFromFile(file);
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (!readOnly) openFile(event.dataTransfer.files[0]);
  };

  const newPiece: StartTile = { label: "+ Nueva pieza", desc: "Captura una placa de 70 × 70 mm y sigue los 4 pasos hasta exportar el PDF.", icon: QrCode, to: "/qr-produccion" };
  const others: StartTile[] = [
    { label: "Crear QR rápido", desc: "Genera un solo código QR, listo para descargar en digital o impreso.", icon: Sparkles, to: "/qr-produccion/generador" },
    { label: "Importar Excel", desc: "Carga tu listado de mesas o sucursales y revisa el lote antes de confirmar.", icon: FileUp, to: "/qr-produccion/importar" },
    { label: "Proyectos guardados", desc: "Abre, renombra o elimina los proyectos del equipo.", icon: FolderOpen, to: "/qr-produccion/proyectos" },
    { label: "Abrir archivo .qrproj", desc: "Retoma un proyecto desde un archivo en tu computadora. También puedes arrastrarlo aquí.", icon: FolderOpen, pickFile: true, disabled: readOnly },
    { label: "Auditar QRs", desc: "Revisa que cada QR de un PDF o de imágenes se lea y abra la página correcta. Tus archivos no salen de esta computadora.", icon: FileCheck, to: "/qr-produccion/auditar" },
  ];
  const projectTiles: StartTile[] = [
    { label: "Continuar", desc: "Vuelve al editor para seguir trabajando en tus piezas.", icon: Play, to: "/qr-produccion" },
    newPiece,
    { label: "Descargar respaldo (.qrproj)", desc: "Guarda una copia en tu computadora para abrirla después o compartirla.", icon: Save, onClick: () => actions.saveProjectFile() },
  ];
  const startOver: StartTile = { label: "+ Nuevo proyecto", desc: "Empieza de cero; antes te ofrecemos guardar una copia.", icon: FilePlus, onClick: () => setConfirmStartOver(true), disabled: readOnly };
  const groups = hasProject
    ? [
        { title: "Tu proyecto", tiles: projectTiles },
        { title: "Empezar otra cosa", tiles: [...others, startOver] },
      ]
    : [{ title: null, tiles: [newPiece, ...others] }];

  return (
    <div className={styles.root}>
      <PersistenceBanners actions={actions} />

      <section
        aria-label={hasProject ? "Proyecto en curso" : "Primer proyecto"}
        data-testid={hasProject ? "continue-card" : "first-use-empty-state"}
        data-dragging={dragging || undefined}
        className={styles.section}
        onDragOver={(e) => {
          if (readOnly) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
      >
        {hasProject ? (
          <div className={styles.summary}>
            <h2 className={styles.projectName}>{name || "Proyecto en curso"}</h2>
            <p className={styles.projectMeta}>
              {counts.total} {counts.total === 1 ? "pieza" : "piezas"} · {counts.withQr} con QR · {counts.needQr} sin QR{counts.withErrors > 0 ? ` · ${counts.withErrors} ${counts.withErrors === 1 ? "con error" : "con errores"}` : ""}
            </p>
          </div>
        ) : null}

        {groups.map((group) => (
          <div key={group.title ?? "inicio"} className={styles.group}>
            {group.title ? <h3 className={styles.groupTitle}>{group.title}</h3> : null}
            <ul className={styles.grid}>
              {group.tiles.map((tile) => (
                <TileItem key={tile.label} tile={tile} onClick={tile.pickFile ? () => fileInput.current?.click() : tile.onClick} />
              ))}
            </ul>
          </div>
        ))}
      </section>

      <StartOverDialog
        open={confirmStartOver}
        projectName={name}
        pieceCount={counts.total}
        onClose={() => setConfirmStartOver(false)}
        onSaveBackup={() => actions.saveProjectFile()}
        onConfirm={() => {
          setConfirmStartOver(false);
          void actions.newProject({ confirmed: true });
        }}
      />

      <input
        ref={fileInput}
        type="file"
        hidden
        accept=".qrproj.json,.json,application/json"
        data-testid="open-project-input"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          openFile(file);
        }}
      />
    </div>
  );
}
