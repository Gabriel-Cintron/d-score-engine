import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { type ElementRoutine, type ElementId } from '@d-score-gymnastics/scoring';
import {
  compileRuleset,
  createFigRulesetRuntime,
  previewFigPommelSequence,
  validateRulesetSource,
} from '@d-score-gymnastics/rulesets';
import { loadRulesets } from '../scripts/lib/load-rulesets';

const data = await loadRulesets(
  fileURLToPath(new URL('../../../examples/catalog/', import.meta.url)),
);
const source = data.sources[0];
if (!source || data.issues.length) throw new Error(JSON.stringify(data.issues));
const runtime = createFigRulesetRuntime(compileRuleset(source));
function score(routine: ElementRoutine) {
  const r = runtime.scoreRoutine(routine);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.result;
}

function highBar(values: number[], linked: boolean) {
  return score({
    apparatus: 'horizontal-bar',
    occurrences: [...values, 6].map((n, i) => ({
      elementId: ('hb:mag-' + (9000 + n)) as ElementId,
      occurrenceId: String(i),
    })),
    relationships: linked
      ? [{ kind: 'connection', connectionId: 'pair', occurrenceIds: ['0', '1'] }]
      : [],
  });
}
describe('Flight lab', () => {
  it('requires a selected pair to count the fifth flight', () => {
    const ids = [1, 2, 3, 4, 5];
    expect(highBar(ids, true).total).toBe(34);
    const unlinked = highBar(ids, false);
    expect(unlinked.total).toBe(31);
    expect(unlinked.elementDecisions[1]).toMatchObject({
      status: 'excluded',
      reason: 'fig.element-group-limit',
    });
    expect(unlinked.elementDecisions.at(-1)?.reason).toBe('fig.dismount-counted');
  });
  it('matches exhaustive subsets with and without the pair', () => {
    const values = [3, 3, 4, 5, 6];
    for (let offered = 1; offered < 32; offered++) {
      const available = values.map((_, i) => i + 1).filter((n) => offered & (1 << (n - 1)));
      for (const link of [false, true]) {
        const linked = link && (offered & 3) === 3;
        let best = 0;
        for (let mask = offered; mask > 0; mask = (mask - 1) & offered) {
          const chosen = values.filter((_, i) => mask & (1 << i));
          if (chosen.length > 4 && !(linked && (mask & 3) === 3)) continue;
          best = Math.max(
            best,
            chosen.reduce((sum, v) => sum + v, 0),
          );
        }
        expect(highBar(available, linked).breakdown.elementDifficulty).toBe(best + 4);
      }
    }
  });
  it('separates repeated performances and rejects unknown references', () => {
    expect(highBar([1, 1], false).elementDecisions[1]?.reason).toBe('fig.element-repeated');
    expect(
      runtime.scoreRoutine({
        apparatus: 'still-rings',
        occurrences: [{ occurrenceId: 'x', elementId: 'sr:unknown' }],
      }).ok,
    ).toBe(false);
  });
  it('scores all four other element events with sample skills', () => {
    for (const apparatus of [
      'floor-exercise',
      'still-rings',
      'parallel-bars',
      'pommel-horse',
    ] as const) {
      const first = runtime.elementsForApparatus(apparatus)[0]!;
      const result = score({
        apparatus,
        occurrences: [{ elementId: first.id, occurrenceId: 'first' }],
      });
      expect(result.elementDecisions[0]?.status).toBe('counted');
      expect(result.breakdown.elementDifficulty).toBe(first.difficulty.tenths);
    }
  });
  it('checks the order of pommel components', () => {
    const [circle, shift] = runtime.elementsForApparatus('pommel-horse');
    const rules = runtime.ruleset.apparatusRules['pommel-horse'];
    if (!circle || !shift || rules.apparatus !== 'pommel-horse')
      throw new Error('Missing pommel example');
    expect(previewFigPommelSequence([circle, circle, shift], rules)?.difficulty).toBe(4);
    expect(previewFigPommelSequence([circle, shift, circle], rules)).toBeUndefined();
  });
  it('compiles an alternative catalog without changing the first runtime', () => {
    const second = structuredClone(data.sources[0]!);
    const vault = second.elementFiles.find((file) => file.data.apparatus === 'vault')!.data;
    if (vault.apparatus !== 'vault') throw new Error('Missing vault');
    vault.elements[0]!.difficulty = 4.1;
    const fixture = second.fixtures[0]!.data;
    if (fixture.kind !== 'fig-vault') throw new Error('Missing vault fixture');
    fixture.expected.total = fixture.expected.vaultDifficulty = 4.1;
    const other = createFigRulesetRuntime(compileRuleset(second));
    expect(
      other.scoreVault({ apparatus: 'vault', vaultId: fixture.routine.vaultId }),
    ).toMatchObject({ ok: true, result: { total: 41 } });
    expect(
      runtime.scoreVault({ apparatus: 'vault', vaultId: fixture.routine.vaultId }),
    ).toMatchObject({ ok: true, result: { total: 32 } });
    vault.elements[0]!.source.documentId = 'missing';
    expect(
      validateRulesetSource(second).some((issue) => issue.code === 'element.unknown_source'),
    ).toBe(true);
  });
});
