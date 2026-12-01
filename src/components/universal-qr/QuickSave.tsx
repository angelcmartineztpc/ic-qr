"use client";

import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Link from "next/link";
import { useState } from "react";

import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useNotify } from "@/components/ui/NotificationsProvider";
import { ApiError } from "@/lib/app/api-client";
import { newRecordId } from "@/lib/ids";
import { saveProject } from "@/lib/projects/client";
import { buildQuickFile } from "@/lib/projects/quick";
import type { QuickProjectFile } from "@/schemas/quick-project";

/** Lo que se sabe del QR rápido guardado en Proyectos; `null` mientras no se ha guardado. */
export interface QuickSaved {
  id: string;
  revision: number;
  name: string;
}

interface Props {
  data: QuickProjectFile["quick"]["data"];
  style: QuickProjectFile["quick"]["style"];
  saved: QuickSaved | null;
  onSaved: (saved: QuickSaved) => void;
}

/** «Guardar en Proyectos»: la primera vez crea la entrada; después la actualiza, sin pisar a quien guardó antes. */
export function QuickSave({ data, style, saved, onSaved }: Props) {
  const notify = useNotify();
  const confirm = useConfirm();
  const [name, setName] = useState(saved?.name ?? "");
  const [busy, setBusy] = useState(false);
  // Al abrir uno guardado, el nombre llega después de montar: se toma una sola vez.
  const [seen, setSeen] = useState(saved?.id ?? null);
  if (saved && saved.id !== seen) {
    setSeen(saved.id);
    setName(saved.name);
  }

  const save = async () => {
    const clean = name.trim();
    if (!clean || busy) return;
    setBusy(true);
    const id = saved?.id ?? newRecordId();
    const file = buildQuickFile({ id, name: clean, data, style });
    try {
      let summary;
      try {
        summary = await saveProject(id, file, saved ? { rev: saved.revision } : {});
      } catch (error) {
        if (!(error instanceof ApiError && error.code === "CONFLICT")) throw error;
        const overwrite = await confirm({
          title: "Otra persona guardó este QR",
          message: "Después de que lo abriste, alguien guardó cambios en este mismo QR. Si sigues, su versión se reemplaza por la tuya.",
          confirmLabel: "Reemplazar con la mía",
          cancelLabel: "Cancelar",
          destructive: true,
        });
        if (!overwrite) return;
        summary = await saveProject(id, file, { overwrite: true });
      }
      onSaved({ id: summary.id, revision: summary.revision, name: summary.name });
      notify({ message: `«${summary.name}» guardado en Proyectos`, severity: "success", group: "persistence" });
    } catch (error) {
      notify({ message: error instanceof ApiError ? error.message : "No se pudo guardar. Inténtalo de nuevo.", severity: "error", group: "persistence" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-2.5 border-t border-divider pt-4">
      <TextField
        size="small"
        label="Nombre en Proyectos"
        name="quick-name"
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 200 } }}
        helperText={saved ? "Se actualiza el QR guardado." : "Lo verás en Proyectos junto a tus piezas."}
      />
      <Button variant="outlined" color="inherit" startIcon={<SaveOutlinedIcon />} onClick={() => void save()} disabled={!name.trim() || busy} className="!rounded-full !py-2.5 !font-semibold">
        {saved ? "Guardar cambios" : "Guardar en Proyectos"}
      </Button>
      {saved ? (
        <Button component={Link} href="/projects" variant="text" size="small" startIcon={<FolderOpenIcon fontSize="small" />} className="!self-center !rounded-full">
          Ver en Proyectos
        </Button>
      ) : null}
    </div>
  );
}
