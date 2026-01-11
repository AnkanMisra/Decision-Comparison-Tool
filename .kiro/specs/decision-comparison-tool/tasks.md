# Implementation Plan: Decision Comparison Tool

## Overview

This implementation plan builds the decision comparison tool incrementally, starting with core data types and validation, then evaluation logic, trade-off analysis, and finally the HTTP API. Each task builds on previous work with no orphaned code.

## Tasks

- [x] 1. Set up project structure and dependencies
  - Initialize Bun project with TypeScript
  - Install dependencies: hono, fast-check
  - Create directory structure: src/validator, src/evaluator, src/scorer, src/analyzer, src/formatter, src/api
  - Configure tsconfig.json for strict TypeScript
  - _Requirements: 5.1_

- [x] 2. Implement core types and request validation
  - [x] 2.1 Create core type definitions
    - Define Option, Constraint, AttributeValue interfaces in src/types.ts
    - Define ComparisonRequest, ValidationResult types
    - Define error code constants
    - _Requirements: 1.1, 1.2, 1.3_

  - [x] 2.2 Implement request validator
    - Create validateRequest function in src/validator/validator.ts
    - Validate minimum 2 options requirement
    - Validate option structure (id, name, attributes)
    - Validate constraint structure (id, name, type)
    - Validate weight range (1-10) if provided
    - Validate targetValue for boolean/match constraints
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

  - [x] 2.3 Write property tests for validation
    - **Property 1: Valid Request Acceptance**
    - **Property 2: Invalid Request Rejection**
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.4**

- [x] 3. Implement scoring system
  - [x] 3.1 Implement score calculation
    - Create calculateScore function in src/scorer/scorer.ts
    - Implement minimize scoring: score = maxScore * (1 - value/maxValue)
    - Implement maximize scoring: score = maxScore * (value/maxValue)
    - Implement boolean scoring: score = match ? maxScore : 0
    - Implement match scoring: score = exact match ? maxScore : 0
    - Generate explanation string for each score
    - _Requirements: 2.2, 2.4_

  - [x] 3.2 Implement weight normalization
    - Apply default weight (5) when not provided
    - Calculate weighted scores
    - _Requirements: 1.5_

  - [x] 3.3 Write property tests for scoring
    - **Property 3: Default Weight Assignment**
    - **Property 6: Score Explainability**
    - **Validates: Requirements 1.5, 2.4**

- [x] 4. Checkpoint - Ensure validation and scoring tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement option evaluator
  - [x] 5.1 Implement single option evaluation
    - Create evaluateOption function in src/evaluator/evaluator.ts
    - Evaluate option against all constraints
    - Produce ConstraintScore for each constraint
    - Calculate total and normalized scores
    - _Requirements: 2.1, 2.2_

  - [x] 5.2 Implement batch evaluation
    - Create evaluateAllOptions function
    - Evaluate all options independently
    - Return array of EvaluationResult
    - _Requirements: 2.1, 2.3_

  - [x] 5.3 Write property tests for evaluation
    - **Property 4: Evaluation Completeness**
    - **Property 5: No Hardcoded Winners**
    - **Validates: Requirements 2.1, 2.2, 2.3**

- [x] 6. Implement trade-off analyzer
  - [x] 6.1 Implement pros/cons generation
    - Create generateProsCons function in src/analyzer/analyzer.ts
    - Identify pros: constraints where option scores in top 25%
    - Identify cons: constraints where option scores in bottom 25%
    - Generate bestFitIf guidance based on top-scoring constraints
    - _Requirements: 3.2, 3.3, 3.5, 4.4_

  - [x] 6.2 Implement trade-off comparison
    - Create analyzeTradeOffs function
    - Compare each pair of options
    - Identify gains and losses for each comparison
    - Reference constraints in explanations
    - _Requirements: 3.4, 4.1, 4.2, 4.3_

  - [x] 6.3 Write property tests for trade-off analysis
    - **Property 8: Output Structure Completeness**
    - **Property 9: Trade-Off Generation**
    - **Property 10: Trade-Off Structure Completeness**
    - **Property 11: Trade-Offs Reference Constraints**
    - **Property 12: Low Scores Appear in Cons**
    - **Validates: Requirements 3.2, 3.3, 3.4, 3.5, 4.1, 4.2, 4.3, 4.4**

- [x] 7. Checkpoint - Ensure evaluator and analyzer tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Implement output formatter
  - [x] 8.1 Create output formatter
    - Create formatOutput function in src/formatter/formatter.ts
    - Build ComparisonOutput structure
    - Include summary with counts and scoring method
    - Include all option summaries with scores, pros, cons, bestFitIf
    - Include all trade-offs
    - Include scoring explanation
    - _Requirements: 3.1, 3.6, 6.1, 6.2, 6.3_

  - [x] 8.2 Write property tests for output formatting
    - **Property 7: Output Contains All Options**
    - **Validates: Requirements 3.1, 3.6**

- [x] 9. Implement HTTP API
  - [x] 9.1 Create Hono server and routes
    - Create src/api/api.ts with Hono app
    - Implement POST /compare endpoint
    - Implement GET /health endpoint
    - Wire together validator, evaluator, analyzer, formatter
    - _Requirements: 5.1, 5.2_

  - [x] 9.2 Implement error response handling
    - Return structured error responses for validation failures
    - Return structured error responses for processing errors
    - Ensure consistent response format
    - _Requirements: 5.3, 5.4_

  - [x] 9.3 Write property tests for API
    - **Property 13: API Error Handling**
    - **Validates: Requirements 5.3**

- [x] 10. Create entry point and integration
  - [x] 10.1 Create main entry point
    - Create src/index.ts as main entry
    - Export Hono app
    - Configure server to listen on port 3000
    - _Requirements: 5.1_

  - [x] 10.2 Write integration tests
    - Test full request/response flow
    - Test error scenarios end-to-end
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 11. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties
- Unit tests validate specific examples and edge cases
- All code runs on Bun runtime with TypeScript
