export interface Admin {
  id: string;
  email: string;
  name: string;
  // Le poste de la personne (« Comptabilité », « Direction »…), facultatif ; null sinon. Le
  // serveur rend toujours le champ.
  job_title: string | null;
}
