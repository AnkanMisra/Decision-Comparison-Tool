# Design Document: Decision Comparison Tool

## Overview

The Decision Comparison Tool is a TypeScript application running on Bun that evaluates multiple options against user-provided constraints and produces structured comparison output. The system prioritizes transparency, explainability, and decision support over single-answer recommendations.

The architecture follows a clean separation between:
- **Input handling**: Request validation and parsing
- **Comparison logic**: Independent option evaluation and scoring
- **Explanation generation**: Trade-off analysis and output formatting

## Architecture

```mermaid
flowchart TB
    subgraph API["HTTP API Layer"]
        Router[Hono Router]
        Validator[Request Validator]
    end
    
    subgraph Core["Comparison Engine"]
        Evaluator[Option Evaluator]
        Scorer[Scoring System]
        TradeOffAnalyzer[Trade-Off Analyzer]
    end
    
    subgraph Output["Output Layer"]
        Formatter[Output Formatter]
        JSONRenderer[JSON Renderer]
    end
    
    Router --> Validator
    Validator --> Evaluator
    Evaluator --> Scorer
    Scorer --> TradeOffAnalyzer
    TradeOffAnalyzer --> Formatter
    Formatter --> JSONRenderer
```

## Components and Interfaces

### 1. Request Validator

Validates incoming comparison requests and normalizes input data.

```typescript
interface ComparisonRequest {
  options: Option[];
  constraints: Constraint[];
  priorities?: string[];
}

interface Option {
  id: string;
  name: string;
  attributes: Record<string, AttributeValue>;
}

interface Constraint {
  id: string;
  name: string;
  weight?: number; // 1-10, defaults to 5
  type: 'minimize' | 'maximize' | 'boolean' | 'match';
  targetValue?: AttributeValue;
}

type AttributeValue = string | number | boolean;

function validateRequest(request: unknown): ValidationResult<ComparisonRequest>;
```

### 2. Option Evaluator

Evaluates each option independently against all constraints.

```typescript
interface EvaluationResult {
  optionId: string;
  scores: ConstraintScore[];
  totalScore: number;
  normalizedScore: number; // 0-100
}

interface ConstraintScore {
  constraintId: string;
  rawScore: number;
  weightedScore: number;
  explanation: string;
}

function evaluateOption(option: Option, constraints: Constraint[]): EvaluationResult;
function evaluateAllOptions(options: Option[], constraints: Constraint[]): EvaluationResult[];
```

### 3. Scoring System

Transparent scoring logic with explainable calculations.

```typescript
interface ScoringConfig {
  defaultWeight: number;
  maxScore: number;
  normalizationMethod: 'linear' | 'percentile';
}

// Scoring rules by constraint type:
// - minimize: score = maxScore * (1 - (value / maxValue))
// - maximize: score = maxScore * (value / maxValue)
// - boolean: score = value matches target ? maxScore : 0
// - match: score = value === target ? maxScore : 0

function calculateScore(
  value: AttributeValue,
  constraint: Constraint,
  allValues: AttributeValue[]
): { score: number; explanation: string };
```

### 4. Trade-Off Analyzer

Generates explicit trade-off explanations between options.

```typescript
interface TradeOff {
  optionA: string;
  optionB: string;
  gains: string[];  // What optionA gains over optionB
  losses: string[]; // What optionA loses compared to optionB
  constraintContext: string[]; // Which constraints drive this trade-off
}

interface ProsCons {
  optionId: string;
  pros: string[];
  cons: string[];
  bestFitIf: string;
}

function analyzeTradeOffs(evaluations: EvaluationResult[], options: Option[], constraints: Constraint[]): TradeOff[];
function generateProsCons(evaluation: EvaluationResult, option: Option, constraints: Constraint[]): ProsCons;
```

### 5. Output Formatter

Structures comparison results for clear presentation.

