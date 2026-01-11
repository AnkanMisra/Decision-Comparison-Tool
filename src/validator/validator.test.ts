// Unit tests and property tests for request validator

import { describe, test, expect } from 'bun:test';
import * as fc from 'fast-check';
import { validateRequest } from './validator';
import { ErrorCodes } from '../types';

// ============================================================================
// Generators for Property-Based Tests
// ============================================================================

// Generate valid attribute values (string, number, or boolean)
const attributeValueArb = fc.oneof(
  fc.string({ minLength: 1, maxLength: 20 }),
  fc.integer({ min: -1000, max: 1000 }),
  fc.double({ min: -1000, max: 1000, noNaN: true }),
  fc.boolean()
);

// Generate valid attributes object
const attributesArb = fc.dictionary(
  fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
  attributeValueArb,
  { minKeys: 0, maxKeys: 5 }
);

// Generate a valid option
const validOptionArb = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
  name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
  attributes: attributesArb
});

// Generate a valid constraint (minimize/maximize don't need targetValue)
const minimizeMaximizeConstraintArb = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
  name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
  type: fc.constantFrom('minimize' as const, 'maximize' as const),
  weight: fc.option(fc.integer({ min: 1, max: 10 }), { nil: undefined })
});

// Generate a valid boolean/match constraint (requires targetValue)
const booleanMatchConstraintArb = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
  name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
  type: fc.constantFrom('boolean' as const, 'match' as const),
  weight: fc.option(fc.integer({ min: 1, max: 10 }), { nil: undefined }),
  targetValue: attributeValueArb
});

// Generate any valid constraint
const validConstraintArb = fc.oneof(minimizeMaximizeConstraintArb, booleanMatchConstraintArb);

// Generate a valid comparison request (2+ options)
const validRequestArb = fc.record({
  options: fc.array(validOptionArb, { minLength: 2, maxLength: 10 }),
  constraints: fc.array(validConstraintArb, { minLength: 0, maxLength: 10 })
});

// Generate an invalid request with fewer than 2 options
const invalidRequestTooFewOptionsArb = fc.record({
  options: fc.array(validOptionArb, { minLength: 0, maxLength: 1 }),
  constraints: fc.array(validConstraintArb, { minLength: 0, maxLength: 5 })
});

