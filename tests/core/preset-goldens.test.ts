import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildAllPresetGoldens, encodeGolden, renderGoldenReview } from '../../src/tests-support/preset-goldens';

describe('preset golden candidates', () => {
  it('matches full engine results and audit fingerprints for all five presets', () => {
    const first = buildAllPresetGoldens();
    expect(first).toHaveLength(5);
    expect(encodeGolden(buildAllPresetGoldens())).toBe(encodeGolden(first));
    for (const golden of first) {
      const target = new URL(`./__snapshots__/${golden.presetId}.golden.json`, import.meta.url);
      const content = encodeGolden(golden);
      if (process.env.UPDATE_PRESET_GOLDENS === '1') writeFileSync(target, content, 'utf8');
      expect(readFileSync(target, 'utf8')).toBe(content);
    }
    const packet = new URL('../../docs/codex-evidence/prompts/T-073-golden-review.md', import.meta.url);
    const reviewContent = renderGoldenReview(first);
    if (process.env.UPDATE_PRESET_GOLDENS === '1') writeFileSync(packet, reviewContent, 'utf8');
    expect(readFileSync(packet, 'utf8')).toBe(reviewContent);
  });
});
