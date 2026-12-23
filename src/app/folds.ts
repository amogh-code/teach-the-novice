import { el } from './dom.ts';

const link = (text: string, href: string) =>
  `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;

/** Everything you might want to check, folded away until you ask for it. */
export function folds(): HTMLElement[] {
  const fold = (title: string, html: string) => {
    const body = el('div', { class: 'inside' });
    body.innerHTML = html;
    return el('details', {}, el('summary', { 'data-touch': true }, title), body);
  };
  return [
    fold(
      'How she thinks',
      `<p>Every step of a sum is a question she has to answer: which column, which bottom, which sign. For each one, the engine builds every short rule she could be using, checks which ones are right, and gives each a chance.</p>
       <p>An example you show speaks against the rules that don’t fit it. Overnight that evidence fades, and the old favourites creep back. Seeing it again on another day makes it last.</p>
       <p>She holds one rule at a time and keeps it until something contradicts it. A bubble is one whole way of doing the sum. A solid bubble gets everything right.</p>
       <p>There is no language model and no server. It all runs on this page.</p>`,
    ),
    fold(
      'Checked against real children',
      `<p>In 1985 Kurt VanLehn listed 78 different mistakes found in the subtraction work of 1,147 pupils. The engine can hold the same rule for 52 of them, and those cover 484 of the 541 times a mistake was seen. They are the ones with a blue edge above.</p>
       <p>One caution: the list of things she can notice about a column comes from the same report. So this shows the engine can make these mistakes. It does not show it would have predicted them.</p>
       <p>Borrowing and fractions lean most on published error counts. In the other subjects the kinds of mistake come from research, but how common each one is was set by hand.</p>`,
    ),
    fold(
      'Where it comes from',
      `<ul>
        <li>${link('VanLehn 1985', 'https://apps.dtic.mil/sti/pdfs/ADA169361.pdf')}: the 78 mistakes, and the idea that pupils build rules from examples.</li>
        <li>${link('Goodman and others 2008', 'https://pubmed.ncbi.nlm.nih.gov/21635333/')}: beliefs as short rules with chances.</li>
        <li>${link('Bonawitz and others 2014', 'https://cocosci.dreamhosters.com/Liz/BonawitzWSLS.pdf')}: keep a rule until it fails, then try another.</li>
        <li>${link('Siegler and Pyke 2013', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4103412')}: which fraction sums go wrong.</li>
        <li>${link('Chen and Rao 2007', 'https://carlsonschool.umn.edu/sites/carlsonschool.umn.edu/files/2024-06/Chen%20and%20Rao%202007.pdf')}: most people add percentages.</li>
        <li>${link('Booth and others 2014', 'https://files.eric.ed.gov/fulltext/EJ1059995.pdf')}: mistakes in algebra.</li>
        <li>${link('Kobayashi 2019', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6336728')}: people who teach something learn it better.</li>
      </ul>`,
    ),
    fold(
      'What it can’t do',
      `<ul>
        <li>She is a model, not a child. Nobody has compared a week with her to a week with a real pupil.</li>
        <li>How fast she forgets, and how hard each example hits, were set by hand so that a week feels like a week.</li>
        <li>She only learns from sums and choices. She can’t read what you would say out loud.</li>
      </ul>`,
    ),
  ];
}
