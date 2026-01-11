// API tests for the Decision Comparison Tool

import { describe, it, expect } from 'bun:test';
import fc from 'fast-check';
import { app, type ApiResponse } from './api';

// ============================================================================
// Types
// ============================================================================

interface HealthResponse {
  status: string;
}

// ============================================================================
// Test Helpers
// ============================================================================

/**
 * Helper to make a POST request to /compare
 */
async function postCompare(body: unknown) {
  const request = new Request('http://localhost/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return app.fetch(request);
}

/**
 * Helper to make a GET request to /health
 */
async function getHealth() {
  const request = new Request('http://localhost/health', {
    method: 'GET',
  });
  return app.fetch(request);
}

// ============================================================================
// Unit Tests
// ============================================================================

describe('GET /health', () => {
  it('returns ok status', async () => {
    const response = await getHealth();
    expect(response.status).toBe(200);
    const body = await response.json() as HealthResponse;
    expect(body).toEqual({ status: 'ok' });
  });
});

describe('POST /compare', () => {
  it('returns success for valid request', async () => {
    const validRequest = {
      options: [
        { id: 'opt1', name: 'Option 1', attributes: { cost: 100, speed: 50 } },
        { id: 'opt2', name: 'Option 2', attributes: { cost: 200, speed: 80 } },
      ],
      constraints: [
        { id: 'cost', name: 'Cost', type: 'minimize' },
        { id: 'speed', name: 'Speed', type: 'maximize' },
      ],
    };

    const response = await postCompare(validRequest);
    expect(response.status).toBe(200);
    
    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(true);
    if (body.success) {
      expect(body.data).toBeDefined();
      expect(body.data.options).toHaveLength(2);
    }
  });

  it('returns error for request with fewer than 2 options', async () => {
    const invalidRequest = {
      options: [
        { id: 'opt1', name: 'Option 1', attributes: { cost: 100 } },
      ],
      constraints: [
        { id: 'cost', name: 'Cost', type: 'minimize' },
      ],
    };

    const response = await postCompare(invalidRequest);
    expect(response.status).toBe(400);
    
    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(false);
    if (!body.success) {
      expect(body.error).toBeDefined();
      expect(body.error.code).toBe('INSUFFICIENT_OPTIONS');
    }
  });

  it('returns error for invalid JSON', async () => {
    const request = new Request('http://localhost/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'not valid json',
    });
    
    const response = await app.fetch(request);
    expect(response.status).toBe(400);
    
    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(false);
    if (!body.success) {
      expect(body.error.code).toBe('INVALID_JSON');
    }
  });
});

// ============================================================================
// Integration Tests - Full Request/Response Flow
// Requirements: 5.1, 5.2, 5.3, 5.4
// ============================================================================

