// Tests unitaires de la zone de dépôt de fichier (src/components/ui/FileUpload.tsx) : sélection
// au clic et au clavier, glisser-déposer, filtre d'extension, états erreur, succès et désactivé.
import { fireEvent, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import FileUpload from "../../../src/components/ui/FileUpload";

function zone() {
  return document.querySelector(".file-upload") as HTMLElement;
}

function champFichier() {
  return document.querySelector(".file-upload__input") as HTMLInputElement;
}

function libelle() {
  return document.querySelector(".file-upload__label") as HTMLElement;
}

function fichier(nom: string, type = "application/pdf") {
  return new File(["contenu"], nom, { type });
}

describe("rendu de base", () => {
  it("affiche le libellé par défaut, l'icône de dépôt et un champ fichier masqué", () => {
    render(<FileUpload onFile={vi.fn()} />);
    expect(libelle()).toHaveTextContent("Dépose ton fichier");
    expect(zone()).toHaveAttribute("role", "button");
    expect(zone()).toHaveAttribute("tabindex", "0");
    expect(zone()).toHaveAttribute("aria-disabled", "false");
    expect(champFichier()).toHaveAttribute("type", "file");
    expect(champFichier()).toHaveAttribute("tabindex", "-1");
    expect(champFichier()).not.toHaveAttribute("accept");
    expect(document.querySelector(".file-upload__hint")).not.toBeInTheDocument();
  });

  it("respecte le libellé fourni et transmet l'attribut accept", () => {
    render(<FileUpload onFile={vi.fn()} label="Pièce jointe" accept=".pdf,.png" />);
    expect(libelle()).toHaveTextContent("Pièce jointe");
    expect(champFichier()).toHaveAttribute("accept", ".pdf,.png");
  });

  it("affiche l'aide fournie", () => {
    render(<FileUpload onFile={vi.fn()} hint="PDF ou image, 10 Mo maximum." />);
    expect(document.querySelector(".file-upload__hint")).toHaveTextContent(
      "PDF ou image, 10 Mo maximum."
    );
  });

  it("déduit l'aide de la taille maximale en mégaoctets", () => {
    render(<FileUpload onFile={vi.fn()} maxSize={5 * 1024 * 1024} />);
    expect(document.querySelector(".file-upload__hint")).toHaveTextContent(
      "Taille maximale : 5 Mo"
    );
  });

  it("donne la priorité à l'aide explicite sur la taille maximale", () => {
    render(<FileUpload onFile={vi.fn()} maxSize={5 * 1024 * 1024} hint="Aide maison." />);
    expect(document.querySelector(".file-upload__hint")).toHaveTextContent("Aide maison.");
  });
});

describe("sélection par le champ natif", () => {
  it("ouvre le sélecteur au clic sur la zone", async () => {
    render(<FileUpload onFile={vi.fn()} />);
    const clic = vi.spyOn(champFichier(), "click").mockImplementation(() => {});
    await userEvent.click(zone());
    expect(clic).toHaveBeenCalledTimes(1);
  });

  it("ouvre le sélecteur avec Entrée et avec Espace", () => {
    render(<FileUpload onFile={vi.fn()} />);
    const clic = vi.spyOn(champFichier(), "click").mockImplementation(() => {});
    fireEvent.keyDown(zone(), { key: "Enter" });
    fireEvent.keyDown(zone(), { key: " " });
    expect(clic).toHaveBeenCalledTimes(2);
  });

  it("ignore les autres touches", () => {
    render(<FileUpload onFile={vi.fn()} />);
    const clic = vi.spyOn(champFichier(), "click").mockImplementation(() => {});
    fireEvent.keyDown(zone(), { key: "a" });
    expect(clic).not.toHaveBeenCalled();
    // Contrôle positif sur la MÊME zone : Entrée, elle, ouvre bien le sélecteur. Le silence
    // précédent vient donc de la touche, pas d'un geste tombé à côté.
    fireEvent.keyDown(zone(), { key: "Enter" });
    expect(clic).toHaveBeenCalledTimes(1);
  });

  it("remonte le fichier choisi et remet le champ à zéro", async () => {
    const onFile = vi.fn();
    render(<FileUpload onFile={onFile} />);
    const f = fichier("releve.pdf");
    await userEvent.upload(champFichier(), f);
    expect(onFile).toHaveBeenCalledWith(f);
    // Remise à zéro : re-choisir le même fichier redéclenche bien un changement.
    expect(champFichier().value).toBe("");
  });

  it("ne remonte rien quand la sélection est annulée", () => {
    const onFile = vi.fn();
    render(<FileUpload onFile={onFile} />);
    fireEvent.change(champFichier(), { target: { files: [] } });
    expect(onFile).not.toHaveBeenCalled();
    // Contrôle positif sur le MÊME champ : avec un fichier, le même changement remonte. Le
    // silence précédent vient donc de la sélection vide, pas d'un geste sans effet.
    fireEvent.change(champFichier(), { target: { files: [fichier("releve.pdf")] } });
    expect(onFile).toHaveBeenCalledTimes(1);
  });
});

describe("glisser-déposer", () => {
  it("marque la zone pendant le survol du fichier et la libère à la sortie", () => {
    render(<FileUpload onFile={vi.fn()} />);
    fireEvent.dragOver(zone());
    expect(zone()).toHaveClass("file-upload--dragging");
    fireEvent.dragLeave(zone());
    expect(zone()).not.toHaveClass("file-upload--dragging");
  });

  it("remonte le fichier déposé et libère la zone", () => {
    const onFile = vi.fn();
    render(<FileUpload onFile={onFile} accept=".pdf" />);
    fireEvent.dragOver(zone());
    const f = fichier("releve.PDF");
    fireEvent.drop(zone(), { dataTransfer: { files: [f] } });
    expect(onFile).toHaveBeenCalledWith(f);
    expect(zone()).not.toHaveClass("file-upload--dragging");
  });

  it("refuse un fichier au mauvais format et affiche le message dédié", () => {
    const onFile = vi.fn();
    render(<FileUpload onFile={onFile} accept=".pdf" hint="Aide." />);
    fireEvent.drop(zone(), { dataTransfer: { files: [fichier("photo.jpg", "image/jpeg")] } });
    expect(onFile).not.toHaveBeenCalled();
    expect(libelle()).toHaveTextContent("Format refusé : .pdf uniquement.");
    expect(zone()).toHaveClass("file-upload--error");
    // Le message remplace l'aide.
    expect(document.querySelector(".file-upload__hint")).not.toBeInTheDocument();
  });

  it("efface le refus au clic suivant sur la zone", async () => {
    render(<FileUpload onFile={vi.fn()} accept=".pdf" />);
    fireEvent.drop(zone(), { dataTransfer: { files: [fichier("photo.jpg", "image/jpeg")] } });
    expect(zone()).toHaveClass("file-upload--error");
    vi.spyOn(champFichier(), "click").mockImplementation(() => {});
    await userEvent.click(zone());
    expect(zone()).not.toHaveClass("file-upload--error");
    expect(libelle()).toHaveTextContent("Dépose ton fichier");
  });

  it("efface le refus dès qu'un fichier valide est déposé", () => {
    const onFile = vi.fn();
    render(<FileUpload onFile={onFile} accept=".pdf" />);
    fireEvent.drop(zone(), { dataTransfer: { files: [fichier("photo.jpg", "image/jpeg")] } });
    fireEvent.drop(zone(), { dataTransfer: { files: [fichier("releve.pdf")] } });
    expect(zone()).not.toHaveClass("file-upload--error");
    expect(onFile).toHaveBeenCalledTimes(1);
  });

  it("accepte tout fichier déposé sans attribut accept", () => {
    const onFile = vi.fn();
    render(<FileUpload onFile={onFile} />);
    const f = fichier("photo.jpg", "image/jpeg");
    fireEvent.drop(zone(), { dataTransfer: { files: [f] } });
    expect(onFile).toHaveBeenCalledWith(f);
  });

  it("accepte tout fichier quand accept ne liste que des types MIME", () => {
    const onFile = vi.fn();
    render(<FileUpload onFile={onFile} accept="image/*" />);
    const f = fichier("archive.zip", "application/zip");
    fireEvent.drop(zone(), { dataTransfer: { files: [f] } });
    expect(onFile).toHaveBeenCalledWith(f);
  });

  it("ne remonte rien quand le dépôt ne contient aucun fichier", () => {
    const onFile = vi.fn();
    render(<FileUpload onFile={onFile} accept=".pdf" />);
    fireEvent.drop(zone(), { dataTransfer: { files: [] } });
    expect(onFile).not.toHaveBeenCalled();
    expect(zone()).not.toHaveClass("file-upload--error");
  });
});

describe("états", () => {
  it("affiche l'erreur fournie avec son icône et masque l'aide", () => {
    render(<FileUpload onFile={vi.fn()} error="Fichier illisible." hint="Aide." />);
    expect(zone()).toHaveClass("file-upload--error");
    expect(libelle()).toHaveTextContent("Fichier illisible.");
    expect(document.querySelector(".file-upload__hint")).not.toBeInTheDocument();
    // Icône d'erreur : un cercle et deux traits.
    const svg = document.querySelector(".file-upload__icon svg");
    expect(svg?.querySelector("circle")).toBeInTheDocument();
    expect(svg?.querySelectorAll("line")).toHaveLength(2);
  });

  it("affiche le succès, verrouille la zone et masque l'aide", async () => {
    const onFile = vi.fn();
    render(<FileUpload onFile={onFile} success="Fichier importé." hint="Aide." />);
    expect(zone()).toHaveClass("file-upload--success");
    expect(libelle()).toHaveTextContent("Fichier importé.");
    expect(zone()).toHaveAttribute("tabindex", "-1");
    expect(document.querySelector(".file-upload__hint")).not.toBeInTheDocument();
    expect(document.querySelector(".file-upload__icon svg polyline")).toBeInTheDocument();

    const clic = vi.spyOn(champFichier(), "click").mockImplementation(() => {});
    await userEvent.click(zone());
    expect(clic).not.toHaveBeenCalled();
    fireEvent.dragOver(zone());
    expect(zone()).not.toHaveClass("file-upload--dragging");
    fireEvent.drop(zone(), { dataTransfer: { files: [fichier("releve.pdf")] } });
    expect(onFile).not.toHaveBeenCalled();
  });

  it("donne la priorité à l'erreur sur le succès", () => {
    render(<FileUpload onFile={vi.fn()} error="Erreur." success="Succès." />);
    expect(zone()).toHaveClass("file-upload--error");
    expect(zone()).not.toHaveClass("file-upload--success");
    expect(libelle()).toHaveTextContent("Erreur.");
  });

  it("bloque toute interaction quand la zone est désactivée", async () => {
    const onFile = vi.fn();
    render(<FileUpload onFile={onFile} disabled accept=".pdf" />);
    expect(zone()).toHaveClass("file-upload--disabled");
    expect(zone()).toHaveAttribute("aria-disabled", "true");
    expect(zone()).toHaveAttribute("tabindex", "-1");
    expect(champFichier()).toBeDisabled();

    const clic = vi.spyOn(champFichier(), "click").mockImplementation(() => {});
    await userEvent.click(zone());
    expect(clic).not.toHaveBeenCalled();
    fireEvent.dragOver(zone());
    expect(zone()).not.toHaveClass("file-upload--dragging");
    fireEvent.drop(zone(), { dataTransfer: { files: [fichier("releve.pdf")] } });
    expect(onFile).not.toHaveBeenCalled();
  });

  it("laisse le champ natif remonter un fichier même en succès sans le transmettre", () => {
    const onFile = vi.fn();
    const { rerender } = render(<FileUpload onFile={onFile} success="Fichier importé." />);
    // Précondition réelle : la zone est bien dans son état de succès.
    expect(libelle()).toHaveTextContent("Fichier importé.");
    fireEvent.change(champFichier(), { target: { files: [fichier("releve.pdf")] } });
    expect(onFile).not.toHaveBeenCalled();
    // Contrôle positif : hors succès, le même geste sur le même champ remonte le fichier.
    rerender(<FileUpload onFile={onFile} />);
    fireEvent.change(champFichier(), { target: { files: [fichier("releve.pdf")] } });
    expect(onFile).toHaveBeenCalledTimes(1);
  });
});
