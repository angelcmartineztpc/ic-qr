import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { addRecord, createEmptyProject } from "@/lib/state/project";

import { draft, NOW } from "../../../tests/helpers/records";
import { renderApp } from "../../../tests/helpers/render-app";
import { ProjectManager } from "./ProjectManager";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/projects" }));

const SERVER = [
  { id: "a", name: "MPPC - QR Albercas", pieces: 1557, updatedAt: "2026-11-24T10:00:00Z", revision: 2 },
  { id: "b", name: "MPS", pieces: 123, updatedAt: "2026-11-18T10:00:00Z", revision: 1 },
];

let calls: Array<{ method: string; url: string }>;
let server: typeof SERVER;
beforeEach(() => {
  calls = [];
  server = [...SERVER];
  sessionStorage.clear();
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ method, url });
      if (url === "/api/projects") return Response.json({ projects: server });
      if (method === "DELETE") server = server.filter((p) => url !== `/api/projects/${p.id}`);
      if (method === "PUT") return Response.json({ id: "p1", name: "Tropical", pieces: 1, updatedAt: NOW, revision: 1 });
      return new Response(null, { status: 204 });
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Avanza el reloj simulado (la ventana de «Deshacer» dura 8 s). */
const UNDO_WINDOW = 8100;
const advance = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));
const deletes = () => calls.filter((c) => c.method === "DELETE").map((c) => c.url);

