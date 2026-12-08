import type { ReactNode } from "react";

/* L'en-tête d'une page, comme ceux de la maquette : un surtitre (un compte, une date), le grand
   titre, dont un mot passé en <em> prend l'italique, et à droite la recherche et les boutons. Les
   styles vivent dans styles/layout.scss. */

interface PageHeaderProps {
  // Du texte, ou « Mes <em>aliments</em> » pour le mot en italique.
  title: ReactNode;
  // La ligne au-dessus du titre. Une chaîne vide garde sa place, le temps qu'elle se charge.
  eyebrow?: string;
  // La recherche et les boutons de la page, à droite du titre.
  actions?: ReactNode;
}

export function PageHeader({ title, eyebrow, actions }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div className="page-header__texte">
        <h1 className="page-header__title">{title}</h1>
        {eyebrow !== undefined && <p className="page-header__surtitre">{eyebrow}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}
