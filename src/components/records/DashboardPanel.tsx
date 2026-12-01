"use client";

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import ErrorIcon from "@mui/icons-material/Error";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import FileOpenOutlinedIcon from "@mui/icons-material/FileOpenOutlined";
import NoteAddOutlinedIcon from "@mui/icons-material/NoteAddOutlined";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import SaveAltIcon from "@mui/icons-material/SaveAlt";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Link from "next/link";
import type { Route } from "next";
import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";

import { countRecords } from "@/lib/state/counters";
import { orderedRecords } from "@/lib/state/project";
import { useProject, useRuntime, useSession } from "@/lib/state/StoreProvider";
import { patchSession } from "@/lib/state/stores";

import { STEPS } from "@/components/ui/steps";
import { ViewTransitionStage, runViewTransition } from "@/components/ui/ViewTransition";

import { PersistenceBanners } from "./PersistenceBanners";
import { StartOverDialog } from "./StartOverDialog";
import { useBuilderActions } from "./useBuilderActions";

const TILE_ICON = { fontSize: 22 } as const;

interface StartTile {
  label: string;
  desc: string;
  icon: ReactNode;
  href?: Route;
  onClick?: () => void;
  /** Abre el selector de archivo; el ref se toca solo dentro del JSX (regla react-hooks/refs). */
  openFile?: boolean;
  disabled?: boolean;
}

/** Misma forma que el resto del sitio (Panel, tarjetas de auditoría): esquina superior grande, inferior pequeña. */
const TILE_SHAPE = "rounded-t-[28px] rounded-b-xl";

function StartTileItem({ tile, onClick }: { tile: StartTile; onClick?: () => void }) {
  const id = useId();
  const aria = { "aria-labelledby": `${id}-label`, "aria-describedby": `${id}-desc` };
  // Móvil: icono junto al texto y flecha a la derecha; desde 561 px el icono va arriba, con la flecha en su misma fila.
  const className = `group flex w-full flex-row items-start gap-4 border border-divider bg-surface p-4 text-left no-underline shadow-sm transition-[border-color,box-shadow] hover:border-primary hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 min-[561px]:flex-col min-[561px]:gap-5 min-[561px]:p-6 ${TILE_SHAPE}`;
  const content = (
    <>
      <span className="flex shrink-0 items-center min-[561px]:w-full min-[561px]:justify-between">
        <span aria-hidden="true" className={`flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary`}>
          {tile.icon}
        </span>
        {!tile.disabled ? <ArrowForwardIcon aria-hidden="true" className="text-muted group-hover:text-primary max-[560px]:hidden" sx={{ fontSize: 18 }} /> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span id={`${id}-label`} className="text-base font-semibold text-foreground">
          {tile.label}
        </span>
        <span id={`${id}-desc`} className="text-sm leading-relaxed text-muted">
          {tile.desc}
        </span>
      </span>
      {!tile.disabled ? <ArrowForwardIcon aria-hidden="true" className="shrink-0 text-muted group-hover:text-primary min-[561px]:hidden" sx={{ fontSize: 18 }} /> : null}
    </>
  );
  return tile.href ? (
    <Link href={tile.href} onClick={onClick} {...aria} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onClick} {...aria} disabled={tile.disabled} className={`${className} enabled:cursor-pointer disabled:cursor-not-allowed font-[inherit]`}>
      {content}
    </button>
  );
}

