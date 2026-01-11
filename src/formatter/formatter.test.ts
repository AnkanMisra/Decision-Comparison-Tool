import { describe, test, expect } from 'bun:test';
import * as fc from 'fast-check';
import { formatOutput } from './formatter';
import { evaluateAllOptions } from '../evaluator/evaluator';
import { generateAllProsCons, analyzeTradeOffs } from '../analyzer/analyzer';
import type { Option, Constraint } from '../types';

// ============================================================================
// Generators
// ============================================================================

// Generator for valid options with numeric attributes matching constraint IDs
const optionArb = (constraintIds: string[]) =>
  fc.record({
    id: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 50 }),
    attributes: fc.constant(constraintIds).chain(ids =>
      fc.record(
        Object.fromEntries(ids.map(id => [id, fc.integer({ min: 0, max: 1000 })]))
      )
    ),
  });

// Generator for constraints (minimize/maximize for numeric comparison)
const constraintArb = fc.record({
  id: fc.uuid(),
  name: fc.string({ minLength: 1, maxLength: 50 }),
  weight: fc.option(fc.integer({ min: 1, max: 10 }), { nil: undefined }),
  type: fc.constantFrom('minimize' as const, 'maximize' as const),
});

// Generator for valid comparison requests (2+ options, 1+ constraints)
const validRequestArb = fc.array(constraintArb, { minLength: 1, maxLength: 5 }).chain(constraints => {
  const constraintIds = constraints.map(c => c.id);
  return fc.tuple(
    fc.array(optionArb(constraintIds), { minLength: 2, maxLength: 5 }),
    fc.constant(constraints)
  );
});

// ============================================================================
// Property-Based Tests
// ============================================================================

describe('Property Tests: Output Formatting', () => {
  /**
   * Feature: decision-comparison-tool, Property 7: Output Contains All Options
   * 
   * *For any* valid comparison request with N options, the output shall contain
   * exactly N option summaries, and no single "winner" shall be declared unless
   * explicitly requested.
   * 
   * **Validates: Requirements 3.1, 3.6**
   */
  test('Property 7: Output Contains All Options - output contains exactly N option summaries', () => {
    fc.assert(
      fc.property(validRequestArb, ([options, constraints]) => {
        const typedOptions = options as Option[];
        const typedConstraints = constraints as Constraint[];
        
        // Run the full pipeline
        const evaluations = evaluateAllOptions(typedOptions, typedConstraints);
        const prosCons = generateAllProsCons(evaluations, typedOptions, typedConstraints);
        const tradeOffs = analyzeTradeOffs(evaluations, typedOptions, typedConstraints);
        const output = formatOutput(evaluations, tradeOffs, prosCons, typedOptions, typedConstraints);

        // Property: Output contains exactly N option summaries
        expect(output.options).toHaveLength(typedOptions.length);

        // Property: Each option from input appears in output
        const outputOptionIds = new Set(output.options.map(o => o.id));
        for (const option of typedOptions) {
          expect(outputOptionIds.has(option.id)).toBe(true);
        }

        // Property: No single "winner" declared - all options are present with equal treatment
        // (no "winner" field, no "recommended" field, etc.)
        for (const optionSummary of output.options) {
          // Each option has the same structure - no special "winner" designation
          expect(typeof optionSummary.id).toBe('string');
          expect(typeof optionSummary.name).toBe('string');
          expect(typeof optionSummary.score).toBe('number');
          expect(Array.isArray(optionSummary.pros)).toBe(true);
          expect(Array.isArray(optionSummary.cons)).toBe(true);
          expect(typeof optionSummary.bestFitIf).toBe('string');
          expect(Array.isArray(optionSummary.constraintScores)).toBe(true);
          
          // Verify no "winner" or "recommended" properties exist
          expect('winner' in optionSummary).toBe(false);
          expect('recommended' in optionSummary).toBe(false);
          expect('isWinner' in optionSummary).toBe(false);
        }

        // Property: Summary counts match input
        expect(output.summary.optionCount).toBe(typedOptions.length);
        expect(output.summary.constraintCount).toBe(typedConstraints.length);

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
