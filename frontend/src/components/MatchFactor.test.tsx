import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import MatchFactor from "./MatchFactor";

describe("MatchFactor", () => {
  afterEach(cleanup);

  it("shows a tie made with semicolons as a list with each status", () => {
    render(
      <MatchFactor factor="2 opportunity scopes scored identically (75), so the match cannot be decided automatically: Alpha | Whole opportunity (Won); Beta | Lot 1 (Upcoming)." />,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Alpha | Whole opportunity")).toBeInTheDocument();
    expect(screen.getByText("Won")).toBeInTheDocument();
    expect(screen.getByText("Upcoming")).toBeInTheDocument();
  });

  it("leaves an ordinary reason as plain text", () => {
    render(
      <MatchFactor factor="No requested catalog product overlap was found." />,
    );

    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
    expect(
      screen.getByText("No requested catalog product overlap was found."),
    ).toBeInTheDocument();
  });
});
