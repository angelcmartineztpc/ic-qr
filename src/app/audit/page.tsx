import type { Metadata } from "next";

import { AuditScreen } from "@/components/audit/AuditScreen";
import { AppShell, NavButton } from "@/components/ui/AppShell";
import { StepHeader } from "@/components/ui/StepHeader";

export const metadata: Metadata = { title: "Auditar QRs" };

export default function AuditPage() {
  return (
    <AppShell>
      <StepHeader
        title="Auditar QRs"
        description="Sube el PDF de tus piezas, o PDF e imágenes de cualquier QR existente, y comprobamos que cada QR se lea y abra la página correcta. Tus archivos no salen de este equipo."
        actions={
          <NavButton href="/" variant="text">
            ← Volver al inicio
          </NavButton>
        }
      />
      <AuditScreen />
    </AppShell>
  );
}
