import { describe, expect, it } from "vitest";

import { MemoryStorage } from "../../../tests/helpers/memory-storage";
import { isManagedKey, isValidKey, projectStorageKey } from "../storage/keys";
import { isProjectId, ProjectConflictError, ProjectLibrary } from "./library";

let tick = 0;
const clock = () => new Date(Date.UTC(2026, 10, 28, 12, 0, tick++)).toISOString();
const setup = () => new ProjectLibrary(new MemoryStorage(), "", clock);
const file = (name: string) => JSON.stringify({ project: { name } });
const meta = (name: string, pieces = 3) => ({ name, pieces });

describe("claves de proyecto", () => {
  it("son internas: se gestionan pero nunca se sirven por /api/storage", () => {
    const key = projectStorageKey("3f2a-4b", "qr");
    expect(isManagedKey(key)).toBe(true);
    expect(isValidKey(key)).toBe(false);
    expect(isManagedKey(projectStorageKey("_index"))).toBe(true);
    expect(isProjectId("../x")).toBe(false);
    expect(isProjectId("_index")).toBe(false);
  });
});

describe("ProjectLibrary", () => {
  it("guarda, lista (el más reciente primero) y devuelve el archivo tal cual", async () => {
    const lib = setup();
    await lib.save("a", file("A"), meta("A"));
    await lib.save("b", file("B"), meta("B", 9));
    expect((await lib.list()).map((p) => p.id)).toEqual(["b", "a"]);
    expect(await lib.get("a")).toMatchObject({ text: file("A"), summary: { name: "A", pieces: 3, revision: 1 } });
    expect(await lib.get("nope")).toBeNull();
  });

  it("no pisa a ciegas: guardar sobre un proyecto existente exige la revisión que se tenía abierta", async () => {
    const lib = setup();
    await lib.save("a", file("A"), meta("A"));
    await expect(lib.save("a", file("A2"), meta("A2"))).rejects.toBeInstanceOf(ProjectConflictError);
    const ok = await lib.save("a", file("A2"), meta("A2"), { expectedRevision: 1 });
    expect(ok.revision).toBe(2);
    await expect(lib.save("a", file("A3"), meta("A3"), { expectedRevision: 1 })).rejects.toBeInstanceOf(ProjectConflictError);
    expect((await lib.save("a", file("A3"), meta("A3"), { overwrite: true })).revision).toBe(3);
  });

  it("renombra en el índice y dentro del archivo, y sube la revisión", async () => {
    const lib = setup();
    await lib.save("a", file("A"), meta("A"));
    const renamed = await lib.rename("a", "Nuevo", (text, name) => JSON.stringify({ ...JSON.parse(text), renamedTo: name }));
    expect(renamed).toMatchObject({ name: "Nuevo", revision: 2 });
    expect((await lib.get("a"))?.text).toContain('"renamedTo":"Nuevo"');
    expect(await lib.rename("zz", "x", (t) => t)).toBeNull();
  });

  it("elimina, y es idempotente", async () => {
    const lib = setup();
    await lib.save("a", file("A"), meta("A"));
    expect(await lib.remove("a")).toBe(true);
    expect(await lib.remove("a")).toBe(false);
    expect(await lib.list()).toEqual([]);
    expect(await lib.get("a")).toBeNull();
  });

  it("guardados simultáneos de proyectos distintos no pierden ninguno del índice", async () => {
    const lib = setup();
    await Promise.all(Array.from({ length: 12 }, (_, i) => lib.save(`p${i}`, file(`P${i}`), meta(`P${i}`))));
    expect(await lib.list()).toHaveLength(12);
  });
});
