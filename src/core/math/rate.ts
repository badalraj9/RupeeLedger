import { divRoundHalfEven } from './round';
import type { Bps, Paise, Ppm } from '../types';

export function applyBps(amount: Paise, rateBps: Bps): Paise {
  return divRoundHalfEven(amount * rateBps, 10_000n);
}

export function applyPpm(amount: Paise, ratePpm: Ppm): Paise {
  return divRoundHalfEven(amount * ratePpm, 1_000_000n);
}
