import { FilePlus, Save } from "lucide-react";
import { useId } from "react";

import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from "@/components/qr-produccion/ui";

import styles from "./StartOverDialog.module.css";

export interface StartOverDialogProps {
  open: boolean;
  projectName: string;
  pieceCount: number;
  onClose(): void;
  onSaveBackup(): void;
  onConfirm(): void;
}

/**
 * Confirmación de «Empezar de nuevo / Nuevo proyecto»: dice qué pasa con el proyecto actual en el navegador
 * y ofrece guardar un respaldo `.qrproj` antes de limpiar.
 */
export function StartOverDialog({ open, projectName, pieceCount, onClose, onSaveBackup, onConfirm }: StartOverDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const displayTitle = projectName.trim() ? `«${projectName.trim()}»` : "actual";
  const countLabel = `${pieceCount} ${pieceCount === 1 ? "pieza" : "piezas"}`;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby={titleId} aria-describedby={descriptionId}>
      <DialogTitle id={titleId} className={styles.title}>
        <FilePlus size={20} aria-hidden="true" className={styles.icon} />
        ¿Empezar un proyecto desde cero?
      </DialogTitle>
      <DialogContent className={styles.body}>
        <DialogContentText id={descriptionId} className={styles.text}>
          El proyecto {displayTitle} ({countLabel}) se borrará de este navegador para iniciar un lote nuevo en blanco.
        </DialogContentText>
        <div className={styles.callout}>
          <span className={styles.calloutTitle}>¿Quieres conservar una copia antes de reiniciar?</span>
          <span className={styles.calloutText}>
            El proyecto actual no se guarda como borrador al empezar de cero, pero puedes descargarlo como archivo <code className={styles.code}>.qrproj.json</code> para volver a abrirlo cuando quieras.
          </span>
          <div>
            <Button size="small" variant="outlined" color="inherit" startIcon={<Save size={16} />} onClick={onSaveBackup}>
              Guardar respaldo (.qrproj)
            </Button>
          </div>
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit" variant="outlined" autoFocus>
          Cancelar
        </Button>
        <Button onClick={onConfirm} variant="contained">
          Sí, empezar de nuevo
        </Button>
      </DialogActions>
    </Dialog>
  );
}
