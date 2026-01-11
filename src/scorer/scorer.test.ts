// Unit tests for the scoring system

import { describe, expect, test } from 'bun:test';
import * as fc from 'fast-check';
import {
  calculateScore,
  calculateWeightedScore,
  getEffectiveWeight,
  DEFAULT_WEIGHT,
  MAX_SCORE,
} from './scorer';
import type { Constraint, ConstraintType } from '../types';

describe('calculateScore', () => {
  describe('minimize scoring', () => {
    const constraint: Constraint = {
      id: 'cost',
      name: 'Cost',
      type: 'minimize',
    };

    test('gives max score to lowest value', () => {
      const result = calculateScore(0, constraint, [0, 50, 100]);
      expect(result.score).toBe(MAX_SCORE);
      expect(result.explanation).toContain('lower is better');
    });

    test('gives zero score to highest value', () => {
      const result = calculateScore(100, constraint, [0, 50, 100]);
      expect(result.score).toBe(0);
    });

    test('gives proportional score to middle values', () => {
      const result = calculateScore(50, constraint, [0, 50, 100]);
      expect(result.score).toBe(50);
    });

    test('handles all zero values', () => {
      const result = calculateScore(0, constraint, [0, 0, 0]);
      expect(result.score).toBe(MAX_SCORE);
    });
  });

  describe('maximize scoring', () => {
    const constraint: Constraint = {
      id: 'performance',
      name: 'Performance',
      type: 'maximize',
    };

    test('gives max score to highest value', () => {
      const result = calculateScore(100, constraint, [0, 50, 100]);
      expect(result.score).toBe(MAX_SCORE);
      expect(result.explanation).toContain('higher is better');
    });

    test('gives zero score to lowest value (0)', () => {
      const result = calculateScore(0, constraint, [0, 50, 100]);
      expect(result.score).toBe(0);
    });

    test('gives proportional score to middle values', () => {
      const result = calculateScore(50, constraint, [0, 50, 100]);
      expect(result.score).toBe(50);
    });

    test('handles all zero values', () => {
      const result = calculateScore(0, constraint, [0, 0, 0]);
      expect(result.score).toBe(0);
    });
  });

  describe('boolean scoring', () => {
    const constraint: Constraint = {
      id: 'hasFeature',
      name: 'Has Feature',
      type: 'boolean',
      targetValue: true,
    };

    test('gives max score when value matches target', () => {
      const result = calculateScore(true, constraint, [true, false]);
      expect(result.score).toBe(MAX_SCORE);
      expect(result.explanation).toContain('matches');
    });

    test('gives zero score when value does not match target', () => {
      const result = calculateScore(false, constraint, [true, false]);
      expect(result.score).toBe(0);
      expect(result.explanation).toContain('does not match');
    });
  });

  describe('match scoring', () => {
    const constraint: Constraint = {
      id: 'region',
      name: 'Region',
      type: 'match',
      targetValue: 'us-east-1',
    };

    test('gives max score for exact match', () => {
      const result = calculateScore('us-east-1', constraint, ['us-east-1', 'eu-west-1']);
      expect(result.score).toBe(MAX_SCORE);
      expect(result.explanation).toContain('matches');
    });

    test('gives zero score for non-match', () => {
      const result = calculateScore('eu-west-1', constraint, ['us-east-1', 'eu-west-1']);
      expect(result.score).toBe(0);
      expect(result.explanation).toContain('does not match');
    });
  });
});

describe('getEffectiveWeight', () => {
  test('returns constraint weight when provided', () => {
    const constraint: Constraint = {
      id: 'test',
      name: 'Test',
      type: 'maximize',
      weight: 8,
    };
    expect(getEffectiveWeight(constraint)).toBe(8);
  });

  test('returns default weight when not provided', () => {
    const constraint: Constraint = {
      id: 'test',
      name: 'Test',
      type: 'maximize',
    };
    expect(getEffectiveWeight(constraint)).toBe(DEFAULT_WEIGHT);
  });
});

describe('calculateWeightedScore', () => {
  test('applies weight to raw score', () => {
    const constraint: Constraint = {
      id: 'perf',
      name: 'Performance',
      type: 'maximize',
      weight: 10,
    };
    const result = calculateWeightedScore(100, constraint, [0, 50, 100]);
    expect(result.rawScore).toBe(MAX_SCORE);
    expect(result.weight).toBe(10);
    expect(result.weightedScore).toBe(MAX_SCORE * 10);
  });

  test('uses default weight when not provided', () => {
    const constraint: Constraint = {
      id: 'perf',
      name: 'Performance',
      type: 'maximize',
    };
    const result = calculateWeightedScore(100, constraint, [0, 50, 100]);
    expect(result.weight).toBe(DEFAULT_WEIGHT);
    expect(result.weightedScore).toBe(MAX_SCORE * DEFAULT_WEIGHT);
  });

  test('includes weight info in explanation', () => {
    const constraint: Constraint = {
      id: 'perf',
      name: 'Performance',
      type: 'maximize',
      weight: 7,
    };
    const result = calculateWeightedScore(100, constraint, [0, 50, 100]);
    expect(result.explanation).toContain('weight: 7');
    expect(result.explanation).toContain('weighted score');
  });
});


// ============================================================================
// Property-Based Tests
// ============================================================================

