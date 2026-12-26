# D-Score Engine

[![Engine tests](https://github.com/Gabriel-Cintron/d-score-engine/actions/workflows/check.yml/badge.svg)](https://github.com/Gabriel-Cintron/d-score-engine/actions/workflows/check.yml)

Which skills count toward a routine’s difficulty, and why? This TypeScript library scores men’s
artistic gymnastics routines across all six events. It reports individual decisions, group and
connection credit, bonuses and warnings. It assumes the skills were recognized as entered. It does
not judge execution or produce official competition results.

## Try a routine

Use Node 22.22.2 and pnpm 11.21.0.

```sh
git clone https://github.com/Gabriel-Cintron/d-score-engine.git
cd d-score-engine
pnpm install --frozen-lockfile
pnpm demo
pnpm check
```

The [high bar example](examples/flight.yaml) has five flight skills and a dismount. Remove the final
two lines and run `pnpm demo` again. The first two skills have equal difficulty. The connection lets
the selector keep a fifth flight only if both partners count.

| Example          | Counted flights | Skill difficulty including dismount | Group credit |   Total |
| ---------------- | --------------: | ----------------------------------: | -----------: | ------: |
| With the pair    |               5 |                                 2.5 |          0.9 | **3.4** |
| Without the pair |               4 |                                 2.2 |          0.9 | **3.1** |

The difference comes from counting one more skill. This pair earns zero direct connection points.
Missing-group warnings explain what’s still absent. JSON values are in **integer tenths**, so a
total of 34 means 3.4 points.

The [Flight Lab catalog](examples/catalog/flight-lab) contains fictional teaching data and
simplified policies. Its IDs and scores have no competitive meaning. For routine planning with the
full catalog, see [D-Score Gymnastics](https://d-score.app/).

## Use the engine

The workspace packages expose TypeScript source. From `packages/rulesets`, try another input and
provide the directory containing exactly one ruleset.

```sh
pnpm demo ../../examples/vault.yaml ../../examples/catalog
```

When you already have a validated ruleset source, the runtime can be reused across routines.

```ts
import {
  compileRuleset,
  createFigRulesetRuntime,
  type RulesetSource,
} from '@d-score-gymnastics/rulesets';
import type { ElementRoutine } from '@d-score-gymnastics/scoring';

export function createScorer(source: RulesetSource) {
  const runtime = createFigRulesetRuntime(compileRuleset(source));
  return (routine: ElementRoutine) => runtime.scoreRoutine(routine);
}
```

Use `scoreVault` for a single vault. Inspect `outcome.ok` before reading `outcome.result`. Invalid
references return `outcome.issues`. Incomplete routines can still return a partial score. Give each
performance a unique occurrence ID, even when it repeats a catalog ID. Connections and sequences
refer to those occurrence IDs in performance order.

To supply your own data, start with a copy of Flight Lab outside the repository. Update the
manifest, counts, source references, six element files, shared and apparatus rules and at least one
expected result. Use the [YAML loader](packages/rulesets/scripts/lib/load-rulesets.ts) for schema
checks and cross-file validation. The [CLI](packages/rulesets/scripts/explain.ts) shows how to
validate input and inspect the full result.

## How selection works

The [scoring kernel](packages/scoring/src) resolves references, validates the evaluator’s decisions
and aggregates awards. It has no runtime dependencies. The [rulesets package](packages/rulesets/src)
owns the evaluators and compiles decimal rules into integer units.

The [selector](packages/rulesets/src/fig/element-counting.ts) reserves a qualifying dismount and
considers taking or skipping each candidate. Its dynamic program merges equivalent partial
selections while tracking group limits, special repetition rules and required partners. It rejects
selections that lose a required partner. The stable policy compares adjusted skill difficulty, then
group credit, then the number of elements and finally routine order. Connection awards are
calculated separately. The [tests](packages/rulesets/tests/flight-lab.test.ts) check small cases by
enumerating every subset.

## Contributing and license

For a scoring issue, include the smallest fictional example, expected decisions and a reference to
the relevant publication and section. Add a regression test and run `pnpm check`. Keep personal
backups, real catalogs, protected publications and credentials out of issues and pull requests. For
help with the app, [contact support](https://d-score.app/support/).

The engine and original examples use the [MIT License](LICENSE). See
[third-party notices](THIRD_PARTY_NOTICES.md). The
[official World Gymnastics rules page](https://www.gymnastics.sport/site/rules/) is authoritative.

D-Score Gymnastics is an independent project. It is not affiliated with, endorsed by, or officially
authorized by World Gymnastics or the Fédération Internationale de Gymnastique (FIG).
