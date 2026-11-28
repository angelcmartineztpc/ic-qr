// ARNÉS: stub de PULSE, no fusionar
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, type ComponentType } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";

import ProtectedRoute from "@/components/ProtectedRoute";
import { ConfirmProvider } from "@/components/qr-produccion/layout/ConfirmDialog";
import { NotificationsProvider } from "@/components/qr-produccion/layout/NotificationsProvider";
import { AuthProvider } from "@/context/AuthContext";
import { StoreProvider } from "@/services/qr-produccion/state/StoreProvider";

// Stub del `lazyNamed` de PULSE: páginas con export con nombre (guía §5.2).
function lazyNamed<M extends Record<string, unknown>, K extends keyof M>(load: () => Promise<M>, name: K) {
  return lazy(async () => ({ default: (await load())[name] as ComponentType }));
}

const Piezas = lazyNamed(() => import("@/pages/qr-produccion/Piezas"), "Piezas");
const EstiloQr = lazyNamed(() => import("@/pages/qr-produccion/EstiloQr"), "EstiloQr");
const Diseno = lazyNamed(() => import("@/pages/qr-produccion/Diseno"), "Diseno");
const Exportar = lazyNamed(() => import("@/pages/qr-produccion/Exportar"), "Exportar");
const Importar = lazyNamed(() => import("@/pages/qr-produccion/Importar"), "Importar");
const Proyectos = lazyNamed(() => import("@/pages/qr-produccion/Proyectos"), "Proyectos");
const Generador = lazyNamed(() => import("@/pages/qr-produccion/Generador"), "Generador");
const Auditar = lazyNamed(() => import("@/pages/qr-produccion/Auditar"), "Auditar");

const queryClient = new QueryClient();
const ROLES = ["QR Producción" as const];

function guarded(el: React.ReactNode) {
  return <ProtectedRoute allowedRoles={ROLES}>{el}</ProtectedRoute>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <NotificationsProvider>
            <ConfirmProvider>
              <StoreProvider>
                <Suspense fallback={null}>
                  <Routes>
                    <Route path="/" element={guarded(<Piezas />)} />
                    <Route path="/qr-produccion" element={guarded(<Piezas />)} />
                    <Route path="/qr-produccion/proyectos" element={guarded(<Proyectos />)} />
                    <Route path="/qr-produccion/generador" element={guarded(<Generador />)} />
                    <Route path="/qr-produccion/auditar" element={guarded(<Auditar />)} />
                    <Route path="/qr-produccion/importar" element={guarded(<Importar />)} />
                    <Route path="/qr-produccion/estilo" element={guarded(<EstiloQr />)} />
                    <Route path="/qr-produccion/diseno" element={guarded(<Diseno />)} />
                    <Route path="/qr-produccion/exportar" element={guarded(<Exportar />)} />
                  </Routes>
                </Suspense>
              </StoreProvider>
            </ConfirmProvider>
          </NotificationsProvider>
        </BrowserRouter>
        <Toaster richColors />
      </AuthProvider>
    </QueryClientProvider>
  );
}
