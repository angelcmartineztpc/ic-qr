// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { functionUrl } from "@/services/qr-produccion/app/api-client";

import { UniversalGeneratorScreen } from "./UniversalGeneratorScreen";

const renderScreen = () => render(<MemoryRouter><UniversalGeneratorScreen /></MemoryRouter>);
const preview = () => decodeURIComponent((screen.getByTestId("universal-qr-preview") as HTMLImageElement).src);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("generador universal de QR", () => {
  it("parte de una página web y muestra el QR como imagen (nunca SVG inyectado en el DOM)", () => {
    const { container } = renderScreen();
    expect(screen.getByRole("radio", { name: "Página web", checked: true })).toBeTruthy();
    expect(preview()).toMatch(/^data:image\/svg\+xml;charset=utf-8,<svg/);
    expect(container.querySelector("svg#qr-code, script")).toBeNull();
  });

  it("al cambiar a Wi-Fi pide la red y oculta la contraseña si es abierta", async () => {
    const user = userEvent.setup();
    renderScreen();
    const before = preview();
    await user.click(screen.getByRole("radio", { name: "Red Wi-Fi" }));
    expect(screen.getByLabelText("Nombre de la red Wi-Fi")).toBeTruthy();
    expect(screen.getByLabelText("Contraseña del Wi-Fi")).toBeTruthy();
    expect(preview()).not.toBe(before);
    await user.selectOptions(screen.getByLabelText("¿Tiene contraseña?"), "nopass");
    expect(screen.queryByLabelText("Contraseña del Wi-Fi")).toBeNull();
  });

  it("descarga el SVG y lo archiva en qr-resolver/universal con su tipo", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async () => Response.json({ key: "qr/v1/x.svg", url: "https://f.test/x.svg", created: true }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:qr");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    renderScreen();

    await user.click(screen.getByRole("radio", { name: "WhatsApp" }));
    await user.click(screen.getByRole("button", { name: "Descargar vector (SVG)" }));

    expect(click).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(functionUrl("qr-resolver", "/universal"));
    const body = JSON.parse(String(init.body)) as { svg: string; kind: string };
    expect(body.kind).toBe("whatsapp");
    expect(body.svg).toBe(preview().replace("data:image/svg+xml;charset=utf-8,", ""));
  });

  it("restablecer vuelve al QR clásico", async () => {
    const user = userEvent.setup();
    renderScreen();
    expect(screen.queryByRole("button", { name: "Restablecer al QR clásico" })).toBeNull();
    await user.click(screen.getByRole("radio", { name: "Puntos" }));
    await user.click(screen.getByRole("button", { name: "Restablecer al QR clásico" }));
    expect(screen.getAllByRole("radio", { name: "Cuadrado", checked: true })).toHaveLength(4);
  });

  it("guarda en Proyectos con el nombre escrito (o uno por defecto) y, ya guardado, ofrece actualizar", async () => {
    const user = userEvent.setup();
    const save = vi.fn(async () => undefined);
    const saver = { available: true, loading: false, id: null, initial: null, save };
    const { rerender } = render(<MemoryRouter><UniversalGeneratorScreen saver={saver} /></MemoryRouter>);
    await user.click(screen.getByRole("button", { name: "Guardar en Proyectos" }));
    expect(save).toHaveBeenLastCalledWith("QR rápido · Página web", expect.objectContaining({ type: "url" }), expect.anything());
    await user.type(screen.getByRole("textbox", { name: "Nombre en Proyectos" }), "Menú lobby");
    await user.click(screen.getByRole("button", { name: "Guardar en Proyectos" }));
    expect(save).toHaveBeenLastCalledWith("Menú lobby", expect.anything(), expect.anything());
    rerender(<MemoryRouter><UniversalGeneratorScreen saver={{ ...saver, id: "abc" }} /></MemoryRouter>);
    expect(screen.getByRole("button", { name: "Actualizar en Proyectos" })).toBeTruthy();
  });

  it("sin base de datos no ofrece guardar", () => {
    render(<MemoryRouter><UniversalGeneratorScreen saver={{ available: false, loading: false, id: null, initial: null, save: async () => undefined }} /></MemoryRouter>);
    expect(screen.queryByRole("button", { name: "Guardar en Proyectos" })).toBeNull();
  });
});
