import { describe, expect, it } from 'vitest';
import { AuditBuilder } from '../../src/core/audit/builder';
import { serialize } from '../../src/core/audit/serialize';
import type { AuditStep } from '../../src/core/types';

function auditStep(stepId: string, inputValue: string): AuditStep {
  return {
    stepId,
    ruleId: 'R-005',
    statuteRef: null,
    description: 'Test calculation step',
    inputs: { amount: inputValue },
    formula: 'amount',
    result: inputValue,
    verified: true,
  };
}

describe('AuditBuilder', () => {
  it('keeps insertion order and copies steps at its boundary', () => {
    const first = auditStep('STEP.ONE', '100');
    const builder = new AuditBuilder().addStep(first).addStep(auditStep('STEP.TWO', '200'));
    first.inputs.amount = 'changed';

    const built = builder.build();
    expect(built.map((step) => step.stepId)).toEqual(['STEP.ONE', 'STEP.TWO']);
    expect(built[0]?.inputs.amount).toBe('100');

    built[0]!.inputs.amount = 'mutated';
    expect(builder.build()[0]?.inputs.amount).toBe('100');
  });
});

describe('serialize', () => {
  it('sorts object keys recursively and encodes bigint as decimal strings', () => {
    const left = { z: 7n, nested: { z: 2n, a: 'first' }, a: [1n, 'kept'] };
    const right = { a: [1n, 'kept'], nested: { a: 'first', z: 2n }, z: 7n };

    expect(serialize(left)).toBe('{"a":["1","kept"],"nested":{"a":"first","z":"2"},"z":"7"}');
    expect(serialize(left)).toBe(serialize(right));
  });

  it('preserves array order and rejects values outside the JSON data model', () => {
    expect(serialize([2n, 1n])).toBe('["2","1"]');
    expect(() => serialize(undefined)).toThrow('Cannot serialize this value');
  });
});
