import { ProjectManager } from "@/components/qr-produccion/projects/ProjectManager";
import { AppShell, NavButton } from "@/components/qr-produccion/layout/AppShell";
import { PageHeader } from "@/components/qr-produccion/layout/PageHeader";

export function Proyectos() {
  return (
    <AppShell wide>
      <PageHeader
        title="Proyectos"
        description="Tus proyectos y los del equipo, en un solo lugar. Ábrelos con un clic o arrastra un archivo .qrproj a esta página."
        actions={
          <NavButton href="/qr-produccion" variant="text">
            ← Volver al proyecto actual
          </NavButton>
        }
      />
      <ProjectManager />
    </AppShell>
  );
}
