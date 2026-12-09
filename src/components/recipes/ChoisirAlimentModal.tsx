import { useEffect, useState } from "react";
import { useFoods } from "../../hooks/useFoods";
import { useOuverture } from "../../hooks/useOuverture";
import type { Food } from "../../types/FoodType";
import { Modal } from "../modal/Modal";
import Button from "../ui/Button";
import LoadingDots from "../ui/LoadingDots";
import SearchBar from "../ui/SearchBar";
import "../../styles/components/choisirAliment.scss";

/* LE CHOIX DE L'ALIMENT D'UN INGRÉDIENT : la recherche dans les aliments, ceux de la table Ciqual
   et les aliments personnels, sans tenir compte des accents ; un clic sur le bon l'ajoute à la
   recette. Un aliment absent se crée sans quitter le formulaire : la fenêtre passe la main à celle
   de création (ChampsIngredients). */

// Les premiers aliments trouvés : au-delà, la recherche gagne à être précisée.
const LIMIT = 20;

// Le temps laissé à la frappe avant d'interroger le serveur.
const DELAI_FRAPPE = 300;

interface ChoisirAlimentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChoisi: (aliment: Food) => void;
  // Ouvre la création d'un aliment, à la place de cette fenêtre.
  onCreer: () => void;
}

export function ChoisirAlimentModal({ isOpen, onClose, onChoisi, onCreer }: ChoisirAlimentModalProps) {
  const { aliments, loading, error, fetch } = useFoods();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const message = !debouncedSearch
    ? "Tape le nom d'un aliment, même sans ses accents."
    : error
      ? "Les aliments n'ont pas pu être chargés."
      : "Aucun aliment ne correspond. Crée-le s'il manque.";

  // La recherche repart de zéro à chaque ouverture.
  useOuverture(isOpen, () => {
    setSearch("");
    setDebouncedSearch("");
  });

  useEffect(() => {
    if (search === debouncedSearch) return;
    const t = setTimeout(() => setDebouncedSearch(search), DELAI_FRAPPE);
    return () => clearTimeout(t);
  }, [search, debouncedSearch]);

  useEffect(() => {
    if (isOpen && debouncedSearch) void fetch({ search: debouncedSearch, limit: LIMIT });
  }, [isOpen, debouncedSearch, fetch]);

  const handleChoisi = (aliment: Food) => {
    onChoisi(aliment);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Ajouter un ingrédient"
      size="md"
      footer={
        <>
          <Button title="Annuler" variant="secondary" onClick={onClose} />
          <Button title="Créer un aliment" variant="secondary" onClick={onCreer} />
        </>
      }
    >
      <div className="choisir-aliment">
        <SearchBar value={search} onChange={setSearch} label="Rechercher un aliment" />
        {debouncedSearch && loading ? (
          <div className="choisir-aliment__etat">
            <LoadingDots />
          </div>
        ) : debouncedSearch && !error && aliments.length > 0 ? (
          <ul className="choisir-aliment__liste" aria-label="Aliments trouvés">
            {aliments.map((aliment) => (
              <li key={aliment.id}>
                <Button
                  title={aliment.name}
                  variant="ghost"
                  className="choisir-aliment__choix"
                  onClick={() => handleChoisi(aliment)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="choisir-aliment__etat">{message}</p>
        )}
      </div>
    </Modal>
  );
}
