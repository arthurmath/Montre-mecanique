/* Types partagés par tous les modules. */

/** Point ou vecteur du plan du mouvement (xs, ys), vu côté ponts. Sert aussi d'intervalle [bas, haut]. */
export type Vec2 = [number, number];
/** Point ou direction dans l'espace (x, y, z). */
export type Vec3 = [number, number, number];
/** Cercle [x, y, rayon]. */
export type Circle = [number, number, number];

export type SubId =
  | 'energie' | 'rouage' | 'echappement' | 'balancier' | 'minuterie'
  | 'bati' | 'auto' | 'habillage';

export type MovementPartId =
  | 'plate' | 'barrel' | 'mainspring' | 'arbor' | 'barrelCover'
  | 'crown' | 'stem' | 'windPinion' | 'slidingPinion' | 'crownWheel' | 'ratchet' | 'click'
  | 'center' | 'third' | 'fourth' | 'esc' | 'pallet' | 'roller' | 'balance' | 'hairspring' | 'cock'
  | 'palletBridge' | 'trainBridge' | 'barrelBridge' | 'autoBridge' | 'rotor'
  | 'cannon' | 'minuteWheel' | 'hourWheel' | 'hourHand' | 'minuteHand' | 'secondsHand';

export type WatchPartId = 'caseMiddle' | 'bezel' | 'crystal' | 'dial' | 'caseback' | 'bracelet';

export type PartId = MovementPartId | WatchPartId;
