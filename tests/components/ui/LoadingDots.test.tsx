// Tests unitaires des points de chargement du design system (src/components/ui/LoadingDots.tsx).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import LoadingDots from "../../../src/components/ui/LoadingDots";

describe("LoadingDots", () => {
  it("annonce le chargement dans un conteneur à la classe dédiée", () => {
    render(<LoadingDots />);
    const points = screen.getByLabelText("Chargement");
    expect(points).toHaveClass("ui-dots");
    expect(points.tagName).toBe("SPAN");
  });

  it("rend exactement trois points vides", () => {
    const { container } = render(<LoadingDots />);
    const points = container.querySelectorAll(".ui-dots > span");
    expect(points).toHaveLength(3);
    points.forEach((point) => expect(point).toBeEmptyDOMElement());
  });
});