describe('validateRequest', () => {
  describe('valid requests', () => {
    test('accepts valid request with 2 options and constraints', () => {
      const request = {
        options: [
          { id: '1', name: 'Option A', attributes: { cost: 100, speed: 'fast' } },
          { id: '2', name: 'Option B', attributes: { cost: 200, speed: 'slow' } },
        ],
        constraints: [
          { id: 'c1', name: 'Cost', type: 'minimize' },
          { id: 'c2', name: 'Speed', type: 'maximize' },
        ],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(true);
    });

    test('accepts request with optional weight in valid range', () => {
      const request = {
        options: [
          { id: '1', name: 'A', attributes: {} },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [{ id: 'c1', name: 'Cost', type: 'minimize', weight: 5 }],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(true);
    });

    test('accepts boolean constraint with targetValue', () => {
      const request = {
        options: [
          { id: '1', name: 'A', attributes: { active: true } },
          { id: '2', name: 'B', attributes: { active: false } },
        ],
        constraints: [{ id: 'c1', name: 'Active', type: 'boolean', targetValue: true }],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(true);
    });

    test('accepts match constraint with targetValue', () => {
      const request = {
        options: [
          { id: '1', name: 'A', attributes: { tier: 'premium' } },
          { id: '2', name: 'B', attributes: { tier: 'basic' } },
        ],
        constraints: [{ id: 'c1', name: 'Tier', type: 'match', targetValue: 'premium' }],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(true);
    });
  });

  describe('insufficient options', () => {
    test('rejects request with 0 options', () => {
      const request = { options: [], constraints: [] };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe(ErrorCodes.INSUFFICIENT_OPTIONS);
      }
    });

    test('rejects request with 1 option', () => {
      const request = {
        options: [{ id: '1', name: 'A', attributes: {} }],
        constraints: [],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe(ErrorCodes.INSUFFICIENT_OPTIONS);
      }
    });
  });

  describe('invalid option structure', () => {
    test('rejects option without id', () => {
      const request = {
        options: [
          { name: 'A', attributes: {} },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
    });

    test('rejects option without name', () => {
      const request = {
        options: [
          { id: '1', attributes: {} },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
    });

    test('rejects option without attributes', () => {
      const request = {
        options: [
          { id: '1', name: 'A' },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
    });
  });

  describe('invalid constraint structure', () => {
    test('rejects constraint without id', () => {
      const request = {
        options: [
          { id: '1', name: 'A', attributes: {} },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [{ name: 'Cost', type: 'minimize' }],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
    });

    test('rejects constraint without name', () => {
      const request = {
        options: [
          { id: '1', name: 'A', attributes: {} },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [{ id: 'c1', type: 'minimize' }],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
    });

    test('rejects constraint with invalid type', () => {
      const request = {
        options: [
          { id: '1', name: 'A', attributes: {} },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [{ id: 'c1', name: 'Cost', type: 'invalid' }],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
    });
  });

  describe('invalid weight', () => {
    test('rejects weight below 1', () => {
      const request = {
        options: [
          { id: '1', name: 'A', attributes: {} },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [{ id: 'c1', name: 'Cost', type: 'minimize', weight: 0 }],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
    });

    test('rejects weight above 10', () => {
      const request = {
        options: [
          { id: '1', name: 'A', attributes: {} },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [{ id: 'c1', name: 'Cost', type: 'minimize', weight: 11 }],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
    });
  });

  describe('missing targetValue', () => {
    test('rejects boolean constraint without targetValue', () => {
      const request = {
        options: [
          { id: '1', name: 'A', attributes: {} },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [{ id: 'c1', name: 'Active', type: 'boolean' }],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
    });

    test('rejects match constraint without targetValue', () => {
      const request = {
        options: [
          { id: '1', name: 'A', attributes: {} },
          { id: '2', name: 'B', attributes: {} },
        ],
        constraints: [{ id: 'c1', name: 'Tier', type: 'match' }],
      };
      const result = validateRequest(request);
      expect(result.success).toBe(false);
    });
  });
});


// ============================================================================
// Property-Based Tests
// ============================================================================

describe('Property-Based Tests', () => {
  /**
   * Feature: decision-comparison-tool, Property 1: Valid Request Acceptance
   * 
   * *For any* comparison request containing at least two options and a list of
   * constraints (with or without weights), the Comparison_Engine shall accept
   * the request without error and produce a result.
   * 
   * **Validates: Requirements 1.1, 1.2, 1.3**
   */
  test('Property 1: Valid Request Acceptance', () => {
    fc.assert(
      fc.property(validRequestArb, (request) => {
        const result = validateRequest(request);
        
        // Valid requests should always succeed
        expect(result.success).toBe(true);
        
        // If successful, data should be present
        if (result.success) {
          expect(result.data).toBeDefined();
          expect(result.data.options).toHaveLength(request.options.length);
          expect(result.data.constraints).toHaveLength(request.constraints.length);
        }
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Feature: decision-comparison-tool, Property 2: Invalid Request Rejection
   * 
   * *For any* comparison request containing fewer than two options (0 or 1),
   * the Comparison_Engine shall return a validation error with an appropriate
   * error message.
   * 
   * **Validates: Requirements 1.4**
   */
  test('Property 2: Invalid Request Rejection', () => {
    fc.assert(
      fc.property(invalidRequestTooFewOptionsArb, (request) => {
        const result = validateRequest(request);
        
        // Requests with fewer than 2 options should always fail
        expect(result.success).toBe(false);
        
        // Error should have the correct code
        if (!result.success) {
          expect(result.error.code).toBe(ErrorCodes.INSUFFICIENT_OPTIONS);
          expect(result.error.message).toBeDefined();
          expect(result.error.message.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 100 }
    );
  });
});
