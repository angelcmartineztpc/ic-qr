import { CircleAlert, CircleCheck, Download, FileSearch, Upload } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from "react";

import { useNotify } from "@/components/qr-produccion/layout/NotificationsProvider";
import { Panel } from "@/components/qr-produccion/layout/Panel";
import { Alert, Button, LinearProgress } from "@/components/qr-produccion/ui";
import { ApiError } from "@/services/qr-produccion/app/api-client.ts";
import { auditImages, auditPdf, type AuditProgress } from "@/services/qr-produccion/audit/audit-client.ts";
import { PdfOpenError } from "@/services/qr-produccion/audit/load-pdf.ts";
import { STATUS_HELP, destinationOf, isHttpUrl, type AuditRow } from "@/services/qr-produccion/audit/models.ts";
import { IMAGE_ACCEPT, ImageOpenError, isImageFile } from "@/services/qr-produccion/audit/read-image-qr.ts";
import { auditCsv } from "@/services/qr-produccion/audit/report.ts";
import { saveBlob } from "@/services/qr-produccion/export/save-blob.ts";

import styles from "./AuditScreen.module.css";

type Phase = { name: "idle" } | { name: "running"; file: string; progress: AuditProgress | null } | { name: "done"; file: string; progress: AuditProgress } | { name: "error"; message: string };

const friendly = (error: unknown): string => {
  if (error instanceof PdfOpenError || error instanceof ImageOpenError) return error.message;
  if (error instanceof ApiError) return error.status === 429 ? "Hay demasiadas comprobaciones a la vez. Espera un momento e inténtalo de nuevo." : error.message;
  return "No se pudo terminar la revisión. Inténtalo de nuevo; si sigue igual, prueba con otro archivo.";
};

const PAGE_SIZE = 50;
const isBad = (r: AuditRow) => STATUS_HELP[r.status].tone === "bad";

function ResultRow({ row }: { row: AuditRow }) {
  const help = STATUS_HELP[row.status];
  const good = help.tone === "good";
  const link = row.url && isHttpUrl(row.url) ? row.finalUrl || row.url : null;
  return (
    <tr>
      <td>{row.thumb ? <img src={row.thumb} alt={`Vista de ${row.piece}`} loading="lazy" className={styles.thumb} /> : <span className={styles.thumb} aria-hidden />}</td>
      <td className={styles.piece}>{row.piece}</td>
      <td>{row.image ? "—" : row.page}</td>
      <td>
        <span className={styles.status} data-tone={help.tone}>
          {good ? <CircleCheck size={16} aria-hidden /> : <CircleAlert size={16} aria-hidden />}
          {good ? "Funciona" : help.headline}
        </span>
        {good ? null : <p className={styles.advice}>{help.advice}</p>}
      </td>
      <td className={styles.destination}>{row.url ? destinationOf(row) : "—"}</td>
      <td>
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className={styles.link}>
            Probar ↗<span className={styles.srOnly}> el enlace de {row.piece} (se abre en otra pestaña)</span>
          </a>
        ) : null}
      </td>
    </tr>
  );
}

