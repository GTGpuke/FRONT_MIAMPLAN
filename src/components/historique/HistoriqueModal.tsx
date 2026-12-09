import { useEffect, useState } from "react";
import { HistoriqueAPI } from "../../api/historique";
import { useAuth } from "../../contexts/AuthContext";
import {
  type EvenementAffiche as Evenement,
  estSecret,
  formaterValeur,
  heureLisible,
  jourLisible,
  libelleAction,
  libelleAuteur,
  libelleChamp,
  champsUtiles,
  estMontant,
  RIEN,
  regrouper,
  resumeChamps,
  tonAction,
  tronquer,
} from "../../lib/historique";
import type { EntiteSuivie, EntreeHistorique } from "../../types/HistoriqueType";
import { Modal } from "../modal/Modal";
import Alert from "../ui/Alert";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { ChevronDownIcon, ChevronUpIcon } from "../ui/icons";
import LoadingDots from "../ui/LoadingDots";
import SearchBar from "../ui/SearchBar";
import Select from "../ui/Select";
import "../../styles/components/historique.scss";

/* HISTORIQUE d'une fiche : qui a fait quoi, quand, et ce que valait le champ avant.
 *
 * UN SEUL COMPOSANT POUR TOUTES LES ENTITÉS SUIVIES. Ce qui change d'une fiche à l'autre, c'est l'entité et
 * l'identifiant ; la mise en forme des champs et des valeurs vit dans lib/historique.ts.
 *
 * TROIS COUCHES, et le découpage n'est pas décoratif :
 *   • la MODALE ne monte son contenu qu'à l'ouverture, donc ne demande rien tant que personne
 *     n'a cliqué : une fiche s'affiche des dizaines de fois pour un historique consulté une ;
 *   • le CONTENU tient les filtres et la barre d'outils ;
 *   • la LISTE est remontée à chaque changement de filtre, grâce à une clé. C'est ce qui permet
 *     de repartir d'un état neuf sans jamais remettre à zéro depuis un effet, ce que le linter
 *     React refuse à juste titre et qui provoque des cascades de rendu.
 *
 * TOUT EST FILTRÉ CÔTÉ SERVEUR. Filtrer la page déjà chargée aurait affiché « aucun résultat »
 * alors que la réponse se trouvait dans la page suivante : sur une fiche qui accumule des
 * centaines d'entrées, c'est un mensonge, pas une approximation.
 *
 * LA FRISE EST REPLIÉE PAR DÉFAUT. Une ligne par événement, son détail à la demande : c'est la
 * seule forme qui reste lisible à deux cents entrées, et neuf fois sur dix on cherche QUAND et
 * PAR QUI, pas la valeur exacte d'un champ.
 */

interface HistoriqueModalProps {
  isOpen: boolean;
  onClose: () => void;
  entite: EntiteSuivie;
  // Clé primaire de la fiche, quel qu'en soit le type (UUID, entier).
  id: string;
  // Ce que la fenêtre annonce : « Historique : AB-12 », par exemple.
  sujet: string;
}

interface Filtres {
  recherche: string;
  action: string;
  auteur: string;
  ordre: string;
}

const PAR_PAGE = 25;

const MESSAGE_ERREUR = "L'historique n'a pas pu être chargé.";

/* ⚠ « TOUT » A UNE VRAIE VALEUR, et surtout pas la chaîne vide. Le libellé de ces champs FLOTTE :
   il ne monte au-dessus de la valeur que si le champ se considère rempli. Avec une valeur vide,
   le libellé resterait centré, PAR-DESSUS le texte affiché, et les deux se superposeraient. C'est
   un piège du composant partagé, pas une préférence d'écriture. */
const TOUT = "tout";

const FILTRES_VIDES: Filtres = { recherche: "", action: TOUT, auteur: TOUT, ordre: "recent" };

const ACTIONS = [
  { value: TOUT, label: "Tous les événements" },
  { value: "updated", label: "Modifications" },
  { value: "created", label: "Créations" },
  { value: "deleted", label: "Suppressions" },
];

const AUTEURS = [
  { value: TOUT, label: "Tous les auteurs" },
  { value: "admin", label: "Administrateurs" },
  { value: "systeme", label: "Automatique" },
];

const ORDRES = [
  { value: "recent", label: "Plus récent d'abord" },
  { value: "ancien", label: "Plus ancien d'abord" },
];

// Le temps laissé à la frappe avant d'interroger le serveur : une requête par touche serait
// inutile, et la liste clignoterait à chaque lettre.
const DELAI_FRAPPE = 350;

