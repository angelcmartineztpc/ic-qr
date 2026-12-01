import { AppShell } from "@/components/qr-produccion/layout/AppShell";
import { StepHeader } from "@/components/qr-produccion/layout/StepHeader";
import { LinearProgress } from "@/components/qr-produccion/ui";
import { UniversalGeneratorScreen } from "@/components/qr-produccion/universal-qr/UniversalGeneratorScreen";
import { useQuickProject } from "@/components/qr-produccion/universal-qr/useQuickProject";

export function Generador() {
  const saver = useQuickProject();
  return (
    <AppShell>
      <StepHeader title="Crear QR rápido" description="Elige para qué lo necesitas, llena tus datos, descarga tu código o guárdalo en Proyectos para retomarlo después." />
      {saver.loading ? <LinearProgress aria-label="Abriendo el QR guardado" /> : <UniversalGeneratorScreen key={saver.initial ? "abierto" : "nuevo"} saver={saver} />}
    </AppShell>
  );
}
