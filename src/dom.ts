/* Accès au DOM : sélection typée, avec erreur explicite si un élément attendu manque dans la page. */

export function $opt<E extends Element = HTMLElement>(selector: string): E | null {
  return document.querySelector<E>(selector);
}

export function $<E extends Element = HTMLElement>(selector: string): E {
  const el = $opt<E>(selector);
  if (!el) throw new Error(`Élément introuvable : ${selector}`);
  return el;
}

export const $$ = <E extends Element = HTMLElement>(selector: string, root: ParentNode = document): E[] =>
  [...root.querySelectorAll<E>(selector)];
