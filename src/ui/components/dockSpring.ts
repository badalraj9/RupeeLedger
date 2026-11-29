export interface DockSpringState {
  position: number;
  velocity: number;
}

const frequency = 28;
const decay = frequency * 0.82;
const oscillation = Math.sqrt(frequency ** 2 - decay ** 2);

export function advanceDockSpring(
  state: DockSpringState,
  target: number,
  seconds: number,
): DockSpringState {
  // The closed-form damped spring keeps its velocity when the pointer changes direction.
  const displacement = state.position - target;
  const sineCoefficient = (state.velocity + decay * displacement) / oscillation;
  const angle = oscillation * seconds;
  const envelope = Math.exp(-decay * seconds);
  const wave = displacement * Math.cos(angle) + sineCoefficient * Math.sin(angle);
  const slope = oscillation * (sineCoefficient * Math.cos(angle) - displacement * Math.sin(angle));

  return {
    position: target + envelope * wave,
    velocity: envelope * (slope - decay * wave),
  };
}
