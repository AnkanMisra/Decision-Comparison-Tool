import { describe, test, expect } from 'bun:test';
import * as fc from 'fast-check';
import { evaluateOption, evaluateAllOptions } from './evaluator';
import type { Option, Constraint } from '../types';

describe('evaluateOption', () => {
  test('evaluates option against all constraints', () => {
    const options: Option[] = [
      { id: 'opt1', name: 'Option 1', attributes: { cost: 100, speed: 50 } },
      { id: 'opt2', name: 'Option 2', attributes: { cost: 50, speed: 100 } }
    ];

    const constraints: Constraint[] = [
      { id: 'cost', name: 'Cost', type: 'minimize' },
      { id: 'speed', name: 'Speed', type: 'maximize' }
    ];

    const result = evaluateOption(options[0]!, constraints, options);

    expect(result.optionId).toBe('opt1');
    expect(result.scores).toHaveLength(2);
    expect(result.scores[0]!.constraintId).toBe('cost');
    expect(result.scores[1]!.constraintId).toBe('speed');
    expect(typeof result.totalScore).toBe('number');
    expect(result.normalizedScore).toBeGreaterThanOrEqual(0);
    expect(result.normalizedScore).toBeLessThanOrEqual(100);
  });

  test('produces non-empty explanation for each score', () => {
    const options: Option[] = [
      { id: 'opt1', name: 'Option 1', attributes: { cost: 100 } }
    ];

    const constraints: Constraint[] = [
      { id: 'cost', name: 'Cost', type: 'minimize' }
    ];

    const result = evaluateOption(options[0]!, constraints, options);

    expect(result.scores[0]!.explanation).toBeTruthy();
    expect(result.scores[0]!.explanation.length).toBeGreaterThan(0);
  });
});

describe('evaluateAllOptions', () => {
  test('evaluates all options independently', () => {
    const options: Option[] = [
      { id: 'opt1', name: 'Option 1', attributes: { cost: 100 } },
      { id: 'opt2', name: 'Option 2', attributes: { cost: 50 } }
    ];

    const constraints: Constraint[] = [
      { id: 'cost', name: 'Cost', type: 'minimize' }
    ];

    const results = evaluateAllOptions(options, constraints);

    expect(results).toHaveLength(2);
    expect(results[0]!.optionId).toBe('opt1');
    expect(results[1]!.optionId).toBe('opt2');
  });

  test('returns N x M constraint scores for N options and M constraints', () => {
    const options: Option[] = [
      { id: 'opt1', name: 'Option 1', attributes: { cost: 100, speed: 50 } },
      { id: 'opt2', name: 'Option 2', attributes: { cost: 50, speed: 100 } },
      { id: 'opt3', name: 'Option 3', attributes: { cost: 75, speed: 75 } }
    ];

    const constraints: Constraint[] = [
      { id: 'cost', name: 'Cost', type: 'minimize' },
      { id: 'speed', name: 'Speed', type: 'maximize' }
    ];

    const results = evaluateAllOptions(options, constraints);

    expect(results).toHaveLength(3);
    results.forEach(r => expect(r.scores).toHaveLength(2));
  });
});


// ============================================================================
// Property-Based Tests
// ============================================================================

