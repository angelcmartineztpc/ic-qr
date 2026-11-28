"use client";

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import HelpOutlineIcon from "@mui/icons-material/HelpOutlineOutlined";
import NoteAddOutlinedIcon from "@mui/icons-material/NoteAddOutlined";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import SaveAltIcon from "@mui/icons-material/SaveAlt";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Link from "next/link";
import type { Route } from "next";
import { useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";

import { countRecords } from "@/lib/state/counters";
import { orderedRecords } from "@/lib/state/project";
import { useProject, useRuntime, useSession } from "@/lib/state/StoreProvider";
import { patchSession } from "@/lib/state/stores";

import { EmptyState } from "@/components/ui/EmptyState";
import { STEPS } from "@/components/ui/steps";
import { ViewTransitionStage, runViewTransition } from "@/components/ui/ViewTransition";

import { PersistenceBanners } from "./PersistenceBanners";
import { StartOverDialog } from "./StartOverDialog";
import { useBuilderActions } from "./useBuilderActions";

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
  const [showGuide, setShowGuide] = useState(true);
  const hasProject = hydrated && records.length > 0;

  const handleOpenFile = (file: File | undefined) => {
    if (!file) return;
    runViewTransition(() => {
      void actions.openProjectFromFile(file);
    });
  };

  if (!hydrated) {
    return (
      <div className="flex flex-col gap-5" aria-busy="true" aria-label="Cargando proyecto">
        <Skeleton variant="rounded" height={148} className="!rounded-2xl" />
        <Skeleton variant="rounded" height={240} className="!rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PersistenceBanners actions={actions} />

      {/* GUÍA RÁPIDA EN INICIO PARA QUE CUALQUIER USUARIO SEPA QUÉ ELEGIR SIN DUDAS */}
      {showGuide ? (
        <section
          aria-label="Guía rápida de inicio"
          className="rounded-t-[28px] rounded-b-xl border border-divider bg-surface p-4 sm:p-5 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divider pb-3">
            <div className="flex items-center gap-2">
              <HelpOutlineIcon color="primary" fontSize="small" />
              <h2 className="m-0 text-sm font-bold text-foreground">
                ¿Qué necesitas hacer hoy? Guía rápida para empezar sin dudas
              </h2>
            </div>
            <Button
              size="small"
              variant="text"
              color="inherit"
              onClick={() => setShowGuide(false)}
              className="!rounded-full !text-xs !text-muted hover:!text-foreground"
            >
              Ocultar guía
            </Button>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                1
              </span>
              <div>
                <p className="m-0 text-sm font-bold text-foreground">Placas por lote (Mesas / Áreas)</p>
                <p className="m-0 mt-0.5 text-xs text-muted leading-relaxed">
                  Si necesitas imprimir placas de 70 × 70 mm para varias mesas, haz clic en <strong>+ Nueva pieza</strong> o <strong>Importar Excel</strong> y sigue los 4 pasos.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                2
              </span>
              <div>
                <p className="m-0 text-sm font-bold text-foreground">Un solo QR suelto al instante</p>
                <p className="m-0 mt-0.5 text-xs text-muted leading-relaxed">
                  Si solo quieres crear un QR rápido (para una web, Wi-Fi, WhatsApp, contacto o correo), entra a <strong>Crear QR Rápido</strong> y descárgalo en segundos.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                3
              </span>
              <div>
                <p className="m-0 text-sm font-bold text-foreground">Revisar un PDF o retomar trabajo</p>
                <p className="m-0 mt-0.5 text-xs text-muted leading-relaxed">
                  Usa <strong>Auditar PDF</strong> para verificar que todos los QR de un archivo funcionen antes de mandar a imprenta, o abre un proyecto guardado (<code>.qrproj</code>).
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <div className="flex justify-end">
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<HelpOutlineIcon fontSize="small" />}
            onClick={() => setShowGuide(true)}
            className="!rounded-full !border-divider !bg-surface !text-xs"
          >
            Ver guía rápida de uso
          </Button>
        </div>
      )}

      <ViewTransitionStage name="workspace-stage" className="flex flex-col gap-5">
        <EmptyState.Root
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
          className={draggingProject ? "border-primary bg-primary/[0.03]" : ""}
        >
          <EmptyState.Visual>
            <QrCode2Icon sx={{ fontSize: 32 }} />
          </EmptyState.Visual>

          <EmptyState.Header>
            <EmptyState.Title>{hasProject ? name || "Proyecto en curso" : "Generador de placas QR"}</EmptyState.Title>
            <EmptyState.Description>
              {hasProject
                ? `${counts.total} ${counts.total === 1 ? "pieza" : "piezas"} · ${counts.withQr} con QR · ${counts.needQr} necesitan QR${
                    counts.withErrors > 0 ? ` · ${counts.withErrors} con errores` : ""
                  }`
                : "Crea placas de mesa listas para imprenta paso a paso, o elige una herramienta rápida abajo."}
            </EmptyState.Description>
          </EmptyState.Header>

          <EmptyState.Benefits>
            <EmptyState.BenefitItem>Placa vectorial 70 × 70 mm</EmptyState.BenefitItem>
            <EmptyState.BenefitItem>Fuentes en contornos</EmptyState.BenefitItem>
            <EmptyState.BenefitItem>Link corto editable</EmptyState.BenefitItem>
          </EmptyState.Benefits>

          <EmptyState.PrimaryAction>
            {hasProject ? (
              <Button component={Link} href={"/editor" as Route} variant="contained" size="large" endIcon={<ArrowForwardIcon />}>
                Continuar
              </Button>
            ) : (
              <Button
                component={Link}
                href={"/editor" as Route}
                variant="contained"
                size="large"
                onClick={() => patchSession(runtime.session, { autoOpenNewPiece: true })}
              >
                + Nueva pieza
              </Button>
            )}
          </EmptyState.PrimaryAction>

          {hasProject && (
            <EmptyState.SecondaryActions label="Ir directo al paso:">
              {STEPS.map((step, idx) => (
                <Button key={step.id} component={Link} href={step.href} variant="outlined" color="inherit">
                  {idx + 1}. {step.label}
                </Button>
              ))}
            </EmptyState.SecondaryActions>
          )}

          <EmptyState.SecondaryActions label={hasProject ? "Otras acciones:" : "O elige otra forma de empezar:"}>
            {hasProject && (
              <Button
                component={Link}
                href={"/editor" as Route}
                variant="outlined"
                onClick={() => patchSession(runtime.session, { autoOpenNewPiece: true })}
              >
                + Nueva pieza
              </Button>
            )}
            <Button component={Link} href={"/generator" as Route} variant="outlined" startIcon={<AutoAwesomeOutlinedIcon />}>
              Crear QR Rápido
            </Button>
            <Button component={Link} href={"/import" as Route} variant="outlined" startIcon={<UploadFileIcon />}>
              Importar Excel
            </Button>
            <Button component={Link} href={"/projects" as Route} variant="outlined" startIcon={<FolderOpenIcon />}>
              Proyectos guardados
            </Button>
            <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => fileInput.current?.click()} disabled={readOnly}>
              Abrir archivo .qrproj
            </Button>
            <Button component={Link} href={"/audit" as Route} variant="outlined" startIcon={<FactCheckOutlinedIcon />}>
              Auditar QRs de un PDF
            </Button>
            {hasProject && (
              <>
                <Button variant="outlined" color="inherit" startIcon={<SaveAltIcon />} onClick={() => actions.saveProjectFile()}>
                  Guardar (.qrproj)
                </Button>
                <Button variant="outlined" color="inherit" startIcon={<NoteAddOutlinedIcon />} onClick={() => setConfirmStartOver(true)} disabled={readOnly}>
                  + Nuevo proyecto
                </Button>
              </>
            )}
          </EmptyState.SecondaryActions>
        </EmptyState.Root>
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
