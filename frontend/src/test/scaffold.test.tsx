import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import App from "../App";

describe("application scaffold", () => {
  it("renders the chat route", () => {
    render(<App />);
    expect(screen.getByRole("main")).toHaveTextContent("Chat");
  });
});
