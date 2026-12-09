// Tests unitaires du bouton « copier » partagé (src/components/ui/CopyButton.tsx).
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CopyButton from "../../../src/components/ui/CopyButton";

beforeEach(() => {
  // Le presse-papiers n'existe pas dans jsdom.
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn(async () => undefined) },
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("CopyButton", () => {
  it("écrit la valeur dans le presse-papiers", async () => {
    render(<CopyButton value="contact@exemple.invalid" label="l'adresse" />);

    await userEvent.click(screen.getByRole("button", { name: "Copier l'adresse" }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("contact@exemple.invalid");
  });

  /* L'ÉTIQUETTE EST COMPOSÉE, pas fixe : plusieurs boutons cohabitent dans un même tableau, un
     par ligne, et un lecteur d'écran annoncerait autant de « Copier » identiques sans ce
     complément. C'est l'appelant qui nomme ce qu'il copie. */
  it("compose son étiquette accessible à partir du libellé reçu", () => {
    render(<CopyButton value="x" label="l'adresse de Camille Rousseau" />);

    expect(
      screen.getByRole("button", { name: "Copier l'adresse de Camille Rousseau" })
    ).toBeInTheDocument();
  });

  it("annonce le geste dans une infobulle au survol", async () => {
    render(<CopyButton value="x" label="l'adresse" />);

    await userEvent.hover(screen.getByRole("button", { name: "Copier l'adresse" }));

    expect(screen.getByRole("tooltip")).toHaveTextContent("Copier");
  });

  /* ⚠ RIEN N'EST CONFIRMÉ AVANT LE PRESSE-PAPIERS : ni « Copié ! », ni la coche, tant que
     l'écriture n'a pas abouti. `fireEvent` et NON `userEvent` ici : ce dernier attend ses propres
     minuteries internes, qui ne s'écoulent plus sous horloge simulée, et le cas expirait au bout
     de cinq secondes. */
  it("ne confirme qu'une fois la copie faite, puis revient à son état initial", async () => {
    vi.useFakeTimers();
    let terminerCopie = () => {};
    vi.mocked(navigator.clipboard.writeText).mockImplementation(
      () => new Promise<void>((resoudre) => (terminerCopie = resoudre))
    );
    render(<CopyButton value="x" label="l'adresse" />);
    const bouton = screen.getByRole("button", { name: "Copier l'adresse" });
    fireEvent.mouseEnter(bouton);

    fireEvent.click(bouton);
    expect(bouton).not.toHaveClass("copy-button--copied");
    expect(screen.getByRole("tooltip")).toHaveTextContent("Copier");

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await act(async () => terminerCopie());
    expect(bouton).toHaveClass("copy-button--copied");
    expect(screen.getByRole("tooltip")).toHaveTextContent("Copié !");
    // Le lecteur d'écran l'entend aussi : l'infobulle qui change de texte ne s'annonce pas.
    expect(screen.getByRole("status")).toHaveTextContent("Copié !");

    // 1,5 s plus tard, tout redevient comme avant : la confirmation ne reste pas figée.
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(bouton).not.toHaveClass("copy-button--copied");
    expect(screen.getByRole("tooltip")).toHaveTextContent("Copier");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("dit l'échec quand le navigateur refuse la copie, sans coche", async () => {
    vi.mocked(navigator.clipboard.writeText).mockRejectedValue(new Error("refus"));
    render(<CopyButton value="x" label="l'adresse" />);
    const bouton = screen.getByRole("button", { name: "Copier l'adresse" });

    await userEvent.hover(bouton);
    await userEvent.click(bouton);

    expect(await screen.findByRole("status")).toHaveTextContent("Copie impossible");
    expect(screen.getByRole("tooltip")).toHaveTextContent("Copie impossible");
    expect(bouton).not.toHaveClass("copy-button--copied");
  });

  /* ⚠ LA PROPAGATION DOIT S'ARRÊTER SUR LE BOUTON. Ce composant vit dans des cellules de tableau,
     et plusieurs tableaux ouvrent la fiche au clic sur la ligne : sans cela,
     copier une adresse quitterait l'écran au passage. */
  it("ne déclenche pas le clic de la ligne qui le contient", async () => {
    const clicLigne = vi.fn();
    render(
      // Reproduit une ligne de tableau cliquable, telle que « .data-table__row--clickable ».
      <div onClick={clicLigne}>
        <CopyButton value="x" label="l'adresse" />
      </div>
    );

    await userEvent.click(screen.getByRole("button", { name: "Copier l'adresse" }));

    expect(navigator.clipboard.writeText).toHaveBeenCalled();
    expect(clicLigne).not.toHaveBeenCalled();
  });
});
