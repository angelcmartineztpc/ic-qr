// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "@/services/qr-produccion/test-helpers/render-app";
import { AuditScreen } from "./AuditScreen";

describe("AuditScreen", () => {
  it("el selector es un input de archivo real con su etiqueta y rechaza lo que no es PDF ni imagen", async () => {
    renderApp(<AuditScreen />);
    const input = screen.getByLabelText("Elegir archivos");
    expect(input).toHaveProperty("type", "file");
    await userEvent.setup({ applyAccept: false }).upload(input, new File(["hola"], "notas.txt", { type: "text/plain" }));
    expect((await screen.findByRole("alert")).textContent).toContain("ni una imagen");
  });
});