describe("proyectos guardados (compartidos)", () => {
  it("lista los proyectos del equipo con las acciones que agregan arriba", async () => {
    renderApp(<ProjectManager />);
    expect(await screen.findAllByTestId("project-row")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Guardar proyecto actual" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Abrir archivo .qrproj" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nuevo proyecto" })).toBeTruthy();
  });

  it("busca sin acentos y avisa si no hay resultados", async () => {
    const user = userEvent.setup();
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    await user.type(screen.getByRole("searchbox", { name: "Buscar proyecto" }), "albercas");
    expect(screen.getAllByTestId("project-row")).toHaveLength(1);
    await user.clear(screen.getByRole("searchbox", { name: "Buscar proyecto" }));
    await user.type(screen.getByRole("searchbox", { name: "Buscar proyecto" }), "zzz");
    expect(await screen.findByText(/Sin resultados para «zzz»/)).toBeTruthy();
  });

  it("eliminar quita el proyecto al instante, ofrece «Deshacer» y solo toca el servidor pasada la ventana", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderApp(<ProjectManager />);
    const rows = await screen.findAllByTestId("project-row");
    await user.click(within(rows[0]!).getByRole("button", { name: /Más acciones/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
    expect(screen.queryByRole("dialog")).toBeNull(); // sin confirmación: se puede deshacer
    expect(screen.getAllByTestId("project-row")).toHaveLength(1);
    expect(await screen.findByText("«MPPC - QR Albercas» eliminado")).toBeTruthy();
    expect(deletes()).toEqual([]);
    await advance(UNDO_WINDOW);
    await waitFor(() => expect(deletes()).toEqual(["/api/projects/a"]));
  });

  it("«Deshacer» restaura el proyecto y el servidor nunca se llama", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderApp(<ProjectManager />);
    const rows = await screen.findAllByTestId("project-row");
    await user.click(within(rows[0]!).getByRole("button", { name: /Más acciones/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
    expect(screen.getAllByTestId("project-row")).toHaveLength(1);
    await user.click(await screen.findByRole("button", { name: "Deshacer" }));
    expect(await screen.findAllByTestId("project-row")).toHaveLength(2);
    expect(await screen.findByText("Proyecto restaurado")).toBeTruthy();
    await advance(UNDO_WINDOW * 2);
    expect(deletes()).toEqual([]);
  });

  it("al borrar otro proyecto enseguida, el borrado anterior pasa a ser definitivo y «Deshacer» aplica solo al último", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderApp(<ProjectManager />);
    const first = await screen.findAllByTestId("project-row");
    await user.click(within(first[0]!).getByRole("button", { name: /Más acciones/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
    expect(deletes()).toEqual([]);
    const second = screen.getAllByTestId("project-row");
    await user.click(within(second[0]!).getByRole("button", { name: /Más acciones/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
    await waitFor(() => expect(deletes()).toEqual(["/api/projects/a"])); // el primero ya no se puede deshacer
    expect(await screen.findByText("«MPS» eliminado")).toBeTruthy();
    expect(screen.queryByText("«MPPC - QR Albercas» eliminado")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Deshacer" }));
    await advance(UNDO_WINDOW * 2);
    expect(deletes()).toEqual(["/api/projects/a"]); // el segundo se deshizo: nunca se llamó
  });

  it("si el servidor rechaza el borrado, el proyecto vuelve a la lista y se avisa", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const base = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => ((init?.method ?? "GET") === "DELETE" ? Response.json({ code: "FORBIDDEN", message: "No tienes permiso" }, { status: 403 }) : base(url, init))));
    renderApp(<ProjectManager />);
    const rows = await screen.findAllByTestId("project-row");
    await user.click(within(rows[0]!).getByRole("button", { name: /Más acciones/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
    await advance(UNDO_WINDOW);
    expect(await screen.findByText(/No se pudo eliminar «MPPC - QR Albercas»: No tienes permiso/)).toBeTruthy();
    expect(await screen.findAllByTestId("project-row")).toHaveLength(2);
  });

  it("al salir de la pantalla dentro de la ventana, el borrado pendiente se ejecuta de inmediato", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { unmount } = renderApp(<ProjectManager />);
    const rows = await screen.findAllByTestId("project-row");
    await user.click(within(rows[0]!).getByRole("button", { name: /Más acciones/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Eliminar" }));
    expect(deletes()).toEqual([]);
    unmount();
    await waitFor(() => expect(deletes()).toEqual(["/api/projects/a"]));
  });

  it("guarda el proyecto actual en la biblioteca y no deja guardar uno vacío", async () => {
    const user = userEvent.setup();
    const project = addRecord(createEmptyProject(NOW, { id: "p1", name: "Tropical" }), draft({ mesa: "M1" }), NOW).state;
    renderApp(<ProjectManager />, { initialProject: project });
    await screen.findAllByTestId("project-row");
    await user.click(screen.getByRole("button", { name: "Guardar proyecto actual" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT" && c.url === "/api/projects/p1")).toBe(true));
    expect(sessionStorage.getItem("qr-lib-rev:p1")).toBe("1");
  });

  it("con el proyecto vacío, «Guardar proyecto actual» está desactivado", async () => {
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    expect((screen.getByRole("button", { name: "Guardar proyecto actual" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("cambia entre cuadrícula, lista y detalles, y recuerda la vista", async () => {
    const user = userEvent.setup();
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    expect(screen.getByRole("button", { name: "Cuadrícula" }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Lista" }));
    expect(screen.getAllByTestId("project-row")).toHaveLength(2);
    expect(screen.queryByRole("table")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Detalles" }));
    const table = await screen.findByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Nombre" })).toBeTruthy();
    expect(within(table).getAllByTestId("project-row")).toHaveLength(2);
    expect(localStorage.getItem("qr-proyectos-vista")).toBe("table");
  });

  it("agrupa por antigüedad y, en detalles, ordena desde el encabezado", async () => {
    const user = userEvent.setup();
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Detalles" }));
    expect((await screen.findByRole("columnheader", { name: "Último cambio" })).getAttribute("aria-sort")).toBe("descending");
    await user.click(within(screen.getByRole("columnheader", { name: "Nombre" })).getByRole("button"));
    expect(screen.getByRole("columnheader", { name: "Nombre" }).getAttribute("aria-sort")).toBe("ascending");
    expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
  });

  it("al arrastrar un archivo encima avisa dónde soltarlo", async () => {
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    const zone = screen.getByRole("search");
    fireEvent.dragEnter(zone, { dataTransfer: { types: ["Files"] } });
    expect(await screen.findByText("Suelta el archivo .qrproj para abrirlo")).toBeTruthy();
    fireEvent.dragLeave(zone, { dataTransfer: { types: ["Files"] } });
    await waitFor(() => expect(screen.queryByText("Suelta el archivo .qrproj para abrirlo")).toBeNull());
  });
  it("marca proyectos, muestra la barra de selección y Esc la quita", async () => {
    const user = userEvent.setup();
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    expect(screen.queryByRole("toolbar")).toBeNull();
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar MPPC - QR Albercas" }));
    const bar = await screen.findByRole("toolbar", { name: /seleccionados/ });
    expect(within(bar).getByText("1 seleccionado")).toBeTruthy();
    expect(screen.getByText(/1,557 piezas en la selección/)).toBeTruthy();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("toolbar")).toBeNull());
  });

  it("Ctrl+A marca todo y elimina por lote con un solo «Deshacer»", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar MPS" }));
    await user.keyboard("{Control>}a{/Control}");
    const bar = await screen.findByRole("toolbar", { name: /seleccionados/ });
    expect(within(bar).getByText("2 seleccionados")).toBeTruthy();
    await user.click(within(bar).getByRole("button", { name: "Eliminar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByTestId("project-row")).toBeNull();
    expect(screen.queryByRole("toolbar")).toBeNull();
    expect(await screen.findByText("2 proyectos eliminados")).toBeTruthy();
    expect(deletes()).toEqual([]);
    await advance(UNDO_WINDOW);
    await waitFor(() => expect(deletes().sort()).toEqual(["/api/projects/a", "/api/projects/b"]));
  });

  it("el riel cuenta las ubicaciones y «Abierto aquí» está vacío sin proyecto abierto", async () => {
    const user = userEvent.setup();
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    expect(screen.getByRole("button", { name: /^Todos\s*2$/ }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: /^Abierto aquí\s*0$/ }));
    expect(await screen.findByText("Esta pestaña no tiene un proyecto abierto")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Limpiar búsqueda y filtros" }));
    expect(await screen.findAllByTestId("project-row")).toHaveLength(2);
  });
  it("en detalles, marcar una casilla selecciona y no abre el proyecto", async () => {
    const user = userEvent.setup();
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    await user.click(screen.getByRole("button", { name: "Detalles" }));
    await user.click(await screen.findByRole("checkbox", { name: "Seleccionar MPPC - QR Albercas" }));
    expect(await screen.findByText("1 seleccionado")).toBeTruthy();
    expect(calls.some((c) => c.method === "GET" && c.url === "/api/projects/a")).toBe(false);
  });
  it("explica por qué «Guardar proyecto actual» está desactivado y rotula los botones de vista y de ubicación", async () => {
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    const save = screen.getByRole("button", { name: "Guardar proyecto actual" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(save.getAttribute("aria-describedby")).toBe("guardar-motivo");
    expect(screen.getByText("Agrega al menos una pieza para poder guardarlo.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Detalles" }).getAttribute("title")).toBe("Detalles (tabla)");
    expect(screen.getByRole("button", { name: /^Recientes/ }).getAttribute("title")).toBe("Actualizados en los últimos 30 días");
  });
  describe("selección por rango (Shift + clic)", () => {
    const four = [
      { id: "a", name: "Alfa", pieces: 1, updatedAt: "2026-11-24T10:00:00Z", revision: 1 },
      { id: "b", name: "Bravo", pieces: 2, updatedAt: "2026-11-18T10:00:00Z", revision: 1 },
      { id: "c", name: "Charlie", pieces: 3, updatedAt: "2026-11-10T10:00:00Z", revision: 1 },
      { id: "d", name: "Delta", pieces: 4, updatedAt: "2026-11-01T10:00:00Z", revision: 1 },
    ];
    const box = (name: string) => screen.getByRole("checkbox", { name: `Seleccionar ${name}` });

    it("Shift + clic marca todo el tramo desde la última casilla, hacia abajo", async () => {
      server = [...four];
      const user = userEvent.setup();
      renderApp(<ProjectManager />);
      await screen.findAllByTestId("project-row");
      await user.click(box("Alfa"));
      await user.keyboard("{Shift>}");
      await user.click(box("Delta"));
      await user.keyboard("{/Shift}");
      expect(await screen.findByText("4 seleccionados")).toBeTruthy();
    });

    it("también hacia arriba, y suma al rango lo que ya estaba marcado", async () => {
      server = [...four];
      const user = userEvent.setup();
      renderApp(<ProjectManager />);
      await screen.findAllByTestId("project-row");
      await user.click(box("Alfa")); // marcada aparte
      await user.click(box("Delta"));
      await user.keyboard("{Shift>}");
      await user.click(box("Bravo"));
      await user.keyboard("{/Shift}");
      expect(await screen.findByText("4 seleccionados")).toBeTruthy(); // Alfa + Bravo..Delta
    });

    it("sin ancla, Shift + clic solo marca esa casilla", async () => {
      server = [...four];
      const user = userEvent.setup();
      renderApp(<ProjectManager />);
      await screen.findAllByTestId("project-row");
      await user.keyboard("{Shift>}");
      await user.click(box("Charlie"));
      await user.keyboard("{/Shift}");
      expect(await screen.findByText("1 seleccionado")).toBeTruthy();
    });

    it("en detalles también funciona", async () => {
      server = [...four];
      const user = userEvent.setup();
      renderApp(<ProjectManager />);
      await screen.findAllByTestId("project-row");
      await user.click(screen.getByRole("button", { name: "Detalles" }));
      await user.click(await screen.findByRole("checkbox", { name: "Seleccionar Bravo" }));
      await user.keyboard("{Shift>}");
      await user.click(screen.getByRole("checkbox", { name: "Seleccionar Delta" }));
      await user.keyboard("{/Shift}");
      expect(await screen.findByText("3 seleccionados")).toBeTruthy();
    });
  });

  it("las casillas están siempre a la vista y la pista de la barra de estado cambia con la selección", async () => {
    const user = userEvent.setup();
    renderApp(<ProjectManager />);
    await screen.findAllByTestId("project-row");
    expect(screen.getAllByRole("checkbox").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Ctrl/⌘ + A marca todo · Shift + clic marca un rango")).toBeTruthy();
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar MPS" }));
    expect(await screen.findByText("Esc quita la selección · Shift + clic marca un rango")).toBeTruthy();
  });
});
