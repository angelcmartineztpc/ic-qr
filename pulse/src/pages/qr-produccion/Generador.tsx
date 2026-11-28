import { AppShell } from "@/components/qr-produccion/layout/AppShell";
import { StepHeader } from "@/components/qr-produccion/layout/StepHeader";
import { UniversalGeneratorScreen } from "@/components/qr-produccion/universal-qr/UniversalGeneratorScreen";

export function Generador() {
  return (
    <AppShell>
      <StepHeader title="Crear QR rápido" description="Elige para qué lo necesitas, llena tus datos y descarga tu código listo para usar en digital o impreso." />
      <UniversalGeneratorScreen />
    </AppShell>
  );
}
