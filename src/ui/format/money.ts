const PAISE_PER_RUPEE = 100n;

function groupIndianRupees(digits: string): string {
  if (digits.length <= 3) return digits;
  const groups: string[] = [];
  let remaining = digits.slice(0, -3);
  while (remaining.length > 2) {
    groups.unshift(remaining.slice(-2));
    remaining = remaining.slice(0, -2);
  }
  if (remaining.length > 0) groups.unshift(remaining);
  groups.push(digits.slice(-3));
  return groups.join(',');
}

/**
 * Formats paise as an Indian-grouped rupee amount for the display edge (R-406).
 * Pure string arithmetic keeps bigint values exact; no locale APIs are involved.
 */
export function formatPaise(paise: bigint): string {
  const negative = paise < 0n;
  const absolute = negative ? -paise : paise;
  const rupees = absolute / PAISE_PER_RUPEE;
  const fraction = (absolute % PAISE_PER_RUPEE).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${groupIndianRupees(rupees.toString())}.${fraction}`;
}
