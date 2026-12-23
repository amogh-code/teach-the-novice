export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Nothing matches ${sel}`);
  return el;
};

type Props = Record<string, string | number | boolean | undefined | ((e: Event) => void)>;
/** Makes an element. Functions become listeners, everything else an attribute. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...kids: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === 'function') node.addEventListener(k, v);
    else if (v === true) node.setAttribute(k, '');
    else if (v !== undefined && v !== false) node.setAttribute(k, String(v));
  }
  node.append(...kids);
  return node;
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Remembers small things between visits, if the browser lets it. */
export const memory = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(`novice/${key}`);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(`novice/${key}`, value);
    } catch {
      // Private mode. Nothing important is lost.
    }
  },
};

/** A tap you can feel, on phones that can do it. */
export const buzz = (ms: number) => {
  if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(ms);
};
