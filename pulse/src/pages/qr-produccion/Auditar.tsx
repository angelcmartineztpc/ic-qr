import { AuditScreen } from "@/components/qr-produccion/audit/AuditScreen";
import { AppShell, NavButton } from "@/components/qr-produccion/layout/AppShell";
import { PageHeader } from "@/components/qr-produccion/layout/PageHeader";

export function Auditar() {
  return (
    <AppShell>
      <PageHeader
        title="Auditar QRs"
        description="Sube el PDF de tus piezas, o PDF e imágenes de cualquier QR existente, y comprobamos que cada QR se lea y abra la página correcta. Tus archivos no salen de este equipo."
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
