// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LegalDocument } from "./LegalDocument";

describe("LegalDocument", () => {
  it("renders headings, safe links, lists and tables as accessible document content", () => {
    render(<LegalDocument markdown={'# Privacy Policy\n\nContact [Dacksoft](mailto:hello@example.test).\n\n- Access\n- Correction\n\n| Purpose | Basis |\n| --- | --- |\n| Account | Contract |'} />);
    expect(screen.getByRole("heading", { name: "Privacy Policy", level: 1 })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Dacksoft" }).getAttribute("href")).toBe("mailto:hello@example.test");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("table")).toBeTruthy();
  });
});
