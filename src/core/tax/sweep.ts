import { AuditBuilder } from '../audit/builder';
import type { AuditStep, Paise, Result, SalarySweepPoint, TaxInput } from '../types';
import { computeTax } from './compute';

const SALARY_SWEEP_STEP_PAISE = 1_000n * 100n;
const MAX_SALARY_SWEEP_POINTS = 2_000n;

function unsupported(reason: string): Result<SalarySweepPoint[]> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

function rangeAudit(
  fromSalaryPaise: Paise,
  toSalaryPaise: Paise,
  pointCount: bigint,
  result: string,
): AuditStep {
  return {
    stepId: 'TAX.SWEEP.RANGE',
    ruleId: 'R-108',
    statuteRef: null,
    description: 'Sweep gross salary from the inclusive start through the inclusive end.',
    inputs: {
      fromSalaryPaise: fromSalaryPaise.toString(),
      toSalaryPaise: toSalaryPaise.toString(),
      stepPaise: SALARY_SWEEP_STEP_PAISE.toString(),
      maximumPoints: MAX_SALARY_SWEEP_POINTS.toString(),
      pointCount: pointCount.toString(),
    },
    formula: 'salary = fromSalary + k * step while salary <= toSalary',
    result,
    verified: true,
  };
}

export function salarySweep(
  input: TaxInput,
  fromSalary: Paise,
  toSalary: Paise,
  step: Paise,
): Result<SalarySweepPoint[]> {
  if (input.regime === 'COMPARE') {
    return unsupported('Salary sweep requires a single NEW or OLD regime.');
  }
  if (fromSalary < 0n || toSalary < 0n) {
    return unsupported('Salary sweep bounds must be non-negative.');
  }
  if (toSalary < fromSalary) {
    return unsupported('Salary sweep end must be greater than or equal to its start.');
  }
  if (step !== SALARY_SWEEP_STEP_PAISE) {
    return unsupported('Salary sweep step must be exactly Rs 1,000.');
  }

  let pointCount = 0n;
  let salaryPaise = fromSalary;

  // R-108: Preflight the inclusive range so an oversized sweep does not compute partial points.
  while (salaryPaise <= toSalary) {
    pointCount += 1n;
    if (pointCount > MAX_SALARY_SWEEP_POINTS) {
      const auditSteps = [rangeAudit(fromSalary, toSalary, pointCount, 'ABSTAIN')];
      return {
        status: 'ABSTAIN',
        reason: 'Salary sweep exceeds the 2,000-point limit.',
        auditSteps,
      };
    }
    salaryPaise += step;
  }

  const auditBuilder = new AuditBuilder().addStep(
    rangeAudit(fromSalary, toSalary, pointCount, 'READY'),
  );
  const points: SalarySweepPoint[] = [];
  salaryPaise = fromSalary;
  while (salaryPaise <= toSalary) {
    const outcome = computeTax({ ...input, grossSalary: salaryPaise });
    if (outcome.status !== 'OK' || outcome.result === undefined) {
      return {
        status: outcome.status,
        reason: outcome.reason ?? 'Tax calculation failed at a salary sweep point.',
        auditSteps: auditBuilder.build(),
      };
    }

    points.push({ grossSalary: salaryPaise, totalTax: outcome.result.totalTax });
    auditBuilder.addStep({
      stepId: 'TAX.SWEEP.POINT',
      ruleId: 'R-108',
      statuteRef: null,
      description: 'Tax at this gross salary, calculated by the selected regime engine.',
      inputs: { grossSalaryPaise: salaryPaise.toString() },
      formula: 'totalTax = computeTax(input with this grossSalary).totalTax',
      result: outcome.result.totalTax.toString(),
      verified: outcome.auditSteps.every((auditStep) => auditStep.verified),
    });
    salaryPaise += step;
  }

  return { status: 'OK', result: points, auditSteps: auditBuilder.build() };
}
