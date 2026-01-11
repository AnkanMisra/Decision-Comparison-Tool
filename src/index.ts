// Main entry point for the Decision Comparison Tool

import { app } from './api/api';

// Export the Hono app for external use
export { app };

// Re-export types for convenience
export type { ComparisonResponse, ErrorResponse, ApiResponse } from './api/api';
export type { ComparisonOutput, OptionSummary } from './formatter/formatter';
export type {
  Option,
  Constraint,
  AttributeValue,
  ComparisonRequest,
} from './types';

// Start the server
const port = 3000;

console.log(`Decision Comparison Tool API starting on port ${port}...`);

export default {
  port,
  fetch: app.fetch,
};
