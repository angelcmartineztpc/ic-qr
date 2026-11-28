"use client";

import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import { useId, useState } from "react";

const MAX = 200;

interface Props {
  /** Nombre actual; null = cerrado. */
  name: string | null;
  busy: boolean;
  onClose(): void;
  onSave(name: string): void;
}

export function RenameDialog({ name, busy, onClose, onSave }: Props) {
  const id = useId();
  return (
    <Dialog open={name !== null} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby={`${id}-title`}>
      {name !== null ? <Body id={id} initial={name} busy={busy} onClose={onClose} onSave={onSave} /> : null}
    </Dialog>
  );
}

function Body({ id, initial, busy, onClose, onSave }: { id: string; initial: string; busy: boolean; onClose(): void; onSave(name: string): void }) {
  const [value, setValue] = useState(initial);
  const trimmed = value.trim();
  const valid = trimmed !== "" && trimmed.length <= MAX;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && trimmed !== initial.trim() && !busy) onSave(trimmed);
      }}
    >
      <DialogTitle id={`${id}-title`}>Renombrar proyecto</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          margin="dense"
          label="Nombre del proyecto"
          name="nombre"
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={!valid}
          helperText={valid ? "El cambio lo ve todo el equipo." : trimmed === "" ? "Escribe un nombre" : `Máximo ${MAX} caracteres`}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button type="submit" variant="contained" disabled={!valid || trimmed === initial.trim() || busy}>
          {busy ? "Guardando…" : "Guardar nombre"}
        </Button>
      </DialogActions>
    </form>
  );
}
