/**
 * Diffusion des modifications aux clients connectés.
 *
 * Vela tourne en un seul processus : un compteur de version en mémoire suffit.
 * Chaque mutation l'incrémente ; les navigateurs qui écoutent `/api/events`
 * relisent alors l'espace de travail. Un compteur global (plutôt que par
 * espace) évite de faire circuler un identifiant à travers toute la couche
 * RPC ; le coût est un rafraîchissement supplémentaire dans la rare situation
 * où plusieurs espaces de travail seraient ouverts en même temps.
 */
type Listener = (version: number) => void;

const globalForEvents = globalThis as unknown as {
  __velaVersion?: number;
  __velaListeners?: Set<Listener>;
};

const listeners = (globalForEvents.__velaListeners ??= new Set<Listener>());

function readVersion() {
  return globalForEvents.__velaVersion ?? 0;
}

export function currentVersion() {
  return readVersion();
}

export function publishChange() {
  const next = readVersion() + 1;
  globalForEvents.__velaVersion = next;
  for (const listener of listeners) {
    try {
      listener(next);
    } catch (error) {
      console.error(error);
    }
  }
}

export function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
