import type { Metadata } from "next";

import { ProjectManager } from "@/components/projects/ProjectManager";
import { AppShell, NavButton } from "@/components/ui/AppShell";
import { StepHeader } from "@/components/ui/StepHeader";

export const metadata: Metadata = { title: "Proyectos guardados" };

export default function ProjectsPage() {
  return (
    <AppShell>
      <StepHeader
        title="Proyectos guardados"
        description="Son del equipo: cualquiera puede abrirlos, renombrarlos o eliminarlos. Arrastra un .qrproj aquí para abrirlo."
        actions={
          <NavButton href="/" variant="text">
            ← Volver al inicio
          </NavButton>
        }
      />
      <ProjectManager />
    </AppShell>
  );
}
