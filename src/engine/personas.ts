import type { Persona } from './mind.ts';

/** The four regulars. Each one makes a different kind of teaching fail. */
export const PERSONAS: readonly Persona[] = [
  {
    id: 'ira',
    name: 'Ira',
    attention: 1,
    trust: 0.9,
    grip: 0.05,
    fade: 0.5,
    slip: 0.03,
    wobble: 0.1,
    leap: 1.15,
    nerve: 1,
  },
  {
    id: 'kabir',
    name: 'Kabir',
    attention: 0.75,
    trust: 0.8,
    grip: 0.15,
    fade: 0.42,
    slip: 0.01,
    wobble: 0.25,
    leap: 0.8,
    nerve: 0.35,
  },
  {
    id: 'noor',
    name: 'Noor',
    attention: 0.95,
    trust: 0.9,
    grip: 0.05,
    fade: 0.95,
    slip: 0.03,
    wobble: 0.15,
    leap: 1,
    nerve: 0.8,
  },
  {
    id: 'teo',
    name: 'Teo',
    attention: 0.7,
    trust: 0.35,
    grip: 0.6,
    fade: 0.5,
    slip: 0.02,
    wobble: 0.05,
    leap: 1,
    nerve: 1,
  },
];

export const persona = (id: string): Persona => PERSONAS.find((p) => p.id === id) ?? PERSONAS[0]!;