/** Auditoría de QR de un PDF o de imágenes: el archivo se lee en el navegador y solo las direcciones viajan al servidor. */
export function AuditScreen() {
  const notify = useNotify();
  const inputId = useId();
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [over, setOver] = useState(false);
  const abort = useRef<AbortController | null>(null);

  // Al salir de la pantalla se cancela la lectura (y con ella se libera pdfjs).
  useEffect(() => () => abort.current?.abort(), []);

  const start = useCallback(
    async (files: File[]) => {
      const pdf = files.find((f) => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
      const images = files.filter(isImageFile);
      if (!pdf && images.length === 0) {
        setPhase({ name: "error", message: "Ese archivo no es un PDF ni una imagen. Sube un PDF o imágenes (PNG, JPG, WebP) con QR." });
        return;
      }
      const name = pdf ? pdf.name : images.length === 1 ? images[0]!.name : `${images.length} imágenes`;
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      setOnlyProblems(false);
      setVisible(PAGE_SIZE);
      setPhase({ name: "running", file: name, progress: null });
      try {
        const onProgress = (progress: AuditProgress) => {
          if (!controller.signal.aborted) setPhase({ name: "running", file: name, progress });
        };
        const final = pdf ? await auditPdf(pdf, controller.signal, onProgress) : await auditImages(images, controller.signal, onProgress);
        setPhase({ name: "done", file: name, progress: final });
        const { totalQr, errors } = final.summary;
        if (totalQr === 0) notify({ message: "No encontramos ningún QR.", severity: "warning" });
        else if (errors === 0) notify({ message: `Los ${totalQr} QR funcionan correctamente.`, severity: "success" });
        else notify({ message: `${errors} de ${totalQr} QR necesitan revisión.`, severity: "warning" });
      } catch (error) {
        if (controller.signal.aborted) return;
        setPhase({ name: "error", message: friendly(error) });
      }
    },
    [notify],
  );

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    const files = [...event.dataTransfer.files];
    if (files.length > 0) void start(files);
  };

  const cancel = () => {
    abort.current?.abort();
    setPhase({ name: "idle" });
  };

  if (phase.name === "idle" || phase.name === "error") {
    return (
      <div className={styles.root}>
        <div
          className={styles.dropzone}
          data-over={over}
          data-testid="audit-dropzone"
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
        >
          <span className={styles.badge} aria-hidden>
            <FileSearch size={28} />
          </span>
          <div className={styles.intro}>
            <h2 className={styles.heading}>Arrastra aquí un PDF o imágenes con QR</h2>
            <p className={styles.hint}>Sirve para tus piezas o para cualquier QR existente (PDF, captura o foto). Leemos cada QR, abrimos su enlace y te decimos cuáles funcionan y cuáles hay que corregir. Los archivos no salen de este equipo: solo se comprueban las direcciones.</p>
          </div>
          {phase.name === "error" ? (
            <Alert severity="error" className={styles.error}>
              {phase.message}
            </Alert>
          ) : null}
          <input
            id={inputId}
            type="file"
            multiple
            accept={`.pdf,application/pdf,${IMAGE_ACCEPT}`}
            className={styles.fileInput}
            data-testid="audit-input"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              if (files.length > 0) void start(files);
            }}
          />
          <label htmlFor={inputId} className={styles.pick}>
            <Upload size={18} aria-hidden />
            Elegir archivos
          </label>
        </div>
      </div>
    );
  }

  const { progress } = phase;
  const running = phase.name === "running";
  const rows = progress?.rows ?? [];
  const problems = rows.filter(isBad).length;
  // Al terminar, lo que hay que corregir va primero.
  const shown = onlyProblems ? rows.filter(isBad) : running ? rows : [...rows].sort((a, b) => Number(isBad(b)) - Number(isBad(a)));

  const download = () => {
    if (phase.name !== "done") return;
    saveBlob(`${phase.file.replace(/\.\w+$/, "")}-auditoria-qr.csv`, new Blob([auditCsv(phase.progress.rows)], { type: "text/csv;charset=utf-8" }));
  };

  return (
    <div className={styles.root}>
      <Panel
        title={phase.file}
        actions={
          running ? (
            <Button variant="outlined" color="inherit" size="small" onClick={cancel}>
              Cancelar
            </Button>
          ) : (
            <>
              <Button variant="outlined" color="inherit" size="small" startIcon={<Download size={18} aria-hidden />} onClick={download}>
                Descargar informe (.csv)
              </Button>
              <Button variant="contained" size="small" onClick={() => setPhase({ name: "idle" })}>
                Auditar otros archivos
              </Button>
            </>
          )
        }
      >
        <div className={styles.progress}>
          <LinearProgress variant={progress ? "determinate" : "indeterminate"} value={progress ? (progress.done / Math.max(1, progress.total)) * 100 : 0} aria-label="Avance de la revisión" />
          <p className={styles.progressText} aria-live="polite">
            {running ? (progress ? `Revisando… ${progress.done} de ${progress.total}` : "Abriendo el archivo…") : `Revisión terminada · ${progress?.total ?? 0} ${progress?.total === 1 ? "página o imagen" : "páginas o imágenes"}`}
          </p>
        </div>

        {progress ? (
          <dl className={styles.tiles}>
            <div className={styles.tile}>
              <dt>QR revisados</dt>
              <dd>{progress.summary.totalQr}</dd>
            </div>
            <div className={styles.tile} data-tone="good">
              <dt>Funcionan</dt>
              <dd>{progress.summary.ok}</dd>
            </div>
            <div className={styles.tile} data-tone={progress.summary.errors > 0 ? "bad" : undefined}>
              <dt>Necesitan revisión</dt>
              <dd>{progress.summary.errors}</dd>
            </div>
            <div className={styles.tile}>
              <dt>Sin QR</dt>
              <dd>{rows.filter((r) => r.status === "no_qr").length}</dd>
            </div>
          </dl>
        ) : null}

        {rows.length > 0 ? (
          <>
            <div className={styles.filters} role="group" aria-label="Filtrar resultados">
              {[
                { label: `Todos (${rows.length})`, value: false },
                { label: `Con problemas (${problems})`, value: true },
              ].map((f) => (
                <Button
                  key={String(f.value)}
                  size="small"
                  variant={onlyProblems === f.value ? "contained" : "outlined"}
                  color={onlyProblems === f.value ? "primary" : "inherit"}
                  aria-pressed={onlyProblems === f.value}
                  onClick={() => {
                    setOnlyProblems(f.value);
                    setVisible(PAGE_SIZE);
                  }}
                >
                  {f.label}
                </Button>
              ))}
            </div>
            {shown.length === 0 ? (
              <p className={styles.empty}>No hay QR con problemas.</p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <caption className={styles.srOnly}>Resultado de cada QR</caption>
                  <thead>
                    <tr>
                      <th scope="col">Vista</th>
                      <th scope="col">Pieza</th>
                      <th scope="col">Página</th>
                      <th scope="col">Resultado</th>
                      <th scope="col">Destino</th>
                      <th scope="col">
                        <span className={styles.srOnly}>Enlace</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.slice(0, visible).map((row, i) => (
                      <ResultRow key={`${row.page}-${row.url}-${i}`} row={row} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {shown.length > visible ? (
              <Button variant="outlined" color="inherit" className={styles.more} onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                Ver más ({shown.length - visible} restantes)
              </Button>
            ) : null}
          </>
        ) : running ? null : (
          <p className={styles.empty}>El PDF no tiene páginas.</p>
        )}
      </Panel>
    </div>
  );
}
