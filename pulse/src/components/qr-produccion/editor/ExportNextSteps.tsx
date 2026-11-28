import { CircleCheck, FolderOpen, Pencil, Plus, Save, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton } from "@/components/qr-produccion/ui";
import { isDirty, orderedRecords } from "@/services/qr-produccion/state/project";
import { useProject, useSession } from "@/services/qr-produccion/state/StoreProvider";

import { StartOverDialog } from "@/components/qr-produccion/records/StartOverDialog";
import { useBuilderActions } from "@/components/qr-produccion/records/useBuilderActions";

import styles from "./ExportNextSteps.module.css";

/**
 * Cierre del flujo: al terminar una exportación ofrece qué hacer después (guardar, empezar de nuevo, volver o ir a Proyectos).
 * Un solo CTA primario: «Guardar proyecto» mientras haya cambios sin descargar; después, «Empezar un proyecto nuevo».
 */
export function ExportNextSteps() {
  const actions = useBuilderActions();
  const navigate = useNavigate();
  const phase = useSession((s) => s.generation.phase);
  const name = useProject((p) => p.name);
  const count = useProject((p) => orderedRecords(p).length);
  const dirty = useProject((p) => isDirty(p));
  const [open, setOpen] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const previous = useRef(phase);
  const titleId = useId();

  // Solo al terminar una exportación en esta pantalla, no al volver a ella con un resultado viejo.
  useEffect(() => {
    if (phase === "done" && previous.current !== "done") setOpen(true);
    previous.current = phase;
  }, [phase]);

  if (phase !== "done") return null;

  const close = () => setOpen(false);
  const startNew = async () => {
    setConfirmNew(false);
    setOpen(false);
    if (await actions.newProject({ confirmed: true })) navigate("/qr-produccion");
  };
  const requestNew = () => (dirty ? setConfirmNew(true) : void startNew());

  const save = (
    <Button variant={dirty ? "contained" : "outlined"} color={dirty ? "primary" : "inherit"} startIcon={<Save size={18} />} onClick={() => actions.saveProjectFile()} data-testid="next-save">
      Guardar proyecto (.qrproj)
    </Button>
  );
  const fresh = (
    <Button variant={dirty ? "outlined" : "contained"} color={dirty ? "inherit" : "primary"} startIcon={<Plus size={18} />} onClick={requestNew} data-testid="next-new">
      Empezar un proyecto nuevo
    </Button>
  );

  return (
    <>
      <section aria-label="Siguiente paso" data-testid="next-steps" className={styles.banner}>
        <p className={styles.bannerText}>
          <CircleCheck size={18} aria-hidden="true" className={styles.success} />
          Flujo completado. ¿Qué sigue?
        </p>
        <Button variant="outlined" color="inherit" onClick={() => setOpen(true)} data-testid="next-open">
          Ver opciones
        </Button>
      </section>

      <Dialog open={open} onClose={close} maxWidth="xs" fullWidth aria-labelledby={titleId}>
        <div className={styles.header}>
          <DialogTitle id={titleId} className={styles.title}>
            <CircleCheck size={20} aria-hidden="true" className={styles.success} />
            Exportación completada
          </DialogTitle>
          <IconButton aria-label="Cerrar" size="small" onClick={close}>
            <X size={18} />
          </IconButton>
        </div>
        <DialogContent className={styles.body}>
          <p className={styles.text}>
            {dirty ? "Guarda el proyecto para poder retomarlo después, o elige cómo continuar." : "Tu proyecto está respaldado. Elige cómo continuar."}
          </p>
          <div className={styles.choices}>
            {dirty ? save : fresh}
            {dirty ? fresh : save}
          </div>
        </DialogContent>
        <DialogActions className={styles.footer}>
          <Button to="/qr-produccion" color="inherit" size="small" startIcon={<Pencil size={16} />} onClick={close} data-testid="next-editor">
            Volver al Editor
          </Button>
          <Button to="/qr-produccion/proyectos" color="inherit" size="small" startIcon={<FolderOpen size={16} />} onClick={close} data-testid="next-projects">
            Ir a Proyectos
          </Button>
        </DialogActions>
      </Dialog>

      <StartOverDialog open={confirmNew} projectName={name} pieceCount={count} onClose={() => setConfirmNew(false)} onSaveBackup={() => actions.saveProjectFile()} onConfirm={() => void startNew()} />
    </>
  );
}
