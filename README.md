# Decision Comparison Tool

A TypeScript API that evaluates multiple options against user-defined constraints, producing structured comparisons with pros, cons, and trade-offs. Built to help users make informed decisions rather than forcing a single "best" answer.

## Features

- **Independent Evaluation**: Each option is scored against every constraint without bias
- **Transparent Scoring**: Four constraint types with explainable calculations
- **Trade-Off Analysis**: Explicit gains/losses when choosing one option over another
- **Pros & Cons**: Automatically generated based on relative performance
- **Best Fit Guidance**: "Best fit if..." recommendations for each option
- **Weighted Constraints**: Prioritize what matters most (1-10 scale)

## Tech Stack

- **Runtime**: Bun
- **Language**: TypeScript
- **Framework**: Hono (HTTP server)
- **Testing**: Bun test + fast-check (property-based testing)

## Installation

```bash
bun install
```

## Running the Server

```bash
bun run src/index.ts
```

Server starts on `http://localhost:3000`

## Running Tests

```bash
bun test
```

## API Endpoints

### Health Check

```
GET /health
```

Response:
```json
{"status": "ok"}
```

### Compare Options

```
POST /compare
Content-Type: application/json
```

## Request Format

```typescript
{
  "options": [
    {
      "id": "unique-id",
      "name": "Display Name",
      "attributes": {
        "attributeKey": value  // string, number, or boolean
      }
    }
  ],
  "constraints": [
    {
      "id": "constraint-id",      // Must match attribute key in options
      "name": "Display Name",
      "type": "minimize" | "maximize" | "boolean" | "match",
      "weight": 1-10,             // Optional, defaults to 5
      "targetValue": value        // Required for boolean/match types
    }
  ]
}
```

### Constraint Types

| Type | Description | Scoring |
|------|-------------|---------|
| `minimize` | Lower values are better | `score = maxScore × (1 - value/maxValue)` |
| `maximize` | Higher values are better | `score = maxScore × (value/maxValue)` |
| `boolean` | Must match target boolean | Full score if matches, 0 otherwise |
| `match` | Must exactly match target | Full score if matches, 0 otherwise |

## Example Usage

### Request

```bash
curl -X POST http://localhost:3000/compare \
  -H "Content-Type: application/json" \
  -d '{
    "options": [
      {
        "id": "aws",
        "name": "AWS",
        "attributes": {
          "cost": 100,
          "latency": 50,
          "freeTier": true
        }
      },
      {
        "id": "gcp",
        "name": "Google Cloud",
        "attributes": {
          "cost": 120,
          "latency": 30,
          "freeTier": true
        }
      },
      {
        "id": "azure",
        "name": "Azure",
        "attributes": {
          "cost": 90,
          "latency": 60,
          "freeTier": false
        }
      }
    ],
    "constraints": [
      {
        "id": "cost",
        "name": "Monthly Cost",
        "type": "minimize",
        "weight": 8
      },
      {
        "id": "latency",
        "name": "Latency (ms)",
        "type": "minimize",
        "weight": 6
      },
      {
        "id": "freeTier",
        "name": "Free Tier Available",
        "type": "boolean",
        "targetValue": true,
        "weight": 4
      }
    ]
  }'
```

### Response

```json
{
  "success": true,
  "data": {
    "summary": {
      "optionCount": 3,
      "constraintCount": 3,
      "scoringMethod": "weighted-linear"
    },
    "options": [
      {
        "id": "aws",
        "name": "AWS",
        "score": 35.19,
        "pros": [],
        "cons": [],
        "bestFitIf": "Balanced option with no standout strengths",
        "constraintScores": [...]
      },
      {
        "id": "gcp",
        "name": "Google Cloud",
        "score": 38.89,
        "pros": ["Strong on Latency (ms)"],
        "cons": ["Weak on Monthly Cost"],
        "bestFitIf": "Best fit if you prioritize Latency (ms)",
        "constraintScores": [...]
      },
      {
        "id": "azure",
        "name": "Azure",
        "score": 11.11,
        "pros": ["Strong on Monthly Cost"],
        "cons": ["Weak on Latency (ms)", "Weak on Free Tier Available"],
        "bestFitIf": "Best fit if you prioritize Monthly Cost",
        "constraintScores": [...]
      }
    ],
    "tradeOffs": [
      {
        "optionA": "aws",
        "optionB": "gcp",
        "gains": ["Better Monthly Cost than Google Cloud"],
        "losses": ["Worse Latency (ms) than Google Cloud"],
        "constraintContext": ["cost", "latency"]
      }
    ],
    "scoringExplanation": "..."
  }
}
```

## Error Handling

Invalid requests return structured errors:

```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_OPTIONS",
    "message": "At least 2 options are required for comparison"
  }
}
```

### Error Codes

| Code | Description |
|------|-------------|
| `INSUFFICIENT_OPTIONS` | Fewer than 2 options provided |
| `INVALID_OPTION` | Option missing id, name, or attributes |
| `INVALID_CONSTRAINT` | Constraint missing id, name, or type |
| `INVALID_WEIGHT` | Weight outside 1-10 range |
| `INVALID_CONSTRAINT_TYPE` | Unknown constraint type |
| `MISSING_TARGET` | Boolean/match constraint without targetValue |

## Project Structure

```
src/
├── index.ts           # Entry point, starts server on port 3000
├── types.ts           # Core type definitions
├── api/
│   ├── api.ts         # Hono routes and request handling
│   └── api.test.ts    # API integration tests
├── validator/
│   ├── validator.ts   # Request validation logic
│   └── validator.test.ts
├── scorer/
│   ├── scorer.ts      # Score calculation for each constraint type
│   └── scorer.test.ts
├── evaluator/
│   ├── evaluator.ts   # Option evaluation against constraints
│   └── evaluator.test.ts
├── analyzer/
│   ├── analyzer.ts    # Trade-off and pros/cons generation
│   └── analyzer.test.ts
└── formatter/
    ├── formatter.ts   # Output structure formatting
    └── formatter.test.ts
```

## Testing

The project includes 71 tests covering:

- **Unit tests**: Specific examples and edge cases
- **Property-based tests**: Universal properties verified across random inputs

Key properties tested:
- Valid requests always produce results
- Invalid requests always return errors
- All options appear in output (no hidden winners)
- Trade-offs reference actual constraints
- Low-scoring constraints appear in cons

## Important Notes

1. **Constraint IDs must match attribute keys**: If your constraint has `id: "cost"`, your options must have `attributes: { "cost": value }`

2. **Minimum 2 options required**: The tool is for comparison, so single-option requests are rejected

3. **Weights are optional**: Default weight is 5 if not specified

4. **No single winner**: The tool provides analysis, not a forced recommendation
