import { useEffect, useState } from 'react';

/**
 * Temps restant (ms) avant un instant donné en heure SERVEUR.
 * `offset` = heure serveur − heure locale : le timer ne dépend donc pas
 * de l'horloge de la machine du joueur. Rafraîchi tous les 100 ms.
 */
export function useRemainingMs(target: number | null, offset: number): number {
  const compute = () =>
    target === null ? 0 : Math.max(0, target - (Date.now() + offset));
  const [remaining, setRemaining] = useState(compute);

  useEffect(() => {
    if (target === null) return;
    const tick = () =>
      setRemaining(Math.max(0, target - (Date.now() + offset)));
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [target, offset]);

  return target === null ? 0 : remaining;
}
