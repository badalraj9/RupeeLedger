import type { AuditStep } from '../types';

export class AuditBuilder {
  private readonly steps: AuditStep[] = [];

  addStep(step: AuditStep): this {
    this.steps.push({ ...step, inputs: { ...step.inputs } });
    return this;
  }

  build(): AuditStep[] {
    return this.steps.map((step) => ({ ...step, inputs: { ...step.inputs } }));
  }
}
