import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NotificationsProvider, useNotify, type NotifyOptions } from "./NotificationsProvider";

type Notify = (options: NotifyOptions) => void;

function Capture({ onReady }: { onReady: (notify: Notify) => void }) {
  const notify = useNotify();
  useEffect(() => {
    onReady(notify);
  }, [onReady, notify]);
  return null;
}

function setup() {
  const holder: { notify?: Notify } = {};
  render(
    <NotificationsProvider>
      <Capture
        onReady={(notify) => {
          holder.notify = notify;
        }}
      />
    </NotificationsProvider>,
  );
  return (options: NotifyOptions) => act(() => holder.notify?.(options));
}

afterEach(() => vi.useRealTimers());

describe("NotificationsProvider", () => {
  it("muestra la notificación con su severidad", async () => {
    const send = setup();
    send({ message: "Excel importado: 240 piezas válidas", severity: "success" });
    expect(await screen.findByText("Excel importado: 240 piezas válidas")).toBeTruthy();
  });

  it("una notificación del mismo grupo reemplaza a la visible", async () => {
    const send = setup();
    send({ message: "PDF generado", severity: "success", group: "export" });
    await screen.findByText("PDF generado");
    send({ message: "Descarga iniciada", group: "export" });
    expect(await screen.findByText("Descarga iniciada")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("PDF generado")).toBeNull());
  });

  it("encola notificaciones de otros grupos sin perderlas", async () => {
    const send = setup();
    send({ message: "Error de almacenamiento", severity: "error", group: "qr-batch" });
    send({ message: "Pieza eliminada", group: "records" });
    await screen.findByText("Error de almacenamiento");
    expect(screen.queryByText("Pieza eliminada")).toBeNull();

    act(() => screen.getByRole("button", { name: /close|cerrar/i }).click());
    expect(await screen.findByText("Pieza eliminada")).toBeTruthy();
  });

  it("un error toma el sitio de un aviso pasajero (éxito/info) sin esperar a que se oculte", async () => {
    const send = setup();
    send({ message: "2 QR generados", severity: "success", group: "qr-batch" });
    await screen.findByText("2 QR generados");
    send({ message: "No se pudo conectar", severity: "error", group: "export" });
    expect(await screen.findByText("No se pudo conectar")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("2 QR generados")).toBeNull());
  });

  it("un aviso o un error visibles no se pisan: el siguiente espera en cola", async () => {
    const send = setup();
    send({ message: "Revisa el QR", severity: "warning", group: "qr-batch" });
    await screen.findByText("Revisa el QR");
    send({ message: "Otro aviso", severity: "success", group: "records" });
    expect(screen.queryByText("Otro aviso")).toBeNull();
    expect(screen.getByText("Revisa el QR")).toBeTruthy();
  });
  it("un aviso con durationMs permanece visible ese tiempo y no solo los 4 s del éxito", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const send = setup();
    send({ message: "Proyecto eliminado", severity: "success", durationMs: 8000 });
    await screen.findByText("Proyecto eliminado");
    await act(async () => void vi.advanceTimersByTime(5000));
    expect(screen.getByText("Proyecto eliminado")).toBeTruthy();
    await act(async () => void vi.advanceTimersByTime(4000));
    await waitFor(() => expect(screen.queryByText("Proyecto eliminado")).toBeNull());
  });

  it("un aviso con acción no se cede a uno pasajero: el botón sigue disponible", async () => {
    const send = setup();
    send({ message: "Proyecto eliminado", severity: "success", action: { label: "Deshacer", onClick: () => undefined } });
    await screen.findByText("Proyecto eliminado");
    send({ message: "Otra cosa", severity: "info" });
    expect(screen.getByRole("button", { name: "Deshacer" })).toBeTruthy();
    expect(screen.queryByText("Otra cosa")).toBeNull();
  });

  it("si la acción lanza otro aviso, ese aviso se muestra (no se cierra con el anterior)", async () => {
    let notify: Notify | undefined;
    render(
      <NotificationsProvider>
        <Capture onReady={(n) => (notify = n)} />
      </NotificationsProvider>,
    );
    act(() => notify?.({ message: "Proyecto eliminado", severity: "success", action: { label: "Deshacer", onClick: () => notify?.({ message: "Proyecto restaurado", severity: "info" }) } }));
    fireEvent.click(await screen.findByRole("button", { name: "Deshacer" }));
    expect(await screen.findByText("Proyecto restaurado")).toBeTruthy();
  });
});