```typescript
interface ComparisonOutput {
  summary: {
    optionCount: number;
    constraintCount: number;
    scoringMethod: string;
  };
  options: OptionSummary[];
  tradeOffs: TradeOff[];
  scoringExplanation: string;
}

interface OptionSummary {
  id: string;
  name: string;
  score: number;
  pros: string[];
  cons: string[];
  bestFitIf: string;
  constraintScores: {
    constraint: string;
    score: number;
    explanation: string;
  }[];
}

function formatOutput(
  evaluations: EvaluationResult[],
  tradeOffs: TradeOff[],
  prosCons: ProsCons[],
  options: Option[],
  constraints: Constraint[]
): ComparisonOutput;
```

### 6. HTTP API (Hono)

```typescript
// POST /compare
// Request body: ComparisonRequest
// Response: ComparisonOutput

// GET /health
// Response: { status: 'ok' }
```

## Data Models

### Request Schema

```typescript
// Full request structure
interface ComparisonRequest {
  options: {
    id: string;           // Unique identifier
    name: string;         // Display name
    attributes: {         // Key-value pairs for evaluation
      [key: string]: string | number | boolean;
    };
  }[];
  constraints: {
    id: string;           // Unique identifier
    name: string;         // Display name
    weight?: number;      // 1-10, optional
    type: 'minimize' | 'maximize' | 'boolean' | 'match';
    targetValue?: string | number | boolean;  // Required for boolean/match
  }[];
  priorities?: string[]; // Optional ordered list of constraint IDs
}
```

### Response Schema

```typescript
interface ComparisonResponse {
  success: boolean;
  data?: ComparisonOutput;
  error?: {
    code: string;
    message: string;
    details?: string[];
  };
}
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid Request Acceptance

*For any* comparison request containing at least two options and a list of constraints (with or without weights), the Comparison_Engine shall accept the request without error and produce a result.

**Validates: Requirements 1.1, 1.2, 1.3**

### Property 2: Invalid Request Rejection

*For any* comparison request containing fewer than two options (0 or 1), the Comparison_Engine shall return a validation error with an appropriate error message.

**Validates: Requirements 1.4**

### Property 3: Default Weight Assignment

*For any* constraint provided without an explicit weight, the Comparison_Engine shall assign the default weight value (5), and all such constraints shall have equal weight in scoring.

**Validates: Requirements 1.5**

### Property 4: Evaluation Completeness

*For any* valid comparison request with N options and M constraints, the evaluation result shall contain exactly N × M constraint scores, one for each option-constraint pair.

**Validates: Requirements 2.1, 2.2**

### Property 5: No Hardcoded Winners

*For any* two options A and B where A has better values for all constraints than B, option A shall score higher than B. Conversely, if we swap the attribute values between A and B, the relative ranking shall also swap.

**Validates: Requirements 2.3**

### Property 6: Score Explainability

*For any* constraint score in the evaluation result, there shall be a non-empty explanation string describing how the score was calculated.

**Validates: Requirements 2.4**

### Property 7: Output Contains All Options

*For any* valid comparison request with N options, the output shall contain exactly N option summaries, and no single "winner" shall be declared unless explicitly requested.

**Validates: Requirements 3.1, 3.6**

### Property 8: Output Structure Completeness

*For any* option in the comparison output, the option summary shall contain: a pros array, a cons array, and a non-empty bestFitIf string.

**Validates: Requirements 3.2, 3.3, 3.5**

### Property 9: Trade-Off Generation

*For any* comparison with N options where N ≥ 2, the output shall contain trade-off comparisons covering the relationships between options.

**Validates: Requirements 3.4**

### Property 10: Trade-Off Structure Completeness

*For any* trade-off in the output, it shall contain a gains array and a losses array describing what is gained and lost when choosing one option over another.

**Validates: Requirements 4.1, 4.2**

### Property 11: Trade-Offs Reference Constraints

*For any* trade-off explanation, the constraintContext array shall contain references to constraint IDs or names from the original request.

**Validates: Requirements 4.3**

### Property 12: Low Scores Appear in Cons

*For any* option that scores in the bottom 25% on a constraint relative to other options, that constraint shall appear in the option's cons list.

**Validates: Requirements 4.4**

### Property 13: API Error Handling

*For any* invalid API request, the response shall contain an error object with a non-empty code and message field.

**Validates: Requirements 5.3**

## Error Handling

### Input Validation Errors

| Error Code | Condition | Message |
|------------|-----------|---------|
| `INSUFFICIENT_OPTIONS` | Fewer than 2 options provided | "At least 2 options are required for comparison" |
| `INVALID_OPTION` | Option missing required fields | "Option must have id, name, and attributes" |
| `INVALID_CONSTRAINT` | Constraint missing required fields | "Constraint must have id, name, and type" |
| `INVALID_WEIGHT` | Weight outside 1-10 range | "Constraint weight must be between 1 and 10" |
| `INVALID_CONSTRAINT_TYPE` | Unknown constraint type | "Constraint type must be: minimize, maximize, boolean, or match" |
| `MISSING_TARGET` | Boolean/match constraint without target | "Boolean and match constraints require targetValue" |

### Processing Errors

| Error Code | Condition | Message |
|------------|-----------|---------|
| `MISSING_ATTRIBUTE` | Option lacks attribute for constraint | "Option '{optionId}' missing attribute for constraint '{constraintId}'" |
| `TYPE_MISMATCH` | Attribute type doesn't match constraint | "Attribute type mismatch for constraint '{constraintId}'" |

### Response Format

All errors return:
```typescript
{
  success: false,
  error: {
    code: string,
    message: string,
    details?: string[]
  }
}
```

## Testing Strategy

### Dual Testing Approach

This project uses both unit tests and property-based tests for comprehensive coverage:

- **Unit tests**: Verify specific examples, edge cases, and error conditions
- **Property-based tests**: Verify universal properties across randomly generated inputs

### Property-Based Testing Configuration

- **Library**: `fast-check` for TypeScript/Bun
- **Minimum iterations**: 100 per property test
- **Tag format**: `Feature: decision-comparison-tool, Property {number}: {property_text}`

### Test Organization

```
src/
├── validator/
│   ├── validator.ts
│   └── validator.test.ts      # Unit + Property tests for validation
├── evaluator/
│   ├── evaluator.ts
│   └── evaluator.test.ts      # Unit + Property tests for evaluation
├── scorer/
│   ├── scorer.ts
│   └── scorer.test.ts         # Unit + Property tests for scoring
├── analyzer/
│   ├── analyzer.ts
│   └── analyzer.test.ts       # Unit + Property tests for trade-offs
├── formatter/
│   ├── formatter.ts
│   └── formatter.test.ts      # Unit tests for formatting
└── api/
    ├── api.ts
    └── api.test.ts            # Integration tests for HTTP endpoints
