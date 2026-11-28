import { useId, useState } from "react";

import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from "@/components/qr-produccion/ui";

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
    <Dialog open={name !== null} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby={`${id}-title`}>
      <RenameBody id={id} initial={name ?? ""} busy={busy} onClose={onClose} onSave={onSave} />
    </Dialog>
  );
}

function RenameBody({ id, initial, busy, onClose, onSave }: { id: string; initial: string; busy: boolean; onClose(): void; onSave(name: string): void }) {
  const [value, setValue] = useState(initial);
  const trimmed = value.trim();
  const valid = trimmed !== "" && trimmed.length <= MAX;
  const unchanged = trimmed === initial.trim();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !unchanged && !busy) onSave(trimmed);
      }}
    >
      <DialogTitle id={`${id}-title`}>Renombrar proyecto</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          label="Nombre del proyecto"
          name="nombre"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={!valid}
          helperText={valid ? " " : trimmed === "" ? "Escribe un nombre" : `Máximo ${MAX} caracteres`}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button type="submit" variant="contained" loading={busy} disabled={!valid || unchanged}>
          Guardar nombre
        </Button>
      </DialogActions>
    </form>
  );
}
