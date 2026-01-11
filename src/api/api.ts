// HTTP API with Hono for the Decision Comparison Tool

import { Hono } from 'hono';
import { validateRequest } from '../validator/validator';
import { evaluateAllOptions } from '../evaluator/evaluator';
import { analyzeTradeOffs, generateAllProsCons } from '../analyzer/analyzer';
import { formatOutput, type ComparisonOutput } from '../formatter/formatter';
import { ErrorCodes } from '../types';

// ============================================================================
// Types
// ============================================================================

export interface ComparisonResponse {
  success: true;
  data: ComparisonOutput;
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: string[];
  };
}

export type ApiResponse = ComparisonResponse | ErrorResponse;

// ============================================================================
// Error Response Helpers
// ============================================================================

/**
 * Create a structured error response
 */
function createErrorResponse(
  code: string,
  message: string,
  details?: string[]
): ErrorResponse {
  const response: ErrorResponse = {
    success: false,
    error: {
      code,
      message,
    },
  };
  if (details && details.length > 0) {
    response.error.details = details;
  }
  return response;
}

// ============================================================================
// Hono App
// ============================================================================

export const app = new Hono();

// Health check endpoint
app.get('/health', (c) => {
  return c.json({ status: 'ok' });
});

// Comparison endpoint
app.post('/compare', async (c) => {
  try {
    // Parse request body
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json(
        createErrorResponse('INVALID_JSON', 'Invalid JSON in request body'),
        400
      );
    }

    // Validate request
    const validationResult = validateRequest(body);

    if (!validationResult.success) {
      return c.json(
        createErrorResponse(
          validationResult.error.code,
          validationResult.error.message,
          validationResult.error.details
        ),
        400
      );
    }

    const request = validationResult.data;

    // Process comparison
    try {
      // Evaluate all options
      const evaluations = evaluateAllOptions(request.options, request.constraints);

      // Generate pros/cons for all options
      const prosCons = generateAllProsCons(evaluations, request.options, request.constraints);

      // Analyze trade-offs
      const tradeOffs = analyzeTradeOffs(evaluations, request.options, request.constraints);

      // Format output
      const output = formatOutput(
        evaluations,
        tradeOffs,
        prosCons,
        request.options,
        request.constraints
      );

      const response: ComparisonResponse = {
        success: true,
        data: output,
      };

      return c.json(response);
    } catch (processingError) {
      // Handle processing errors (e.g., missing attributes, type mismatches)
      const errorMessage = processingError instanceof Error 
        ? processingError.message 
        : 'Error processing comparison';
      
      // Check if it's a known processing error
      const isKnownError = errorMessage.includes('missing attribute') || 
                          errorMessage.includes('type mismatch') ||
                          errorMessage.includes('Option not found');
      
      return c.json(
        createErrorResponse(
          isKnownError ? ErrorCodes.MISSING_ATTRIBUTE : 'PROCESSING_ERROR',
          errorMessage
        ),
        isKnownError ? 400 : 500
      );
    }
  } catch (error) {
    // Handle unexpected errors
    return c.json(
      createErrorResponse(
        'INTERNAL_ERROR',
        error instanceof Error ? error.message : 'An unexpected error occurred'
      ),
      500
    );
  }
});

export default app;
