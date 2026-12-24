/** A real picture of the lesson: the phone's on phones, the laptop's on laptops. */
export function shot(name: string, alt: string): HTMLPictureElement {
  const box = document.createElement('picture');
  box.innerHTML =
    `<source media="(max-width: 760px)" srcset="./pics/${name}-p.webp" width="780" height="1688" />` +
    `<img src="./pics/${name}.webp" width="1500" height="950" loading="lazy" decoding="async" />`;
  box.querySelector('img')!.alt = alt;
  return box;
}