describe('Integration Tests: Full Request/Response Flow', () => {
  it('processes a complete comparison with all constraint types', async () => {
    const request = {
      options: [
        {
          id: 'aws',
          name: 'AWS Lambda',
          attributes: {
            cost: 50,
            latency: 100,
            scalable: true,
            region: 'us-east-1',
          },
        },
        {
          id: 'gcp',
          name: 'Google Cloud Functions',
          attributes: {
            cost: 60,
            latency: 80,
            scalable: true,
            region: 'us-central1',
          },
        },
        {
          id: 'azure',
          name: 'Azure Functions',
          attributes: {
            cost: 55,
            latency: 90,
            scalable: false,
            region: 'us-east-1',
          },
        },
      ],
      constraints: [
        { id: 'cost', name: 'Monthly Cost', type: 'minimize', weight: 8 },
        { id: 'latency', name: 'Response Latency', type: 'minimize', weight: 7 },
        { id: 'scalable', name: 'Auto-scaling', type: 'boolean', targetValue: true, weight: 6 },
        { id: 'region', name: 'Preferred Region', type: 'match', targetValue: 'us-east-1', weight: 5 },
      ],
    };

    const response = await postCompare(request);
    expect(response.status).toBe(200);

    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(true);

    if (body.success) {
      // Verify summary structure (Req 5.2, 5.4)
      expect(body.data.summary.optionCount).toBe(3);
      expect(body.data.summary.constraintCount).toBe(4);
      expect(body.data.summary.scoringMethod).toBe('weighted-linear');

      // Verify all options are present (Req 5.2)
      expect(body.data.options).toHaveLength(3);
      const optionIds = body.data.options.map(o => o.id);
      expect(optionIds).toContain('aws');
      expect(optionIds).toContain('gcp');
      expect(optionIds).toContain('azure');

      // Verify each option has complete structure (Req 5.4)
      for (const option of body.data.options) {
        expect(option.id).toBeDefined();
        expect(option.name).toBeDefined();
        expect(typeof option.score).toBe('number');
        expect(Array.isArray(option.pros)).toBe(true);
        expect(Array.isArray(option.cons)).toBe(true);
        expect(typeof option.bestFitIf).toBe('string');
        expect(Array.isArray(option.constraintScores)).toBe(true);
        expect(option.constraintScores).toHaveLength(4);
      }

      // Verify trade-offs are generated (Req 5.2)
      expect(body.data.tradeOffs.length).toBeGreaterThan(0);
      for (const tradeOff of body.data.tradeOffs) {
        expect(tradeOff.optionA).toBeDefined();
        expect(tradeOff.optionB).toBeDefined();
        expect(Array.isArray(tradeOff.gains)).toBe(true);
        expect(Array.isArray(tradeOff.losses)).toBe(true);
        expect(Array.isArray(tradeOff.constraintContext)).toBe(true);
      }

      // Verify scoring explanation is present (Req 5.4)
      expect(body.data.scoringExplanation).toBeDefined();
      expect(body.data.scoringExplanation.length).toBeGreaterThan(0);
    }
  });

  it('handles comparison with default weights', async () => {
    const request = {
      options: [
        { id: 'opt1', name: 'Option A', attributes: { price: 100, quality: 8 } },
        { id: 'opt2', name: 'Option B', attributes: { price: 150, quality: 9 } },
      ],
      constraints: [
        { id: 'price', name: 'Price', type: 'minimize' }, // No weight - should default to 5
        { id: 'quality', name: 'Quality', type: 'maximize' }, // No weight - should default to 5
      ],
    };

    const response = await postCompare(request);
    expect(response.status).toBe(200);

    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(true);

    if (body.success) {
      expect(body.data.options).toHaveLength(2);
      // Both options should have scores calculated with default weights
      for (const option of body.data.options) {
        expect(typeof option.score).toBe('number');
        expect(option.score).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('returns consistent JSON response format for success', async () => {
    const request = {
      options: [
        { id: 'a', name: 'A', attributes: { x: 1 } },
        { id: 'b', name: 'B', attributes: { x: 2 } },
      ],
      constraints: [{ id: 'x', name: 'X', type: 'maximize' }],
    };

    const response = await postCompare(request);
    const body = await response.json() as ApiResponse;

    // Verify top-level structure (Req 5.4)
    expect(body).toHaveProperty('success');
    expect(body.success).toBe(true);
    if (body.success) {
      expect(body).toHaveProperty('data');
      expect(body.data).toHaveProperty('summary');
      expect(body.data).toHaveProperty('options');
      expect(body.data).toHaveProperty('tradeOffs');
      expect(body.data).toHaveProperty('scoringExplanation');
    }
  });
});

// ============================================================================
// Integration Tests - Error Scenarios End-to-End
// Requirements: 5.3, 5.4
// ============================================================================

describe('Integration Tests: Error Scenarios', () => {
  it('returns INSUFFICIENT_OPTIONS for empty options array', async () => {
    const request = {
      options: [],
      constraints: [{ id: 'c1', name: 'Constraint', type: 'minimize' }],
    };

    const response = await postCompare(request);
    expect(response.status).toBe(400);

    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(false);
    if (!body.success) {
      expect(body.error.code).toBe('INSUFFICIENT_OPTIONS');
      expect(body.error.message).toContain('2 options');
    }
  });

  it('returns INVALID_OPTION for option missing id', async () => {
    const request = {
      options: [
        { name: 'Option 1', attributes: { x: 1 } },
        { id: 'opt2', name: 'Option 2', attributes: { x: 2 } },
      ],
      constraints: [{ id: 'x', name: 'X', type: 'maximize' }],
    };

    const response = await postCompare(request);
    expect(response.status).toBe(400);

    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(false);
    if (!body.success) {
      expect(body.error.code).toBe('INVALID_OPTION');
    }
  });

  it('returns error with details for constraint missing type', async () => {
    const request = {
      options: [
        { id: 'opt1', name: 'Option 1', attributes: { x: 1 } },
        { id: 'opt2', name: 'Option 2', attributes: { x: 2 } },
      ],
      constraints: [{ id: 'x', name: 'X' }], // Missing type
    };

    const response = await postCompare(request);
    expect(response.status).toBe(400);

    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(false);
    if (!body.success) {
      expect(body.error.code).toBeDefined();
      expect(body.error.details).toBeDefined();
      expect(body.error.details?.some(d => d.includes('type'))).toBe(true);
    }
  });

  it('returns error with details for weight outside 1-10 range', async () => {
    const request = {
      options: [
        { id: 'opt1', name: 'Option 1', attributes: { x: 1 } },
        { id: 'opt2', name: 'Option 2', attributes: { x: 2 } },
      ],
      constraints: [{ id: 'x', name: 'X', type: 'maximize', weight: 15 }],
    };

    const response = await postCompare(request);
    expect(response.status).toBe(400);

    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(false);
    if (!body.success) {
      expect(body.error.code).toBeDefined();
      expect(body.error.details).toBeDefined();
      expect(body.error.details?.some(d => d.includes('weight'))).toBe(true);
    }
  });

  it('returns error with details for unknown constraint type', async () => {
    const request = {
      options: [
        { id: 'opt1', name: 'Option 1', attributes: { x: 1 } },
        { id: 'opt2', name: 'Option 2', attributes: { x: 2 } },
      ],
      constraints: [{ id: 'x', name: 'X', type: 'unknown' }],
    };

    const response = await postCompare(request);
    expect(response.status).toBe(400);

    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(false);
    if (!body.success) {
      expect(body.error.code).toBeDefined();
      expect(body.error.details).toBeDefined();
      expect(body.error.details?.some(d => d.includes('type'))).toBe(true);
    }
  });

  it('returns error with details for boolean constraint without targetValue', async () => {
    const request = {
      options: [
        { id: 'opt1', name: 'Option 1', attributes: { active: true } },
        { id: 'opt2', name: 'Option 2', attributes: { active: false } },
      ],
      constraints: [{ id: 'active', name: 'Active', type: 'boolean' }], // Missing targetValue
    };

    const response = await postCompare(request);
    expect(response.status).toBe(400);

    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(false);
    if (!body.success) {
      expect(body.error.code).toBeDefined();
      expect(body.error.details).toBeDefined();
      expect(body.error.details?.some(d => d.includes('targetValue'))).toBe(true);
    }
  });

  it('returns consistent error format for all validation errors', async () => {
    const invalidRequests = [
      { options: [], constraints: [] }, // No options
      { options: [{ id: 'a' }], constraints: [] }, // Invalid option
      { constraints: [{ id: 'c', name: 'C', type: 'minimize' }] }, // Missing options field
    ];

    for (const request of invalidRequests) {
      const response = await postCompare(request);
      expect(response.status).toBe(400);

      const body = await response.json() as ApiResponse;
      expect(body.success).toBe(false);
      if (!body.success) {
        // Verify consistent error structure (Req 5.4)
        expect(body.error).toBeDefined();
        expect(typeof body.error.code).toBe('string');
        expect(body.error.code.length).toBeGreaterThan(0);
        expect(typeof body.error.message).toBe('string');
        expect(body.error.message.length).toBeGreaterThan(0);
      }
    }
  });

  it('handles malformed JSON gracefully', async () => {
    const request = new Request('http://localhost/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ invalid json }',
    });

    const response = await app.fetch(request);
    expect(response.status).toBe(400);

    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(false);
    if (!body.success) {
      expect(body.error.code).toBe('INVALID_JSON');
    }
  });

  it('handles empty request body', async () => {
    const request = new Request('http://localhost/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '',
    });

    const response = await app.fetch(request);
    expect(response.status).toBe(400);

    const body = await response.json() as ApiResponse;
    expect(body.success).toBe(false);
  });
});

// ============================================================================
// Property-Based Tests
// ============================================================================

describe('Property Tests: API', () => {
  /**
   * Feature: decision-comparison-tool, Property 13: API Error Handling
   * For any invalid API request, the response shall contain an error object
   * with a non-empty code and message field.
   * Validates: Requirements 5.3
   */
  it('Property 13: API Error Handling - invalid requests return structured errors', async () => {
    // Generator for invalid requests (fewer than 2 options)
    const invalidRequestArb = fc.record({
      options: fc.array(
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 20 }),
          name: fc.string({ minLength: 1, maxLength: 50 }),
          attributes: fc.dictionary(
            fc.string({ minLength: 1, maxLength: 10 }),
            fc.oneof(fc.integer(), fc.boolean(), fc.string({ maxLength: 20 }))
          ),
        }),
        { minLength: 0, maxLength: 1 } // 0 or 1 options = invalid
      ),
      constraints: fc.array(
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 20 }),
          name: fc.string({ minLength: 1, maxLength: 50 }),
          type: fc.constantFrom('minimize', 'maximize'),
        }),
        { minLength: 0, maxLength: 5 }
      ),
    });

    await fc.assert(
      fc.asyncProperty(invalidRequestArb, async (request) => {
        const response = await postCompare(request);
        const body = await response.json() as ApiResponse;

        // Response should indicate failure
        expect(body.success).toBe(false);
        
        // Error object should exist with non-empty code and message
        if (!body.success) {
          expect(body.error).toBeDefined();
          expect(typeof body.error.code).toBe('string');
          expect(body.error.code.length).toBeGreaterThan(0);
          expect(typeof body.error.message).toBe('string');
          expect(body.error.message.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 100 }
    );
  });
});
