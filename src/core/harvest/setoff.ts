import { AuditBuilder } from '../audit/builder';
import type { FifoRealization, LossSetoffResult, Result } from '../types';

type RealizedAmounts = FifoRealization['realized'];

function unsupported(reason: string): Result<LossSetoffResult> {
  return { status: 'UNSUPPORTED', reason, auditSteps: [] };
}

export function applyLossSetoff(input: RealizedAmounts): Result<LossSetoffResult> {
  if (input.stcg < 0n || input.ltcg < 0n || input.stcl < 0n || input.ltcl < 0n) {
    return unsupported('Realized gains and losses must be non-negative amounts.');
  }

  const stclUsedAgainstStcg = input.stcl < input.stcg ? input.stcl : input.stcg;
  const stclRemaining = input.stcl - stclUsedAgainstStcg;
  const stclUsedAgainstLtcg = stclRemaining < input.ltcg ? stclRemaining : input.ltcg;
  const ltcgRemaining = input.ltcg - stclUsedAgainstLtcg;
  const ltclUsedAgainstLtcg = input.ltcl < ltcgRemaining ? input.ltcl : ltcgRemaining;
  const result: LossSetoffResult = {
    netStcg: input.stcg - stclUsedAgainstStcg,
    netLtcg: ltcgRemaining - ltclUsedAgainstLtcg,
    stclUsedAgainstStcg,
    stclUsedAgainstLtcg,
    ltclUsedAgainstLtcg,
    carryForwardStcl: stclRemaining - stclUsedAgainstLtcg,
    carryForwardLtcl: input.ltcl - ltclUsedAgainstLtcg,
  };

  const auditBuilder = new AuditBuilder();
  auditBuilder.addStep({
    stepId: 'HARVEST.SETOFF.STCL',
    ruleId: 'R-202',
    statuteRef: null,
    description: 'Set off short-term losses against short-term gains before long-term gains.',
    inputs: {
      stcgPaise: input.stcg.toString(),
      ltcgPaise: input.ltcg.toString(),
      stclPaise: input.stcl.toString(),
    },
    formula: 'STCL -> STCG first -> remaining STCL against LTCG',
    result: `STCG=${result.netStcg};LTCG after STCL=${ltcgRemaining};STCL carry=${result.carryForwardStcl}`,
    verified: true,
  });
  auditBuilder.addStep({
    stepId: 'HARVEST.SETOFF.LTCL',
    ruleId: 'R-202',
    statuteRef: null,
    description: 'Set off long-term losses only against remaining long-term gains.',
    inputs: {
      ltcgAfterStclPaise: ltcgRemaining.toString(),
      ltclPaise: input.ltcl.toString(),
    },
    formula: 'LTCL -> remaining LTCG only; excess loss carries forward',
    result: `LTCG=${result.netLtcg};LTCL carry=${result.carryForwardLtcl}`,
    verified: true,
  });

  return { status: 'OK', result, auditSteps: auditBuilder.build() };
}
