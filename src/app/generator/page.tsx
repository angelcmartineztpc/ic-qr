import type { Metadata } from "next";
import { Suspense } from "react";

import { UniversalGeneratorScreen } from "@/components/universal-qr/UniversalGeneratorScreen";
import { AppShell, NavButton } from "@/components/ui/AppShell";
import { StepHeader } from "@/components/ui/StepHeader";

export const metadata: Metadata = { title: "Crear QR rápido" };

export default function UniversalGeneratorPage() {
  return (
    <AppShell>
      <StepHeader
        title="Crear QR rápido"
        description="Elige para qué lo necesitas, llena tus datos y descarga tu código listo para usar en digital o impreso."
        actions={
          <NavButton href="/" variant="text">
            ← Volver al inicio
          </NavButton>
        }
      />
      <Suspense>
        <UniversalGeneratorScreen />
      </Suspense>
    </AppShell>
  );
}
