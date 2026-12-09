// Tests unitaires de la liste d'étapes des modales (src/components/ui/StepProgress.tsx).
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import StepProgress from "../../../src/components/ui/StepProgress";
import type { Step } from "../../../src/components/ui/StepProgress";

const ETAPES: readonly Step[] = [
  { key: "enregistrement", label: "Enregistrement" },
  { key: "notification", label: "Notification" },
];

function ligne(container: HTMLElement, index: number) {
  return container.querySelectorAll(".step-progress__item")[index];
}

describe("StepProgress", () => {
  it("rend une ligne par étape, dans l'ordre fourni", () => {
    const { container } = render(<StepProgress steps={ETAPES} statuses={{}} />);
    const lignes = container.querySelectorAll(".step-progress__item");
    expect(lignes).toHaveLength(2);
    expect(lignes[0].querySelector(".step-progress__label")).toHaveTextContent("Enregistrement");
    expect(lignes[1].querySelector(".step-progress__label")).toHaveTextContent("Notification");
  });

  it("retombe sur le statut en attente quand la clé est absente", () => {
    const { container } = render(<StepProgress steps={ETAPES} statuses={{}} />);
    const premiere = ligne(container, 0);
    expect(premiere).toHaveClass("step-progress__item--pending");
    expect(premiere.querySelector(".step-progress__badge")).toHaveTextContent("En attente");
    expect(premiere.querySelectorAll(".step-progress__icon circle")).toHaveLength(1);
    expect(premiere.querySelectorAll(".step-progress__icon line")).toHaveLength(0);
  });

  it("affiche une coche et le badge terminé pour une étape faite", () => {
    const { container } = render(
      <StepProgress steps={ETAPES} statuses={{ enregistrement: "done" }} />,
    );
    const premiere = ligne(container, 0);
    expect(premiere).toHaveClass("step-progress__item--done");
    expect(premiere.querySelector(".step-progress__badge")).toHaveTextContent("Terminé");
    expect(premiere.querySelectorAll(".step-progress__icon polyline")).toHaveLength(1);
  });

  it("affiche un spinner sans icône vectorielle pour une étape en cours", () => {
    const { container } = render(
      <StepProgress steps={ETAPES} statuses={{ enregistrement: "active" }} />,
    );
    const premiere = ligne(container, 0);
    expect(premiere).toHaveClass("step-progress__item--active");
    expect(premiere.querySelector(".step-progress__spinner")).toBeInTheDocument();
    expect(premiere.querySelector(".step-progress__icon svg")).toBeNull();
    expect(premiere.querySelector(".step-progress__badge")).toHaveTextContent("En cours");
  });

  it("affiche une croix cerclée et le badge erreur pour une étape en échec", () => {
    const { container } = render(
      <StepProgress steps={ETAPES} statuses={{ enregistrement: "error" }} />,
    );
    const premiere = ligne(container, 0);
    expect(premiere).toHaveClass("step-progress__item--error");
    expect(premiere.querySelector(".step-progress__badge")).toHaveTextContent("Erreur");
    expect(premiere.querySelectorAll(".step-progress__icon circle")).toHaveLength(1);
    expect(premiere.querySelectorAll(".step-progress__icon line")).toHaveLength(2);
  });

  it("ne rend aucune ligne sans étape", () => {
    const { container } = render(<StepProgress steps={[]} statuses={{}} />);
    expect(container.querySelector(".step-progress")).toBeEmptyDOMElement();
  });
});
