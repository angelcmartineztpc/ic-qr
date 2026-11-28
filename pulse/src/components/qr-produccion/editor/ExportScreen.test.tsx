// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { addRecord, createEmptyProject, markSaved } from "@/services/qr-produccion/state/project";
import { useRuntime } from "@/services/qr-produccion/state/StoreProvider";
import { patchSession } from "@/services/qr-produccion/state/stores";

import { draft, NOW } from "@/services/qr-produccion/test-helpers/records";
import { heldLocks, renderApp } from "@/services/qr-produccion/test-helpers/render-app";
import { ExportScreen } from "./ExportScreen";

function FinishExport() {
  const runtime = useRuntime();
  return <button onClick={() => patchSession(runtime.session, { generation: { phase: "done", done: 1, total: 1, bytes: 0, size: 0, result: { pieces: 1, pages: 1, warnings: 0, zip: null } } })}>fin</button>;
}

/** jsdom no implementa el Escape del <dialog> nativo: se dispara el `cancel` que el navegador emite al pulsarlo. */
const pressEscape = (dialog: HTMLElement) => fireEvent(dialog, new Event("cancel", { cancelable: true }));

const MENU = "https://menu.example.com/tropical";
function seeded(count: number) {
  let project = createEmptyProject(NOW, { id: "p1", name: "Tropical" });
  for (let i = 1; i <= count; i++) project = addRecord(project, draft({ mesa: `M${i}`, menuUrl: `${MENU}?m=${i}` }), NOW, { id: `r${i}` }).state;
  return markSaved(project, NOW);
}

describe("paso 3: exportar", () => {
  it("sin piezas ofrece volver al primer paso", async () => {
    renderApp(<ExportScreen />);
    expect(await screen.findByRole("heading", { name: "Aún no hay piezas que exportar" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ir a las piezas" }).getAttribute("href")).toBe("/qr-produccion");
  });

  it("resume qué se exporta, muestra el resultado de packGrid en vivo y las hojas", async () => {
    renderApp(<ExportScreen />, { initialProject: seeded(8) });
    expect((await screen.findByTestId("export-summary")).textContent).toContain("8 piezas");
    expect(screen.getByTestId("export-summary").textContent).toContain("8 (se generan al descargar)");
    // 70 mm en A4: 2 × 3 = 6 por página → 8 piezas = 2 páginas.
    expect(screen.getByTestId("packing-result").textContent).toBe("6 por página · 2 páginas");
    expect(screen.getByTestId("pdf-preview")).toBeTruthy();
    expect((screen.getByTestId("download-pdf") as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByRole("link", { name: "Diseño" }).getAttribute("href")).toBe("/qr-produccion/diseno");
  });

  it("la hoja no cabe → error claro; el nombre del archivo muestra el predeterminado y el que se escribe", async () => {
    const user = userEvent.setup();
    renderApp(<ExportScreen />, { initialProject: seeded(2) });
    const name = await screen.findByLabelText("Nombre del archivo");
    expect(name.getAttribute("placeholder")).toMatch(/^qr-production-\d{4}-\d{2}-\d{2}-\d{4}$/);
    await user.type(name, "Mesas LBLC");
    expect(screen.getByText("Se descargará como Mesas LBLC.pdf")).toBeTruthy();

    await user.selectOptions(screen.getByRole("combobox", { name: "Página" }), "Personalizada");
    const widthField = await screen.findByLabelText("Ancho de página");
    await user.clear(widthField);
    await user.type(widthField, "60{Enter}");
    await waitFor(() => expect(screen.getByTestId("packing-result").textContent).toContain("no cabe"));
  });

  it("el formato ZIP añade la opción de nombre de cada SVG", async () => {
    const user = userEvent.setup();
    renderApp(<ExportScreen />, { initialProject: seeded(3) });
    await screen.findByTestId("export-summary");
    expect(screen.getByTestId("export-summary").textContent).toContain("3 piezas");
    await user.click(screen.getByLabelText("También un ZIP con un SVG por pieza"));
    expect(screen.getByLabelText("Nombre de cada SVG")).toBeTruthy();
  });

  it("en solo lectura no se puede descargar", async () => {
    renderApp(<ExportScreen />, { initialProject: seeded(1), locks: heldLocks });
    expect((await screen.findAllByText(/solo lectura/)).length).toBeGreaterThan(0);
    expect((screen.getByTestId("download-pdf") as HTMLButtonElement).disabled).toBe(true);
  });

  it("al terminar abre el cierre del flujo; con cambios sin descargar pide confirmar antes de empezar de nuevo", async () => {
    const user = userEvent.setup();
    const dirty = addRecord(seeded(2), draft({ mesa: "M9", menuUrl: `${MENU}?m=9` }), NOW, { id: "r9" }).state;
    renderApp(<><ExportScreen /><FinishExport /></>, { initialProject: dirty });
    await screen.findByTestId("export-summary");
    expect(screen.queryByTestId("next-steps")).toBeNull();
    await user.click(screen.getByText("fin"));
    const dialog = await screen.findByRole("dialog", { name: "Exportación completada" });
    expect(dialog.querySelector('[data-testid="next-editor"]')?.getAttribute("href")).toBe("/qr-produccion");
    expect(dialog.querySelector('[data-testid="next-projects"]')?.getAttribute("href")).toBe("/qr-produccion/proyectos");
    await user.click(screen.getByTestId("next-new"));
    pressEscape(await screen.findByRole("dialog", { name: "¿Empezar un proyecto desde cero?" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "¿Empezar un proyecto desde cero?" })).toBeNull());
    pressEscape(screen.getByRole("dialog", { name: "Exportación completada" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Exportación completada" })).toBeNull());
    expect(screen.getByTestId("next-steps")).toBeTruthy();
  });
});
