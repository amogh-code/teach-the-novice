import { bracketsView, equationsView, percentView, slopesView } from './algebra.ts';
import { fractionsView, negativesView, orderView, subtractionView } from './number.ts';
import type { View } from './view.ts';

export const VIEWS: Readonly<Record<string, View>> = {
  subtraction: subtractionView,
  negatives: negativesView,
  fractions: fractionsView,
  order: orderView,
  percent: percentView,
  equations: equationsView,
  brackets: bracketsView,
  slopes: slopesView,
};
