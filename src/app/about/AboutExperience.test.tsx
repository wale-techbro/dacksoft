// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RoiCalculator } from "./AboutExperience";

describe("RoiCalculator", () => {
  it("recalculates the estimates as the support volume changes", () => {
    render(<RoiCalculator />);
    expect(screen.getByText("40 hrs")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Customer issues per month"), { target: { value: "2000" } });
    expect(screen.getByText("80 hrs")).toBeTruthy();
  });

  it("shows the calculation assumptions on request", () => {
    render(<RoiCalculator />);
    fireEvent.click(screen.getAllByRole("button", { name: "How this estimate works" })[0]);
    expect(screen.getAllByText(/monthly volume × the assistance share/).length).toBeGreaterThan(0);
  });
});