// Generators for property tests
const constraintTypeArb = fc.constantFrom<ConstraintType>('minimize', 'maximize', 'boolean', 'match');

const constraintWithoutWeightArb = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }),
  name: fc.string({ minLength: 1, maxLength: 50 }),
  type: constraintTypeArb,
}).map((c) => {
  // Add targetValue for boolean/match constraints
  if (c.type === 'boolean') {
    return { ...c, targetValue: true } as Constraint;
  }
  if (c.type === 'match') {
    return { ...c, targetValue: 'target' } as Constraint;
  }
  return c as Constraint;
});

// Constraint with required weight for testing explicit weight assignment
interface ConstraintWithWeight extends Constraint {
  weight: number;
}

const constraintWithWeightArb: fc.Arbitrary<ConstraintWithWeight> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }),
  name: fc.string({ minLength: 1, maxLength: 50 }),
  type: constraintTypeArb,
  weight: fc.integer({ min: 1, max: 10 }),
}).map((c) => {
  // Add targetValue for boolean/match constraints
  if (c.type === 'boolean') {
    return { ...c, targetValue: true } as ConstraintWithWeight;
  }
  if (c.type === 'match') {
    return { ...c, targetValue: 'target' } as ConstraintWithWeight;
  }
  return c as ConstraintWithWeight;
});

describe('Property Tests: Scoring System', () => {
  /**
   * Feature: decision-comparison-tool, Property 3: Default Weight Assignment
   * 
   * *For any* constraint provided without an explicit weight, the Comparison_Engine 
   * shall assign the default weight value (5), and all such constraints shall have 
   * equal weight in scoring.
   * 
   * **Validates: Requirements 1.5**
   */
  test('Property 3: Default Weight Assignment - constraints without weight get default weight', () => {
    fc.assert(
      fc.property(constraintWithoutWeightArb, (constraint) => {
        const effectiveWeight = getEffectiveWeight(constraint);
        
        // Constraint without explicit weight should get DEFAULT_WEIGHT (5)
        expect(effectiveWeight).toBe(DEFAULT_WEIGHT);
      }),
      { numRuns: 100 }
    );
  });

  test('Property 3: Default Weight Assignment - constraints with explicit weight use that weight', () => {
    fc.assert(
      fc.property(constraintWithWeightArb, (constraint) => {
        const effectiveWeight = getEffectiveWeight(constraint);
        
        // Constraint with explicit weight should use that weight
        expect(effectiveWeight).toBe(constraint.weight);
      }),
      { numRuns: 100 }
    );
  });

  test('Property 3: Default Weight Assignment - all constraints without weights have equal weight', () => {
    fc.assert(
      fc.property(
        fc.array(constraintWithoutWeightArb, { minLength: 2, maxLength: 10 }),
        (constraints) => {
          const weights = constraints.map(getEffectiveWeight);
          
          // All weights should be equal (all DEFAULT_WEIGHT)
          const allEqual = weights.every(w => w === DEFAULT_WEIGHT);
          expect(allEqual).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Feature: decision-comparison-tool, Property 6: Score Explainability
   * 
   * *For any* constraint score in the evaluation result, there shall be a 
   * non-empty explanation string describing how the score was calculated.
   * 
   * **Validates: Requirements 2.4**
   */
  test('Property 6: Score Explainability - calculateScore always returns non-empty explanation', () => {
    fc.assert(
      fc.property(
        constraintWithoutWeightArb,
        fc.array(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 10 }),
        (constraint, numericValues) => {
          // Generate appropriate value based on constraint type
          let value: string | number | boolean;
          let allValues: (string | number | boolean)[];
          
          switch (constraint.type) {
            case 'minimize':
            case 'maximize':
              value = numericValues[0] ?? 0;
              allValues = numericValues;
              break;
            case 'boolean':
              value = true;
              allValues = [true, false];
              break;
            case 'match':
              value = 'target';
              allValues = ['target', 'other'];
              break;
          }
          
          const result = calculateScore(value, constraint, allValues);
          
          // Explanation should be non-empty
          expect(result.explanation).toBeDefined();
          expect(typeof result.explanation).toBe('string');
          expect(result.explanation.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 6: Score Explainability - calculateWeightedScore always returns non-empty explanation', () => {
    fc.assert(
      fc.property(
        fc.oneof(constraintWithoutWeightArb, constraintWithWeightArb),
        fc.array(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 10 }),
        (constraint, numericValues) => {
          // Generate appropriate value based on constraint type
          let value: string | number | boolean;
          let allValues: (string | number | boolean)[];
          
          switch (constraint.type) {
            case 'minimize':
            case 'maximize':
              value = numericValues[0] ?? 0;
              allValues = numericValues;
              break;
            case 'boolean':
              value = true;
              allValues = [true, false];
              break;
            case 'match':
              value = 'target';
              allValues = ['target', 'other'];
              break;
          }
          
          const result = calculateWeightedScore(value, constraint, allValues);
          
          // Explanation should be non-empty and include weight info
          expect(result.explanation).toBeDefined();
          expect(typeof result.explanation).toBe('string');
          expect(result.explanation.length).toBeGreaterThan(0);
          expect(result.explanation).toContain('weight');
        }
      ),
      { numRuns: 100 }
    );
  });
});
