// Mise en place commune des tests : matchers jest-dom, nettoyage du DOM entre les tests
// et gabarits des API navigateur absentes de jsdom.
import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
});

/* Plafond d'attente des utilitaires asynchrones (waitFor, findBy*). Le défaut d'une seconde
   est trop court quand la suite entière tourne en parallèle : ce n'est pas le produit qui est
   lent, c'est la machine qui monte un environnement jsdom par fichier. Un test correct ne
   consomme pas ce plafond, il n'attend que ce qu'il faut. */
configure({ asyncUtilTimeout: 5000 });

// jsdom n'implémente ni matchMedia, ni les observateurs, ni scrollTo : gabarits neutres
// pour que les composants qui les utilisent se montent sans erreur.
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

class ObserverStub {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn(() => []);
  root = null;
  rootMargin = "";
  thresholds = [];
}

Object.defineProperty(window, "IntersectionObserver", { writable: true, value: ObserverStub });
Object.defineProperty(window, "ResizeObserver", { writable: true, value: ObserverStub });

window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
Element.prototype.scrollIntoView = vi.fn();
