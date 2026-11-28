import { AuditScreen } from "@/components/qr-produccion/audit/AuditScreen";
import { AppShell, NavButton } from "@/components/qr-produccion/layout/AppShell";
import { PageHeader } from "@/components/qr-produccion/layout/PageHeader";

export function Auditar() {
  return (
    <AppShell>
      <PageHeader
        title="Auditar QRs desde PDF"
        description="Sube el PDF de tus piezas y comprobamos que cada QR se lea y abra la página correcta. Tu PDF no sale de este equipo."
        actions={
          <NavButton href="/qr-produccion" variant="text">
            ← Volver al inicio
          </NavButton>
        }
      />
      <AuditScreen />
    </AppShell>
  );
}