describe('Property Tests: Evaluation', () => {
  /**
   * Feature: decision-comparison-tool, Property 4: Evaluation Completeness
   * 
   * *For any* valid comparison request with N options and M constraints,
   * the evaluation result shall contain exactly N × M constraint scores,
   * one for each option-constraint pair.
   * 
   * **Validates: Requirements 2.1, 2.2**
   */
  test('Property 4: Evaluation Completeness - N options × M constraints = N×M scores', () => {
    // Generator for valid options with numeric attributes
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

    // Generator for constraints (minimize/maximize only for numeric comparison)
    const constraintArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      weight: fc.option(fc.integer({ min: 1, max: 10 }), { nil: undefined }),
      type: fc.constantFrom('minimize' as const, 'maximize' as const),
    });

    // Generate 1-5 constraints first, then options with matching attributes
    const requestArb = fc.array(constraintArb, { minLength: 1, maxLength: 5 }).chain(constraints => {
      const constraintIds = constraints.map(c => c.id);
      return fc.tuple(
        fc.array(optionArb(constraintIds), { minLength: 2, maxLength: 5 }),
        fc.constant(constraints)
      );
    });

    fc.assert(
      fc.property(requestArb, ([options, constraints]) => {
        const results = evaluateAllOptions(options as Option[], constraints as Constraint[]);

        const N = options.length;
        const M = constraints.length;

        // Should have exactly N evaluation results
        expect(results).toHaveLength(N);

        // Each result should have exactly M constraint scores
        for (const result of results) {
          expect(result.scores).toHaveLength(M);
        }

        // Total constraint scores across all results should be N × M
        const totalScores = results.reduce((sum, r) => sum + r.scores.length, 0);
        expect(totalScores).toBe(N * M);

        // Each option-constraint pair should be represented
        for (const option of options) {
          const optionResult = results.find(r => r.optionId === option.id);
          expect(optionResult).toBeDefined();

          for (const constraint of constraints) {
            const constraintScore = optionResult!.scores.find(
              s => s.constraintId === constraint.id
            );
            expect(constraintScore).toBeDefined();
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Feature: decision-comparison-tool, Property 5: No Hardcoded Winners
   * 
   * *For any* two options A and B where A has better values for all constraints than B,
   * option A shall score higher than B. Conversely, if we swap the attribute values
   * between A and B, the relative ranking shall also swap.
   * 
   * **Validates: Requirements 2.3**
   */
  test('Property 5: No Hardcoded Winners - swapping values swaps rankings', () => {
    // Generate a constraint with type that has clear "better" direction
    const constraintArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      weight: fc.option(fc.integer({ min: 1, max: 10 }), { nil: undefined }),
      type: fc.constantFrom('minimize' as const, 'maximize' as const),
    });

    // Generate constraints and two distinct values for each
    const testCaseArb = fc.array(constraintArb, { minLength: 1, maxLength: 5 }).chain(constraints => {
      // For each constraint, generate two distinct values where one is clearly better
      const valuesArb = fc.tuple(
        ...constraints.map(c => {
          if (c.type === 'minimize') {
            // For minimize: lower is better, so valueA < valueB means A is better
            return fc.tuple(
              fc.integer({ min: 1, max: 500 }),    // valueA (better - lower)
              fc.integer({ min: 501, max: 1000 })  // valueB (worse - higher)
            );
          } else {
            // For maximize: higher is better, so valueA > valueB means A is better
            return fc.tuple(
              fc.integer({ min: 501, max: 1000 }), // valueA (better - higher)
              fc.integer({ min: 1, max: 500 })     // valueB (worse - lower)
            );
          }
        })
      );

      return fc.tuple(fc.constant(constraints), valuesArb);
    });

    fc.assert(
      fc.property(testCaseArb, ([constraints, valuesPairs]) => {
        // Build option A with all "better" values
        const attributesA: Record<string, number> = {};
        const attributesB: Record<string, number> = {};

        constraints.forEach((c, i) => {
          const [valueA, valueB] = valuesPairs[i]!;
          attributesA[c.id] = valueA;
          attributesB[c.id] = valueB;
        });

        const optionA: Option = { id: 'option-a', name: 'Option A', attributes: attributesA };
        const optionB: Option = { id: 'option-b', name: 'Option B', attributes: attributesB };

        // Evaluate with A having better values
        const resultsOriginal = evaluateAllOptions([optionA, optionB], constraints as Constraint[]);
        const scoreA_original = resultsOriginal.find(r => r.optionId === 'option-a')!.normalizedScore;
        const scoreB_original = resultsOriginal.find(r => r.optionId === 'option-b')!.normalizedScore;

        // A should score higher than B (A has all better values)
        expect(scoreA_original).toBeGreaterThan(scoreB_original);

        // Now swap the attribute values
        const optionA_swapped: Option = { id: 'option-a', name: 'Option A', attributes: attributesB };
        const optionB_swapped: Option = { id: 'option-b', name: 'Option B', attributes: attributesA };

        // Evaluate with swapped values
        const resultsSwapped = evaluateAllOptions([optionA_swapped, optionB_swapped], constraints as Constraint[]);
        const scoreA_swapped = resultsSwapped.find(r => r.optionId === 'option-a')!.normalizedScore;
        const scoreB_swapped = resultsSwapped.find(r => r.optionId === 'option-b')!.normalizedScore;

        // After swap, B should score higher than A (B now has all better values)
        expect(scoreB_swapped).toBeGreaterThan(scoreA_swapped);

        // The rankings should have swapped
        // Original: A > B, Swapped: B > A
        return true;
      }),
      { numRuns: 100 }
    );
  });
});