export function HistoriqueModal({ isOpen, onClose, entite, id, sujet }: HistoriqueModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Historique : ${sujet}`} size="lg">
      {isOpen ? <ContenuHistorique entite={entite} id={id} /> : null}
    </Modal>
  );
}

function ContenuHistorique({ entite, id }: { entite: EntiteSuivie; id: string }) {
  const [saisie, setSaisie] = useState("");
  const [filtres, setFiltres] = useState<Filtres>(FILTRES_VIDES);

  /* La recherche attend une pause dans la frappe. Le setState vit dans le minuteur, donc hors du
     corps de l'effet : c'est une synchronisation avec une horloge, pas une cascade de rendu. */
  useEffect(() => {
    const minuteur = setTimeout(() => {
      setFiltres((actuels) =>
        actuels.recherche === saisie ? actuels : { ...actuels, recherche: saisie }
      );
    }, DELAI_FRAPPE);
    return () => clearTimeout(minuteur);
  }, [saisie]);

  const handleFiltreChange = (champ: keyof Filtres) => (valeur: string) =>
    setFiltres((actuels) => ({ ...actuels, [champ]: valeur }));

  const filtresActifs =
    filtres.recherche !== "" || filtres.action !== TOUT || filtres.auteur !== TOUT;

  function handleEffacerFiltres() {
    setSaisie("");
    setFiltres(FILTRES_VIDES);
  }

  return (
    <div className="hist">
      <div className="hist__outils">
        <SearchBar
          value={saisie}
          onChange={setSaisie}
          label="Rechercher un auteur, une valeur…"
        />
        <div className="hist__filtres">
          <Select
            label="Événement"
            options={ACTIONS}
            value={filtres.action}
            onChange={handleFiltreChange("action")}
          />
          <Select
            label="Auteur"
            options={AUTEURS}
            value={filtres.auteur}
            onChange={handleFiltreChange("auteur")}
          />
          <Select label="Ordre" options={ORDRES} value={filtres.ordre} onChange={handleFiltreChange("ordre")} />
        </div>
      </div>

      {/* La clé porte les filtres : en changer remonte la liste, qui repart d'un état neuf. */}
      <ListeHistorique
        key={`${filtres.recherche}|${filtres.action}|${filtres.auteur}|${filtres.ordre}`}
        entite={entite}
        id={id}
        filtres={filtres}
        filtresActifs={filtresActifs}
        onEffacer={handleEffacerFiltres}
      />
    </div>
  );
}

interface ListeProps {
  entite: EntiteSuivie;
  id: string;
  filtres: Filtres;
  filtresActifs: boolean;
  onEffacer: () => void;
}

function ListeHistorique({ entite, id, filtres, filtresActifs, onEffacer }: ListeProps) {
  const { token } = useAuth();
  const [entrees, setEntrees] = useState<EntreeHistorique[]>([]);
  const [encore, setEncore] = useState(false);
  const [total, setTotal] = useState(0);
  // On monte EN CHARGEANT : la première page part au montage, il n'y a pas d'état « au repos ».
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [deplies, setDeplies] = useState<string[]>([]);

  const parametres = {
    limit: PAR_PAGE,
    ...(filtres.recherche ? { search: filtres.recherche } : {}),
    ...(filtres.action !== TOUT ? { action: filtres.action } : {}),
    ...(filtres.auteur !== TOUT ? { author: filtres.auteur } : {}),
    ...(filtres.ordre === "ancien" ? { order: "oldest" as const } : {}),
  };

  useEffect(() => {
    if (!token) return;
    // Une fenêtre refermée pendant l'appel ne doit pas écrire dans un composant démonté.
    let annule = false;
    HistoriqueAPI.get(token, entite, id, parametres)
      .then((page) => {
        if (annule) return;
        setEntrees(page.entries);
        setEncore(page.has_more);
        setTotal(page.total);
      })
      .catch(() => {
        if (!annule) setErreur(MESSAGE_ERREUR);
      })
      .finally(() => {
        if (!annule) setChargement(false);
      });
    return () => {
      annule = true;
    };
    // Les filtres vivent dans la CLÉ du composant : un changement le remonte, il n'a donc pas à
    // figurer ici, et l'effet ne se rejoue jamais sur une liste déjà chargée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, entite, id]);

  function handleChargerPlus() {
    const dernier = entrees[entrees.length - 1];
    if (!token || !dernier) return;
    setChargement(true);
    setErreur(null);
    HistoriqueAPI.get(token, entite, id, { ...parametres, cursor: dernier.id })
      .then((page) => {
        // On AJOUTE : la page demandée prolonge toujours celle qui est affichée.
        setEntrees((precedentes) => [...precedentes, ...page.entries]);
        setEncore(page.has_more);
      })
      .catch(() => setErreur(MESSAGE_ERREUR))
      .finally(() => setChargement(false));
  }

  function handleBasculer(cle: string) {
    setDeplies((actuels) =>
      actuels.includes(cle) ? actuels.filter((c) => c !== cle) : [...actuels, cle]
    );
  }

  const evenements = regrouper(entrees);
  const vide = !chargement && !erreur && evenements.length === 0;
  /* Une panne qui laisse la liste vide ne se compte pas : « 0 événement » à côté de l'alerte
     dirait une fiche sans histoire, ce qu'on ne sait pas. */
  const compte =
    chargement && entrees.length === 0
      ? "Chargement…"
      : erreur && entrees.length === 0
        ? null
        : `${total} ${total > 1 ? "événements" : "événement"}`;

  return (
    <>
      <div className="hist__barre">
        <span className="hist__compte">{compte}</span>
        {/* Pas de doublon : quand la liste est vide, l'effacement est proposé au milieu de
            l'écran, là où le regard se porte, et non dans la barre. */}
        {filtresActifs && evenements.length > 0 && (
          <Button title="Effacer les filtres" variant="text" size="sm" onClick={onEffacer} />
        )}
      </div>

      {erreur && <Alert variant="error" message={erreur} />}

      {/* DEUX vides qui ne disent pas la même chose : une fiche sans histoire, et une recherche
          sans résultat. Les confondre laisserait croire qu'il ne s'est jamais rien passé. */}
      {vide && filtresActifs && (
        <div className="hist__vide">
          <p>Aucun événement ne correspond à ces filtres.</p>
          <Button title="Effacer les filtres" variant="secondary" size="sm" onClick={onEffacer} />
        </div>
      )}
      {vide && !filtresActifs && (
        <p className="hist__vide">
          Aucune action enregistrée pour cette fiche. L'historique ne remonte pas avant sa mise en
          place : ce qui s'est passé auparavant n'a été gardé nulle part.
        </p>
      )}

      {evenements.length > 0 && (
        <ol className="hist__liste">
          {evenements.map((evenement, rang) => (
            <LigneEvenement
              key={evenement.cle}
              evenement={evenement}
              entite={entite}
              deplie={deplies.includes(evenement.cle)}
              onBasculer={() => handleBasculer(evenement.cle)}
              // Le séparateur n'apparaît qu'au changement de jour : le répéter serait du bruit.
              nouveauJour={
                rang === 0 ||
                jourLisible(evenements[rang - 1].occurred_at) !== jourLisible(evenement.occurred_at)
              }
            />
          ))}
        </ol>
      )}

      {chargement && <LoadingDots />}

      {encore && !chargement && (
        <div className="hist__plus">
          <Button
            title="Voir les entrées suivantes"
            variant="secondary"
            size="sm"
            onClick={handleChargerPlus}
          />
        </div>
      )}
    </>
  );
}

/* LA TRANSITION D'UN CHAMP.
 *
 * ZÉRO N'EST PAS RIEN, et c'est la distinction que l'écran doit rendre : un montant qui tombe à
 * zéro se lit « 3 € → 0 € », un champ vidé se lit « 3 € → (vide) ». Laisser un blanc d'un côté
 * les confondrait, et ferait en prime pendre la flèche dans le vide.
 *
 * UNE CRÉATION OU UNE SUPPRESSION n'est pas une transition : c'est un instantané. On y montre la
 * valeur seule, sans flèche ni « (vide) » sur quinze lignes d'affilée.
 *
 * Sur la ligne résumée, les valeurs longues sont COUPÉES et portent leur texte entier en
 * infobulle : une frise n'est pas faite pour lire un paragraphe. Le détail déplié (`entier`) les
 * montre en ENTIER : c'est là qu'on vient les lire, et une infobulle ne se lit ni au clavier ni
 * au doigt. */
function Transition({
  changement,
  montant,
  instantane,
  entier = false,
}: {
  changement: { avant: unknown; apres: unknown };
  montant: boolean;
  instantane: boolean;
  entier?: boolean;
}) {
  if (estSecret(changement)) {
    return <span className="hist__secret">modifié, contenu non conservé</span>;
  }

  const avant = formaterValeur(changement.avant, montant);
  const apres = formaterValeur(changement.apres, montant);
  const montrer = (valeur: string) => (entier ? valeur : tronquer(valeur));
  const bulle = (valeur: string) => (entier ? undefined : valeur);

  if (instantane) {
    /* La valeur est celle qui EXISTE : une création la range dans l'après, une suppression garde
       parfois la sienne dans l'avant. Et il y en a forcément une : les champs viennent tous de
       champsUtiles, qui n'en retient un que si son avant et son après se formatent DIFFÉREMMENT,
       ce que deux valeurs vides ne font pas ; le cas où les deux sont nulles est un secret, et il
       est traité plus haut. Inutile, donc, de prévoir ici un « (vide) » que rien ne peut produire. */
    const valeur = apres || avant;
    return (
      <span className="hist__valeurs">
        <span className="hist__apres" title={bulle(valeur)}>
          {montrer(valeur)}
        </span>
      </span>
    );
  }

  return (
    <span className="hist__valeurs">
      {avant === "" ? (
        <span className="hist__secret">{RIEN}</span>
      ) : (
        <span className="hist__avant" title={bulle(avant)}>
          {montrer(avant)}
        </span>
      )}
      <span className="hist__fleche" aria-hidden="true">
        →
      </span>
      {apres === "" ? (
        <span className="hist__secret">{RIEN}</span>
      ) : (
        <span className="hist__apres" title={bulle(apres)}>
          {montrer(apres)}
        </span>
      )}
    </span>
  );
}

function LigneEvenement({
  evenement,
  entite,
  deplie,
  onBasculer,
  nouveauJour,
}: {
  evenement: Evenement;
  entite: EntiteSuivie;
  deplie: boolean;
  onBasculer: () => void;
  nouveauJour: boolean;
}) {
  const champs = champsUtiles(evenement.changes);
  /* UN SEUL CHAMP : la transition tient sur la ligne, on la MONTRE. Il n'y a alors rien de plus à
     déplier, donc ni chevron ni bouton : promettre une ouverture qui n'ajoute rien est pire que
     de ne rien promettre. */
  const unique = champs.length === 1 ? champs[0] : null;
  const detaillable = champs.length > 1;
  const resume = resumeChamps(entite, evenement.changes);
  const nomsComplets = champs.map(([champ]) => libelleChamp(entite, champ)).join(", ");
  /* Une création ou une suppression porte un INSTANTANÉ, pas un avant/après : il n'y a rien
     eu avant, et l'écrire « (vide) → x » sur quinze lignes n'apprendrait rien. */
  const instantane = evenement.action === "created" || evenement.action === "deleted";

  return (
    <>
      {nouveauJour && (
        <li className="hist__jour">
          <span>{jourLisible(evenement.occurred_at)}</span>
        </li>
      )}
      <li className={`hist__entree hist__entree--${evenement.action}`}>
        {/* TOUTE LA LIGNE est le bouton : la cible est large, et rien n'oblige à viser un chevron
            de douze pixels. Un événement sans détail n'est pas cliquable, pour ne pas promettre
            un dépliage qui n'afficherait rien. */}
        <button
          type="button"
          className="hist__tete"
          onClick={detaillable ? onBasculer : undefined}
          aria-expanded={detaillable ? deplie : undefined}
          disabled={!detaillable}
        >
          <Badge
            label={libelleAction(evenement.action)}
            variant={tonAction(evenement.action)}
            icon={null}
          />
          <span className="hist__auteur">{libelleAuteur(evenement)}</span>

          {/* CE QUI A CHANGÉ, sans avoir à ouvrir. Un champ : sa transition. Plusieurs : leurs
              noms, et le reste compté. « 3 champs » n'apprendrait rien à personne. */}
          {unique && (
            <span className="hist__resume">
              <span className="hist__champ-nom">{libelleChamp(entite, unique[0])}</span>
              <Transition
                changement={unique[1]}
                montant={estMontant(entite, unique[0])}
                instantane={instantane}
              />
            </span>
          )}
          {detaillable && (
            /* La liste ENTIÈRE en infobulle : si la largeur la coupe, les points de suspension
               disent qu'il manque quelque chose, et le survol le donne sans déplier. */
            <span className="hist__resume hist__resume--noms" title={nomsComplets}>
              {resume.noms.join(", ")}
              {resume.reste > 0 ? ` et ${resume.reste} autre${resume.reste > 1 ? "s" : ""}` : ""}
            </span>
          )}
          <time className="hist__heure" dateTime={evenement.occurred_at}>
            {heureLisible(evenement.occurred_at)}
          </time>
          {detaillable && (
            <span className="hist__chevron" aria-hidden="true">
              {deplie ? <ChevronUpIcon /> : <ChevronDownIcon />}
            </span>
          )}
        </button>

        {detaillable && deplie && (
          <ul className="hist__champs">
            {champs.map(([champ, changement]) => (
              <li key={champ} className="hist__champ">
                <span className="hist__champ-nom">{libelleChamp(entite, champ)}</span>
                <Transition
                  changement={changement}
                  montant={estMontant(entite, champ)}
                  instantane={instantane}
                  entier
                />
              </li>
            ))}
          </ul>
        )}
      </li>
    </>
  );
}
