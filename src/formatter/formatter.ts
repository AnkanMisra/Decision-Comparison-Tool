// Output formatting logic for the Decision Comparison Tool

import type { Option, Constraint } from '../types';
import type { EvaluationResult } from '../evaluator/evaluator';
import type { ProsCons, TradeOff } from '../analyzer/analyzer';

// ============================================================================
// Types
// ============================================================================

export interface ConstraintScoreSummary {
  constraint: string;
  score: number;
  explanation: string;
}

export interface OptionSummary {
  id: string;
  name: string;
  score: number;
  pros: string[];
  cons: string[];
  bestFitIf: string;
  constraintScores: ConstraintScoreSummary[];
}

export interface ComparisonSummary {
  optionCount: number;
  constraintCount: number;
  scoringMethod: string;
}

export interface ComparisonOutput {
  summary: ComparisonSummary;
  options: OptionSummary[];
  tradeOffs: TradeOff[];
  scoringExplanation: string;
}

// ============================================================================
// Scoring Explanation
// ============================================================================

const SCORING_EXPLANATION = `Scoring Method:
- Minimize constraints: score = maxScore × (1 - value/maxValue). Lower values score higher.
- Maximize constraints: score = maxScore × (value/maxValue). Higher values score higher.
- Boolean constraints: Full score if value matches target, zero otherwise.
- Match constraints: Full score if value exactly matches target, zero otherwise.
- Weights (1-10) multiply the raw score. Default weight is 5.
- Normalized scores are scaled to 0-100 for easy comparison.`;

// ============================================================================
// Output Formatting
// ============================================================================

/**
 * Get constraint name by ID from the constraints array.
 */
function getConstraintName(constraintId: string, constraints: Constraint[]): string {
  const constraint = constraints.find(c => c.id === constraintId);
  return constraint?.name ?? constraintId;
}

/**
 * Build an OptionSummary from evaluation results and pros/cons.
 */
function buildOptionSummary(
  evaluation: EvaluationResult,
  option: Option,
  prosCons: ProsCons,
  constraints: Constraint[]
): OptionSummary {
  const constraintScores: ConstraintScoreSummary[] = evaluation.scores.map(score => ({
    constraint: getConstraintName(score.constraintId, constraints),
    score: score.weightedScore,
    explanation: score.explanation,
  }));

  return {
    id: option.id,
    name: option.name,
    score: evaluation.normalizedScore,
    pros: prosCons.pros,
    cons: prosCons.cons,
    bestFitIf: prosCons.bestFitIf,
    constraintScores,
  };
}

/**
 * Format comparison output from evaluation results, trade-offs, and pros/cons.
 * Builds the complete ComparisonOutput structure with:
 * - Summary with counts and scoring method
 * - All option summaries with scores, pros, cons, bestFitIf
 * - All trade-offs
 * - Scoring explanation
 */
export function formatOutput(
  evaluations: EvaluationResult[],
  tradeOffs: TradeOff[],
  prosCons: ProsCons[],
  options: Option[],
  constraints: Constraint[]
): ComparisonOutput {
  // Build summary
  const summary: ComparisonSummary = {
    optionCount: options.length,
    constraintCount: constraints.length,
    scoringMethod: 'weighted-linear',
  };

  // Build option summaries
  const optionSummaries: OptionSummary[] = evaluations.map(evaluation => {
    const option = options.find(o => o.id === evaluation.optionId);
    const optionProsCons = prosCons.find(pc => pc.optionId === evaluation.optionId);

    if (!option) {
      throw new Error(`Option not found: ${evaluation.optionId}`);
    }

    // Use empty pros/cons if not found (shouldn't happen with valid input)
    const defaultProsCons: ProsCons = {
      optionId: evaluation.optionId,
      pros: [],
      cons: [],
      bestFitIf: 'No specific guidance available',
    };

    return buildOptionSummary(
      evaluation,
      option,
      optionProsCons ?? defaultProsCons,
      constraints
    );
  });

  return {
    summary,
    options: optionSummaries,
    tradeOffs,
    scoringExplanation: SCORING_EXPLANATION,
  };
}
