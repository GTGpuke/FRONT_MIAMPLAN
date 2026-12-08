import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/* NON-RÉGRESSION du SERVICE des fichiers statiques en production (nginx.conf).

   Ces règles ne se voient JAMAIS en développement : le serveur de Vite sert les fichiers et rien
   ne s'interpose entre le navigateur et le backend. En production, c'est l'image nginx qui sert
   l'application et relaie l'API, et ses défauts sont tout autres : un en-tête de sécurité perdu
   dans un bloc, une page d'entrée gardée en cache après un déploiement, une adresse rafraîchie
   qui répond 404. Aucun test d'écran ne les verrait.

   Règle de lecture : si l'un de ces tests casse, ce n'est PAS le test qu'il faut adapter. C'est
   soit un changement volontaire à acter, soit une régression. */

const nginx = fs.readFileSync(path.resolve(__dirname, "../../nginx.conf"), "utf8");

// La configuration sans ses commentaires : une directive citée dans une explication ne compte pas.
const directives = nginx
  .split(/\r?\n/)
  .filter((ligne) => !ligne.trim().startsWith("#"))
  .join("\n");

/* Corps de chaque bloc « location », commentaires retirés : un bloc se referme sur l'accolade
   alignée avec son ouverture, pas sur la première venue. */
function blocsLocation(): string[] {
  const lignes = directives.split("\n");
  const blocs: string[] = [];
  for (let i = 0; i < lignes.length; i++) {
    if (!/^\s*location .*\{\s*$/.test(lignes[i])) continue;
    const marge = lignes[i].match(/^\s*/)?.[0] ?? "";
    const corps = [lignes[i]];
    for (let j = i + 1; j < lignes.length; j++) {
      corps.push(lignes[j]);
      if (lignes[j] === `${marge}}`) break;
    }
    blocs.push(corps.join("\n"));
  }
  return blocs;
}

function bloc(entete: string): string {
  const trouve = blocsLocation().find((b) => b.trimStart().startsWith(`location ${entete} {`));
  expect(trouve, `Le bloc « location ${entete} » a disparu de nginx.conf.`).toBeDefined();
  return trouve ?? "";
}

const EN_TETES_DE_SECURITE = [
  'add_header X-Content-Type-Options "nosniff" always;',
  'add_header X-Frame-Options "SAMEORIGIN" always;',
  'add_header Referrer-Policy "strict-origin-when-cross-origin" always;',
  `add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'" always;`,
];

describe("service de l'application", () => {
  it("écoute sur le port du conteneur et sert le dossier construit par Vite", () => {
    expect(directives).toMatch(/^\s*listen 8080;$/m);
    expect(directives).toMatch(/^\s*root \/usr\/share\/nginx\/html;$/m);
    expect(directives).toMatch(/^\s*index index\.html;$/m);
  });

  it("déclare les quatre blocs attendus, et pas un de plus", () => {
    const entetes = blocsLocation().map((b) => b.split("\n")[0].trim());
    expect(entetes).toEqual([
      "location = /health {",
      "location /api/ {",
      "location /assets/ {",
      "location / {",
    ]);
  });

  it("compresse les réponses textuelles", () => {
    expect(directives).toMatch(/^\s*gzip on;$/m);
    const types = directives.match(/^\s*gzip_types (.*);$/m)?.[1] ?? "";
    for (const type of ["text/css", "application/javascript", "application/json", "image/svg+xml"]) {
      expect(types, `type ${type} non compressé`).toContain(type);
    }
  });
});

describe("en-têtes de sécurité", () => {
  it("pose les quatre en-têtes au niveau du serveur", () => {
    // Le niveau du serveur : avant le premier bloc « location ».
    const serveur = directives.slice(0, directives.indexOf("location "));
    for (const entete of EN_TETES_DE_SECURITE) {
      expect(serveur).toContain(entete);
    }
  });

  /* Piège nginx : dès qu'un bloc pose un add_header, il n'hérite PLUS de ceux du niveau serveur
     (comportement documenté). Chaque bloc qui en pose un doit donc reposer les trois en-têtes de
     sécurité, sans quoi les fichiers qu'il sert partent sans eux, en silence. */
  it("repose les quatre en-têtes dans chaque bloc qui pose un en-tête", () => {
    const blocs = blocsLocation().filter((b) => b.includes("add_header"));
    expect(blocs.map((b) => b.split("\n")[0].trim())).toEqual([
      "location /assets/ {",
      "location / {",
    ]);
    for (const corps of blocs) {
      for (const entete of EN_TETES_DE_SECURITE) {
        expect(corps, `en-tête manquant dans « ${corps.split("\n")[0].trim()} »`).toContain(entete);
      }
    }
  });

  // « always » : l'en-tête part aussi sur les réponses d'erreur (404, 500), pas seulement sur les 200.
  it("pose chaque en-tête de sécurité sur toutes les réponses, erreurs comprises", () => {
    const poses = directives
      .split("\n")
      .filter((ligne) =>
        /add_header (X-Content-Type-Options|X-Frame-Options|Referrer-Policy|Content-Security-Policy)/.test(ligne)
      );
    expect(poses.length).toBe(12);
    for (const ligne of poses) {
      expect(ligne.trim().endsWith("always;"), ligne.trim()).toBe(true);
    }
  });

  // La version de nginx ne s'annonce pas : elle dirait à qui cherche quelles failles essayer.
  it("tait la version de nginx", () => {
    const serveur = directives.slice(0, directives.indexOf("location "));
    expect(serveur).toContain("server_tokens off;");
  });

  /* Le jeton de session vit dans le stockage du navigateur : la CSP n'autorise que l'origine du
     front pour les scripts et les appels, et n'accepte aucun objet embarqué. */
  it("n'autorise que l'origine du front pour les scripts et les appels", () => {
    expect(directives).toContain("script-src 'self';");
    expect(directives).toContain("connect-src 'self';");
    expect(directives).toContain("object-src 'none';");
  });
});

describe("contrôle de santé", () => {
  // Interrogé par le déploiement : une adresse exacte, qui répond sans toucher à l'application.
  it("répond « ok » sur /health, en texte, sans écrire dans le journal d'accès", () => {
    const sante = bloc("= /health");
    expect(sante).toContain('return 200 "ok\\n";');
    expect(sante).toContain("default_type text/plain;");
    expect(sante).toContain("access_log off;");
  });
});

describe("relais de l'API", () => {
  /* Le navigateur appelle /api sur l'origine du front, nginx relaie vers le backend : aucun
     réglage CORS à tenir côté navigateur. Le chemin est gardé tel quel (/api/ vers /api/). */
  it("relaie /api/ vers le backend en gardant le chemin", () => {
    const relais = bloc("/api/");
    expect(relais).toMatch(/proxy_pass http:\/\/[^/\s;]+:3000\/api\/;/);
    expect(relais).toContain("proxy_http_version 1.1;");
  });

  // Sans ces en-têtes, le backend ne voit que l'adresse de nginx : ses limites par adresse
  // (tentatives de connexion) s'appliqueraient à tout le monde à la fois.
  it("transmet au backend l'hôte, l'adresse et le protocole d'origine", () => {
    const relais = bloc("/api/");
    expect(relais).toContain("proxy_set_header Host $host;");
    expect(relais).toContain("proxy_set_header X-Real-IP $remote_addr;");
    expect(relais).toContain("proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;");
    expect(relais).toContain("proxy_set_header X-Forwarded-Proto $scheme;");
  });

  it("n'attend pas indéfiniment un backend injoignable", () => {
    const delai = bloc("/api/").match(/proxy_connect_timeout\s+(\d+)s;/);
    expect(delai, "proxy_connect_timeout a disparu du relais.").not.toBeNull();
    expect(Number(delai?.[1])).toBeLessThanOrEqual(30);
  });

  // Les réponses de l'API ne se mettent pas en cache côté navigateur par la faute du relais.
  it("ne pose aucun en-tête de cache sur les réponses de l'API", () => {
    expect(bloc("/api/")).not.toContain("add_header");
    expect(bloc("/api/")).not.toContain("expires");
  });
});

describe("fichiers versionnés", () => {
  /* Vite donne aux fichiers de /assets/ un nom haché : leur contenu ne change jamais sous le
     même nom, ils se gardent donc longtemps. Un fichier absent répond 404, et non la page
     d'entrée, qu'un navigateur tenterait d'exécuter comme un script. */
  it("garde /assets/ en cache long et immuable", () => {
    const assets = bloc("/assets/");
    expect(assets).toContain("expires 1y;");
    expect(assets).toContain('add_header Cache-Control "public, immutable";');
  });

  it("répond 404 pour un fichier versionné absent, sans retomber sur la page d'entrée", () => {
    const assets = bloc("/assets/");
    expect(assets).toContain("try_files $uri =404;");
    expect(assets).not.toContain("index.html");
  });
});

describe("application à page unique", () => {
  /* Le routage se fait dans le navigateur : une adresse rafraîchie (/articles/…) ne correspond à
     aucun fichier et doit retomber sur index.html, sinon F5 répond 404. */
  it("fait retomber toute adresse inconnue sur index.html", () => {
    expect(bloc("/")).toContain("try_files $uri $uri/ /index.html;");
  });

  /* no-cache = mise en cache AVEC revalidation à chaque fois : la page d'entrée suit chaque
     déploiement. Gardée en cache, elle pointerait vers des fichiers hachés qui n'existent plus. */
  it("fait revalider la page d'entrée à chaque visite, sans la garder longtemps", () => {
    const entree = bloc("/");
    expect(entree).toContain('add_header Cache-Control "no-cache";');
    expect(entree).not.toContain("immutable");
    expect(entree).not.toContain("expires");
  });
});