/** Inicio: First-Use Empty State (Material Design 3) cuando no hay proyecto, o tarjeta de continuación cuando ya existe uno. */
export function DashboardPanel() {
  const runtime = useRuntime();
  const actions = useBuilderActions();
  const hydrated = useSession((s) => s.hydrated);
  const readOnly = useSession((s) => s.writer === "read-only");
  const records = useProject(useShallow((p) => orderedRecords(p)));
  const name = useProject((p) => p.name);
  const counts = useMemo(() => countRecords(records), [records]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [draggingProject, setDraggingProject] = useState(false);
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  const hasProject = hydrated && records.length > 0;

  const handleOpenFile = (file: File | undefined) => {
    if (!file) return;
    runViewTransition(() => {
      void actions.openProjectFromFile(file);
    });
  };

  if (!hydrated) {
    return (
      <div className="grid grid-cols-1 gap-[1.05rem] min-[561px]:grid-cols-2 min-[901px]:grid-cols-3" aria-busy="true" aria-label="Cargando proyecto">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} variant="rounded" height={180} className={TILE_SHAPE} />
        ))}
      </div>
    );
  }

  const newPieceTile: StartTile = {
    label: "+ Nueva pieza",
    desc: "Captura una placa de 70 × 70 mm y sigue los 4 pasos hasta exportar el PDF.",
    icon: <QrCode2Icon sx={TILE_ICON} />,
    href: "/editor" as Route,
    onClick: () => patchSession(runtime.session, { autoOpenNewPiece: true }),
  };
  const otherStartTiles: StartTile[] = [
    { label: "Crear QR rápido", desc: "Genera un solo código QR, listo para descargar en digital o impreso.", icon: <AutoAwesomeOutlinedIcon sx={TILE_ICON} />, href: "/generator" as Route },
    { label: "Importar Excel", desc: "Carga tu listado de mesas o sucursales y revisa el lote antes de confirmar.", icon: <UploadFileIcon sx={TILE_ICON} />, href: "/import?from=home" as Route },
    { label: "Proyectos guardados", desc: "Abre, renombra o elimina los proyectos del equipo.", icon: <FolderOpenIcon sx={TILE_ICON} />, href: "/projects" as Route },
    {
      label: "Abrir archivo .qrproj",
      desc: "Retoma un proyecto desde un archivo en tu computadora. También puedes arrastrarlo aquí.",
      icon: <FileOpenOutlinedIcon sx={TILE_ICON} />,
      openFile: true,
      disabled: readOnly,
    },
    { label: "Auditar QRs", desc: "Revisa que cada QR de un PDF o de imágenes se lea y abra la página correcta. Tus archivos no salen de esta computadora.", icon: <FactCheckOutlinedIcon sx={TILE_ICON} />, href: "/audit" as Route },
  ];
  const projectTiles: StartTile[] = [
    { label: "Continuar", desc: "Vuelve al editor para seguir trabajando en tus piezas.", icon: <PlayArrowRoundedIcon sx={TILE_ICON} />, href: "/editor" as Route },
    newPieceTile,
    { label: "Descargar respaldo (.qrproj)", desc: "Guarda una copia en tu computadora para abrirla después o compartirla.", icon: <SaveAltIcon sx={TILE_ICON} />, onClick: () => actions.saveProjectFile() },
  ];
  const startOver: StartTile = { label: "+ Nuevo proyecto", desc: "Empieza de cero; antes te ofrecemos guardar una copia.", icon: <NoteAddOutlinedIcon sx={TILE_ICON} />, onClick: () => setConfirmStartOver(true), disabled: readOnly };
  const groups = hasProject
    ? [
        { title: "Tu proyecto", tiles: projectTiles },
        { title: "Empezar otra cosa", tiles: [...otherStartTiles, startOver] },
      ]
    : [{ title: null, tiles: [newPieceTile, ...otherStartTiles] }];

  return (
    <div className="flex flex-col gap-5">
      <PersistenceBanners actions={actions} />

      <ViewTransitionStage name="workspace-stage" className="flex flex-col gap-5">
        <section
          aria-label={hasProject ? "Proyecto en curso" : "Primer proyecto"}
          data-testid={hasProject ? "continue-card" : "first-use-empty-state"}
          onDragOver={(e) => {
            if (readOnly) return;
            e.preventDefault();
            setDraggingProject(true);
          }}
          onDragLeave={() => setDraggingProject(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDraggingProject(false);
            if (readOnly) return;
            handleOpenFile(e.dataTransfer.files?.[0]);
          }}
          className={`flex flex-col gap-[1.8rem] rounded-t-[28px] rounded-b-xl ${
            draggingProject ? "bg-primary/[0.03] outline-2 outline-offset-8 outline-primary outline-dashed" : ""
          }`}
        >
          {hasProject && (
            <div className="flex flex-col gap-3">
              <div className="flex max-w-2xl flex-col gap-2 text-left">
                <h2 className="m-0 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{name || "Proyecto en curso"}</h2>
                <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-relaxed text-muted sm:text-base">
                  <span>{`${counts.total} ${counts.total === 1 ? "pieza" : "piezas"} · ${counts.withQr} con QR · ${counts.needQr} sin QR`}</span>
                  {counts.withErrors > 0 ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-error">
                        <ErrorIcon aria-hidden="true" sx={{ fontSize: 16 }} />
                        <span>{`${counts.withErrors} ${counts.withErrors === 1 ? "con error" : "con errores"}`}</span>
                      </span>
                    </>
                  ) : null}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted">Ir al paso:</span>
                {STEPS.map((step, idx) => (
                  <Button key={step.id} component={Link} href={step.href} variant="outlined" color="inherit" size="small">
                    {idx + 1}. {step.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {groups.map((group) => (
            <div key={group.title ?? "inicio"} className="flex flex-col gap-3">
              {group.title ? <h3 className="m-0 text-sm font-semibold text-muted">{group.title}</h3> : null}
              <ul className="m-0 grid list-none auto-rows-fr grid-cols-1 gap-4 p-0 min-[561px]:grid-cols-2 min-[901px]:grid-cols-3">
                {group.tiles.map((tile) => (
                  <li key={tile.label} className="m-0 flex">
                    <StartTileItem tile={tile} onClick={tile.openFile ? () => fileInput.current?.click() : tile.onClick} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </ViewTransitionStage>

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
          handleOpenFile(file);
        }}
      />
    </div>
  );
}
