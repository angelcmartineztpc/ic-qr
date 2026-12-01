// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/context/AuthContext";
import { MemoryProjectTable } from "@/services/qr-produccion/test-helpers/memory-project-table";
import { NOW } from "@/services/qr-produccion/test-helpers/records";
import { renderApp } from "@/services/qr-produccion/test-helpers/render-app";

import { ProjectManager } from "./ProjectManager";

// Las pruebas de borrado por lote necesitan una persona sin rol Admin: el arnés siempre da Admin.
let admin = true;
vi.mock("@/context/AuthContext", async (original) => ({
  ...(await original<typeof import("@/context/AuthContext")>()),
  useAuth: () => ({ activeUser: null, isAdmin: admin, userRoles: [], hasRole: () => admin }),
}));

const seed = (table: MemoryProjectTable) => {
  const row = (id: string, nombre: string, piezas: number, owner: string, updated: string) =>
    table.rows.set(id, { id, nombre, datos: { name: nombre, order: Array.from({ length: piezas }, (_, i) => `r${i}`) }, schema_version: 2, revision: 1, owner_id: owner, updated_at: updated });
  row("a", "MPPC - QR Albercas", 3, "u1", "2026-11-24T10:00:00Z");
  row("b", "MPS", 1, "otro", "2026-11-18T10:00:00Z");
};

let unmountApp: () => void = () => undefined;

function setup(extra: (table: MemoryProjectTable) => void = () => undefined) {
  const table = new MemoryProjectTable(NOW);
  seed(table);
  extra(table);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = renderApp(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ProjectManager />
      </AuthProvider>
    </QueryClientProvider>,
    { remoteTable: table },
  );
  unmountApp = view.unmount;
  return table;
}

/** Tiempo falso solo para temporizadores: el resto (promesas, DOM) sigue normal. Se activa DESPUÉS de cargar la lista. */
const useFake = () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  // Testing Library solo avanza los temporizadores falsos si ve un global `jest`; sin él sus esperas se cuelgan en vitest.
  vi.stubGlobal("jest", { advanceTimersByTime: vi.advanceTimersByTime });
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
};
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const rowsNow = () => screen.queryAllByTestId("project-row");
const shownText = (text: string | RegExp) => screen.queryAllByText(text).length > 0;

