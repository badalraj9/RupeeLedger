export function divisionByZeroError(): Error {
  const error = new Error('Division by zero');
  error.name = 'DivisionByZero';
  return error;
}

export function divRoundHalfEven(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw divisionByZeroError();

  const negative = (numerator < 0n) !== (denominator < 0n);
  const numeratorMagnitude = numerator < 0n ? -numerator : numerator;
  const denominatorMagnitude = denominator < 0n ? -denominator : denominator;
  const quotient = numeratorMagnitude / denominatorMagnitude;
  const remainder = numeratorMagnitude % denominatorMagnitude;
  const doubledRemainder = remainder * 2n;

  let roundedMagnitude = quotient;
  if (
    doubledRemainder > denominatorMagnitude ||
    (doubledRemainder === denominatorMagnitude && quotient % 2n !== 0n)
  ) {
    roundedMagnitude += 1n;
  }

  return negative ? -roundedMagnitude : roundedMagnitude;
}
