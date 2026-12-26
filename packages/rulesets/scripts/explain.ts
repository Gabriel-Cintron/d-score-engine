import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { z } from 'zod';
import { ELEMENT_ROUTINE_APPARATUS_IDS, scoreTenthsToPoints } from '@d-score-gymnastics/scoring';
import {
  compileRuleset,
  createFigRulesetRuntime,
  elementIdSchema,
  formatValidationIssues,
} from '@d-score-gymnastics/rulesets';
import { loadRulesets } from './lib/load-rulesets';

const examples = fileURLToPath(new URL('../../../examples/', import.meta.url));
const [input, catalog] = process.argv.slice(2);
const { issues, sources } = await loadRulesets(catalog ?? resolve(examples, 'catalog'));
const source = sources[0];
if (issues.length || sources.length !== 1 || !source)
  throw new Error(
    formatValidationIssues(issues) || 'Provide exactly one ruleset in the catalog directory.',
  );
const runtime = createFigRulesetRuntime(compileRuleset(source));
const id = z.string().min(1);
const landing = z.enum(['stuck', 'not-stuck']);
const schema = z.union([
  z.strictObject({
    apparatus: z.literal('vault'),
    vaultId: elementIdSchema,
    landing: landing.exactOptional(),
  }),
  z.strictObject({
    apparatus: z.enum(ELEMENT_ROUTINE_APPARATUS_IDS),
    occurrences: z.array(
      z.strictObject({
        occurrenceId: id,
        elementId: elementIdSchema,
        qualifiers: z.array(id).exactOptional(),
      }),
    ),
    relationships: z
      .array(
        z.union([
          z.strictObject({
            kind: z.literal('connection'),
            connectionId: id,
            occurrenceIds: z.tuple([id, id]),
          }),
          z.strictObject({
            kind: z.literal('sequence'),
            sequenceId: id,
            sequenceType: id,
            occurrenceIds: z.tuple([id, id], id),
          }),
        ]),
      )
      .exactOptional(),
    landing: z.strictObject({ occurrenceId: id, outcome: landing }).exactOptional(),
  }),
]);
const routine = schema.parse(
  parse(await readFile(input ?? resolve(examples, 'flight.yaml'), 'utf8')),
);
const result =
  routine.apparatus === 'vault' ? runtime.scoreVault(routine) : runtime.scoreRoutine(routine);
if (!result.ok) throw new Error(JSON.stringify(result.issues));
console.log('Difficulty:', scoreTenthsToPoints(result.result.total).toFixed(1), 'points');
console.log(JSON.stringify(result.result, null, 2));