```

### Generator Strategy

Custom generators for property tests:

```typescript
// Generate valid options with random attributes
const optionArb = fc.record({
  id: fc.uuid(),
  name: fc.string({ minLength: 1, maxLength: 50 }),
  attributes: fc.dictionary(
    fc.string({ minLength: 1, maxLength: 20 }),
    fc.oneof(fc.integer(), fc.double(), fc.boolean(), fc.string())
  )
});

// Generate valid constraints
const constraintArb = fc.record({
  id: fc.uuid(),
  name: fc.string({ minLength: 1, maxLength: 50 }),
  weight: fc.option(fc.integer({ min: 1, max: 10 })),
  type: fc.constantFrom('minimize', 'maximize', 'boolean', 'match')
});

// Generate valid comparison requests (2+ options)
const validRequestArb = fc.record({
  options: fc.array(optionArb, { minLength: 2, maxLength: 10 }),
  constraints: fc.array(constraintArb, { minLength: 1, maxLength: 10 })
});
```

### Key Test Scenarios

1. **Validation tests**: Valid/invalid requests, boundary conditions
2. **Scoring tests**: All constraint types, weight application, normalization
3. **Trade-off tests**: Correct gain/loss identification, constraint references
4. **Output tests**: Structure completeness, no hidden downsides
5. **API tests**: Endpoint availability, response format, error handling
