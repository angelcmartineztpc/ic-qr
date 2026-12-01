import { DashboardPanel } from "@/components/records/DashboardPanel";
import { AppShell } from "@/components/ui/AppShell";
import { StepHeader } from "@/components/ui/StepHeader";

export default function DashboardPage() {
  return (
    <AppShell>
      <StepHeader
        title="Generador de códigos QR"
        description="Placas de mesa, QR sueltos, lotes desde Excel y auditoría de QR. Elige por dónde empezar."
      />
      <DashboardPanel />
    </AppShell>
  );
}