describe("gestor de proyectos", () => {
  beforeEach(() => {
    localStorage.clear();
    admin = true;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("lista los proyectos con su propietario y las acciones que crean arriba", async () => {
    setup();
    const rows = await screen.findAllByTestId("project-row");
    expect(rows).toHaveLength(2);
    expect(within(rows[1]!).getByText("Del equipo")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nuevo proyecto" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Abrir archivo .qrproj" })).toBeTruthy();
  });

  it("un QR rápido guardado se lista como «QR rápido» (no como piezas) y no suma al total de piezas", async () => {
    setup((table) => table.rows.set("q", { id: "q", nombre: "Wi-Fi lobby", datos: { format: "qr-quick-project", schemaVersion: 1, name: "Wi-Fi lobby", quick: {} }, schema_version: 1, revision: 1, owner_id: "u1", updated_at: "2026-11-25T10:00:00Z" }));
    const rows = await screen.findAllByTestId("project-row");
    expect(rows).toHaveLength(3);
    expect(within(rows.find((r) => within(r).queryByText("Wi-Fi lobby"))!).getByText(/QR rápido/)).toBeTruthy();
    expect(screen.getByText("4 piezas a la vista")).toBeTruthy();
  });

  it("busca sin acentos y avisa cuando no hay resultados", async () => {
    setup();
    await screen.findAllByTestId("project-row");
    await userEvent.type(screen.getByRole("searchbox", { name: "Buscar proyecto" }), "albercas");
    expect(screen.getAllByTestId("project-row")).toHaveLength(1);
    await userEvent.clear(screen.getByRole("searchbox", { name: "Buscar proyecto" }));
    await userEvent.type(screen.getByRole("searchbox", { name: "Buscar proyecto" }), "zzz");
    expect(await screen.findByText(/Sin resultados para «zzz»/)).toBeTruthy();
  });

  it("renombra un proyecto en la base y en la lista", async () => {
    const table = setup();
    const rows = await screen.findAllByTestId("project-row");
    await userEvent.click(within(rows[0]!).getByRole("button", { name: /Más acciones/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Renombrar" }));
    const field = await screen.findByLabelText("Nombre del proyecto");
    await userEvent.clear(field);
    await userEvent.type(field, "Albercas 2027");
    await userEvent.click(screen.getByRole("button", { name: "Guardar nombre" }));
    await waitFor(() => expect(table.rows.get("a")?.nombre).toBe("Albercas 2027"));
    expect(await screen.findByText("Albercas 2027")).toBeTruthy();
  });

  it("eliminar oculta el proyecto al instante, avisa con «Deshacer» y NO toca el servidor todavía", async () => {
    const table = setup();
    const rows = await screen.findAllByTestId("project-row");
    const user = useFake();
    await user.click(within(rows[0]!).getByRole("button", { name: /Más acciones/ }));
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(rowsNow()).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^Todos\s*1$/ })).toBeTruthy();
    await advance(100);
    expect(shownText("“MPPC - QR Albercas” eliminado")).toBe(true);
    expect(screen.getAllByRole("button", { name: "Deshacer" }).length).toBeGreaterThan(0);
    await advance(7000);
    expect(table.rows.has("a")).toBe(true);
  });

  it("«Deshacer» restaura el proyecto y el servidor nunca se llama", async () => {
    const table = setup();
    const remove = vi.spyOn(table, "remove");
    const rows = await screen.findAllByTestId("project-row");
    const user = useFake();
    await user.click(within(rows[0]!).getByRole("button", { name: /Más acciones/ }));
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    await advance(100);
    await user.click(screen.getAllByRole("button", { name: "Deshacer" })[0]!); // el aviso se repite en la región accesible de sonner
    expect(rowsNow()).toHaveLength(2);
    await advance(100);
    expect(shownText("Se restauró")).toBe(true);
    await advance(10_000);
    expect(remove).not.toHaveBeenCalled();
    expect(table.rows.has("a")).toBe(true);
    expect(rowsNow()).toHaveLength(2);
  });

  it("pasados 8 s se borra de verdad en el servidor", async () => {
    const table = setup();
    const rows = await screen.findAllByTestId("project-row");
    const user = useFake();
    await user.click(within(rows[0]!).getByRole("button", { name: /Más acciones/ }));
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    await advance(7900);
    expect(table.rows.has("a")).toBe(true);
    await advance(200);
    expect(table.rows.has("a")).toBe(false);
    expect(table.rows.has("b")).toBe(true);
  });

  it("cambia entre cuadrícula, lista y detalles, y recuerda la vista", async () => {
    setup();
    await screen.findAllByTestId("project-row");
    expect(screen.getByRole("button", { name: "Cuadrícula" }).getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Lista" }));
    expect(screen.getAllByTestId("project-row")).toHaveLength(2);
    expect(screen.queryByRole("table")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Detalles" }));
    const table = await screen.findByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Nombre" })).toBeTruthy();
    expect(within(table).getAllByTestId("project-row")).toHaveLength(2);
    expect(localStorage.getItem("qr-proyectos-vista")).toBe("table");
  });

  it("las ubicaciones muestran su conteo y filtran", async () => {
    setup();
    await screen.findAllByTestId("project-row");
    const team = screen.getByRole("button", { name: /^Del equipo\s*1$/ });
    const mine = screen.getByRole("button", { name: /^Míos\s*1$/ });
    expect(screen.getByRole("button", { name: /^Todos\s*2$/ }).getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(team);
    expect(team.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByTestId("project-row")).toHaveLength(1);
    expect(screen.getByText("1 proyecto de 2")).toBeTruthy();
    await userEvent.click(mine);
    expect(within(screen.getByTestId("project-row")).getByRole("button", { name: "Abrir MPPC - QR Albercas" })).toBeTruthy();
  });

  it("agrupa por antigüedad y, en detalles, ordena desde el encabezado", async () => {
    setup();
    await screen.findAllByTestId("project-row");
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole("button", { name: "Detalles" }));
    const header = await screen.findByRole("columnheader", { name: "Último cambio" });
    expect(header.getAttribute("aria-sort")).toBe("descending");
    await userEvent.click(within(await screen.findByRole("columnheader", { name: "Nombre" })).getByRole("button"));
    expect(screen.getByRole("columnheader", { name: "Nombre" }).getAttribute("aria-sort")).toBe("ascending");
    expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
  });

  it("al arrastrar un archivo encima avisa dónde soltarlo", async () => {
    setup();
    await screen.findAllByTestId("project-row");
    const zone = screen.getByRole("search");
    fireEvent.dragEnter(zone, { dataTransfer: { types: ["Files"] } });
    expect(await screen.findByText("Suelta el archivo .qrproj para abrirlo")).toBeTruthy();
    fireEvent.dragLeave(zone, { dataTransfer: { types: ["Files"] } });
    await waitFor(() => expect(screen.queryByText("Suelta el archivo .qrproj para abrirlo")).toBeNull());
  });

  it("marca proyectos, muestra la barra de selección y Esc la quita", async () => {
    setup();
    await screen.findAllByTestId("project-row");
    expect(screen.queryByRole("toolbar")).toBeNull();
    await userEvent.click(screen.getByRole("checkbox", { name: "Seleccionar MPPC - QR Albercas" }));
    const bar = await screen.findByRole("toolbar", { name: /seleccionados/ });
    expect(within(bar).getByText("1 seleccionado")).toBeTruthy();
    expect(screen.getByText("3 piezas en la selección")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("toolbar")).toBeNull());
    expect(screen.getByText("4 piezas a la vista")).toBeTruthy();
  });

  it("Ctrl+A marca todo y una sola acción programa el borrado de todos, con «Deshacer»", async () => {
    const table = setup();
    await screen.findAllByTestId("project-row");
    const user = useFake();
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar MPS" }));
    await user.keyboard("{Control>}a{/Control}");
    const bar = screen.getByRole("toolbar", { name: /seleccionados/ });
    expect(within(bar).getByText("2 seleccionados")).toBeTruthy();
    await user.click(within(bar).getByRole("button", { name: "Eliminar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(rowsNow()).toHaveLength(0);
    expect(screen.queryByRole("toolbar")).toBeNull();
    await advance(100);
    expect(shownText("2 proyectos eliminados")).toBe(true);
    expect(table.rows.size).toBe(2);
    await advance(8000);
    expect(table.rows.size).toBe(0);
  });

  it("sin ser Admin, el lote solo borra lo propio y lo dice en el aviso", async () => {
    admin = false;
    const table = setup();
    await screen.findAllByTestId("project-row");
    const user = useFake();
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar MPPC - QR Albercas" }));
    await user.keyboard("{Control>}a{/Control}");
    await user.click(within(screen.getByRole("toolbar", { name: /seleccionados/ })).getByRole("button", { name: "Eliminar" }));
    await advance(100);
    expect(shownText("“MPPC - QR Albercas” eliminado · 1 no se eliminó porque no es tuyo")).toBe(true);
    await advance(8000);
    expect(table.rows.has("a")).toBe(false);
    expect(table.rows.has("b")).toBe(true);
  });

  it("si lo marcado no es borrable, lo dice y no programa nada", async () => {
    admin = false;
    const table = setup();
    const remove = vi.spyOn(table, "remove");
    await screen.findAllByTestId("project-row");
    const user = useFake();
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar MPS" }));
    await user.click(within(screen.getByRole("toolbar", { name: /seleccionado/ })).getByRole("button", { name: "Eliminar" }));
    await advance(100);
    expect(shownText(/No se eliminó nada/)).toBe(true);
    expect(rowsNow()).toHaveLength(2);
    await advance(10_000);
    expect(remove).not.toHaveBeenCalled();
    expect(table.rows.size).toBe(2);
  });

  it("si el servidor falla, reaparecen solo los que fallaron y se avisa del error", async () => {
    const table = setup();
    const original = table.remove.bind(table);
    vi.spyOn(table, "remove").mockImplementation((id: string) => (id === "a" ? Promise.reject(new Error("sin permiso")) : original(id)));
    await screen.findAllByTestId("project-row");
    const user = useFake();
    await user.click(screen.getByRole("checkbox", { name: "Seleccionar MPS" }));
    await user.keyboard("{Control>}a{/Control}");
    await user.click(within(screen.getByRole("toolbar", { name: /seleccionados/ })).getByRole("button", { name: "Eliminar" }));
    expect(rowsNow()).toHaveLength(0);
    await advance(8100);
    await advance(100);
    expect(table.rows.has("b")).toBe(false);
    expect(table.rows.has("a")).toBe(true);
    expect(rowsNow()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Abrir MPPC - QR Albercas" })).toBeTruthy();
    expect(shownText(/1 proyecto no se pudo eliminar: sin permiso/)).toBe(true);
  });

  it("al salir de la pantalla se confirman de inmediato los borrados pendientes", async () => {
    const table = setup();
    const rows = await screen.findAllByTestId("project-row");
    const user = useFake();
    await user.click(within(rows[0]!).getByRole("button", { name: /Más acciones/ }));
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    expect(table.rows.has("a")).toBe(true);
    unmountApp();
    await advance(10);
    expect(table.rows.has("a")).toBe(false);
  });

  it("en detalles, marcar una casilla selecciona y NO abre el proyecto; la fila sí abre", async () => {
    const table = setup();
    const get = vi.spyOn(table, "get");
    await screen.findAllByTestId("project-row");
    await userEvent.click(screen.getByRole("button", { name: "Detalles" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "Seleccionar MPPC - QR Albercas" }));
    expect(await screen.findByText("1 seleccionado")).toBeTruthy();
    expect(get).not.toHaveBeenCalled();
    // Control positivo: un clic en la fila (fuera de la casilla) sí abre, así que la espía detecta aperturas.
    await userEvent.click(within(screen.getAllByTestId("project-row")[1]!).getByText("Del equipo"));
    await waitFor(() => expect(get).toHaveBeenCalled());
  });

  it("en detalles, la casilla del encabezado marca todo (con estado intermedio) y lo quita", async () => {
    setup();
    await screen.findAllByTestId("project-row");
    await userEvent.click(screen.getByRole("button", { name: "Detalles" }));
    const all = (await screen.findByRole("checkbox", { name: "Seleccionar todos los proyectos" })) as HTMLInputElement;
    await userEvent.click(screen.getByRole("checkbox", { name: "Seleccionar MPS" }));
    expect(all.indeterminate).toBe(true);
    await userEvent.click(all);
    expect(await screen.findByText("2 seleccionados")).toBeTruthy();
    expect(all.checked).toBe(true);
    await userEvent.click(all);
    await waitFor(() => expect(screen.queryByRole("toolbar")).toBeNull());
  });

  it("«Recientes» cuenta y muestra lo actualizado en los últimos 30 días", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T10:00:00Z")); // «a» (24 nov) sí; «b» (18 nov) ya no
    setup();
    await screen.findAllByTestId("project-row");
    const recent = screen.getByRole("button", { name: /^Recientes\s*1$/ });
    await userEvent.click(recent);
    expect(recent.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByTestId("project-row")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Abrir MPPC - QR Albercas" })).toBeTruthy();
  });
  it("rotula los botones de vista y explica las ubicaciones al pasar el cursor", async () => {
    setup();
    await screen.findAllByTestId("project-row");
    expect(screen.getByRole("button", { name: "Detalles" }).getAttribute("title")).toBe("Detalles (tabla)");
    expect(screen.getByRole("button", { name: /^Recientes/ }).getAttribute("title")).toBe("Actualizados en los últimos 30 días");
    expect(screen.getByRole("button", { name: /^Míos/ }).getAttribute("title")).toBe("Los que tú creaste");
  });

  describe("selección por rango y pistas", () => {
    // Orden visible (recientes primero): P1 > P2 > P3 > P4 > MPPC (a) > MPS (b)
    const four = (table: MemoryProjectTable) => {
      for (const [i, id] of ["p1", "p2", "p3", "p4"].entries())
        table.rows.set(id, { id, nombre: `P${i + 1}`, datos: { name: `P${i + 1}`, order: ["r0"] }, schema_version: 2, revision: 1, owner_id: "u1", updated_at: `2026-11-2${9 - i}T10:00:00Z` });
    };
    const box = (name: string) => screen.getByRole("checkbox", { name: `Seleccionar ${name}` }) as HTMLInputElement;
    const checkedCount = () => screen.getAllByRole("checkbox").filter((c) => (c as HTMLInputElement).checked).length;

    it("Shift + clic marca el rango hacia abajo", async () => {
      const user = userEvent.setup(); // un solo «usuario»: la tecla Shift se conserva entre acciones
      setup(four);
      await screen.findAllByTestId("project-row");
      await user.click(box("P1"));
      await user.keyboard("{Shift>}");
      await user.click(box("P4"));
      await user.keyboard("{/Shift}");
      expect(["P1", "P2", "P3", "P4"].every((n) => box(n).checked)).toBe(true);
      expect(checkedCount()).toBe(4);
    });

    it("Shift + clic hacia arriba también marca el rango, y añade a lo ya marcado", async () => {
      const user = userEvent.setup(); // un solo «usuario»: la tecla Shift se conserva entre acciones
      setup(four);
      await screen.findAllByTestId("project-row");
      await user.click(box("MPS"));
      await user.click(box("P4"));
      await user.keyboard("{Shift>}");
      await user.click(box("P2"));
      await user.keyboard("{/Shift}");
      expect(["P2", "P3", "P4", "MPS"].every((n) => box(n).checked)).toBe(true);
      expect(box("P1").checked).toBe(false);
    });

    it("Shift sin ancla es un toggle normal", async () => {
      const user = userEvent.setup(); // un solo «usuario»: la tecla Shift se conserva entre acciones
      setup(four);
      await screen.findAllByTestId("project-row");
      await user.keyboard("{Shift>}");
      await user.click(box("P3"));
      await user.keyboard("{/Shift}");
      expect(checkedCount()).toBe(1);
      expect(box("P3").checked).toBe(true);
    });

    it("si un filtro oculta el ancla, Shift + clic es un toggle", async () => {
      const user = userEvent.setup(); // un solo «usuario»: la tecla Shift se conserva entre acciones
      setup(four);
      await screen.findAllByTestId("project-row");
      await user.click(box("MPS"));
      await user.type(screen.getByRole("searchbox", { name: "Buscar proyecto" }), "P");
      await user.keyboard("{Shift>}");
      await user.click(box("P3"));
      await user.keyboard("{/Shift}");
      expect(box("P3").checked).toBe(true);
      expect(box("P2").checked).toBe(false);
    });

    it("funciona también en la vista de detalles", async () => {
      const user = userEvent.setup(); // un solo «usuario»: la tecla Shift se conserva entre acciones
      setup(four);
      await screen.findAllByTestId("project-row");
      await user.click(screen.getByRole("button", { name: "Detalles" }));
      await user.click(await screen.findByRole("checkbox", { name: "Seleccionar P1" }));
      await user.keyboard("{Shift>}");
      await user.click(screen.getByRole("checkbox", { name: "Seleccionar P3" }));
      await user.keyboard("{/Shift}");
      expect(await screen.findByText("3 seleccionados")).toBeTruthy();
    });

    it("las casillas están siempre en el DOM y la pista cambia con la selección", async () => {
      const user = userEvent.setup();
      setup();
      await screen.findAllByTestId("project-row");
      expect(screen.getAllByRole("checkbox")).toHaveLength(2);
      expect(screen.getByText("Ctrl/⌘ + A marca todo · Shift + clic marca un rango")).toBeTruthy();
      await user.click(screen.getByRole("checkbox", { name: "Seleccionar MPS" }));
      expect(await screen.findByText("Esc quita la selección · Shift + clic marca un rango")).toBeTruthy();
    });
  });
});
