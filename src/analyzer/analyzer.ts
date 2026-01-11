// Trade-off analysis logic for the Decision Comparison Tool

import type { Option, Constraint } from '../types';
import type { EvaluationResult } from '../evaluator/evaluator';

// ============================================================================
// Types
// ============================================================================

export interface ProsCons {
  optionId: string;
  pros: string[];
  cons: string[];
  bestFitIf: string;
}

export interface TradeOff {
  optionA: string;
  optionB: string;
  gains: string[];
  losses: string[];
  constraintContext: string[];
}

// ============================================================================
// Pros/Cons Generation
// ============================================================================

/**
 * Calculate the percentile rank of a score among all scores for a constraint.
 * Returns a value between 0 and 1, where 1 is the best.
 */
function calculatePercentileRank(
  score: number,
  allScoresForConstraint: number[]
): number {
  if (allScoresForConstraint.length <= 1) {
    return 0.5; // Single option gets middle rank
  }
  
  const sorted = [...allScoresForConstraint].sort((a, b) => a - b);
  const rank = sorted.indexOf(score);
  return rank / (sorted.length - 1);
}

/**
 * Get constraint name by ID from the constraints array.
 */
function getConstraintName(constraintId: string, constraints: Constraint[]): string {
  const constraint = constraints.find(c => c.id === constraintId);
  return constraint?.name ?? constraintId;
}

/**
 * Generate pros, cons, and bestFitIf guidance for a single option.
 * - Pros: constraints where option scores in top 25% (percentile >= 0.75)
 * - Cons: constraints where option scores in bottom 25% (percentile <= 0.25)
 * - bestFitIf: guidance based on top-scoring constraints
 */
export function generateProsCons(
  evaluation: EvaluationResult,
  option: Option,
  constraints: Constraint[],
  allEvaluations: EvaluationResult[]
): ProsCons {
  const pros: string[] = [];
  const cons: string[] = [];
  const topConstraints: string[] = [];

  for (const score of evaluation.scores) {
    // Collect all weighted scores for this constraint across all options
    const allScoresForConstraint = allEvaluations.map(e => {
      const s = e.scores.find(cs => cs.constraintId === score.constraintId);
      return s?.weightedScore ?? 0;
    });

    const percentile = calculatePercentileRank(score.weightedScore, allScoresForConstraint);
    const constraintName = getConstraintName(score.constraintId, constraints);

    // Top 25% = pro
    if (percentile >= 0.75) {
      pros.push(`Strong on ${constraintName}`);
      topConstraints.push(constraintName);
    }
    
    // Bottom 25% = con
    if (percentile <= 0.25) {
      cons.push(`Weak on ${constraintName}`);
    }
  }

  // Generate bestFitIf guidance based on top-scoring constraints
  let bestFitIf: string;
  if (topConstraints.length > 0) {
    bestFitIf = `Best fit if you prioritize ${topConstraints.join(', ')}`;
  } else {
    bestFitIf = `Balanced option with no standout strengths`;
  }

  return {
    optionId: option.id,
    pros,
    cons,
    bestFitIf,
  };
}

/**
 * Generate pros/cons for all options.
 */
export function generateAllProsCons(
  evaluations: EvaluationResult[],
  options: Option[],
  constraints: Constraint[]
): ProsCons[] {
  return evaluations.map(evaluation => {
    const option = options.find(o => o.id === evaluation.optionId);
    if (!option) {
      throw new Error(`Option not found: ${evaluation.optionId}`);
    }
    return generateProsCons(evaluation, option, constraints, evaluations);
  });
}

// ============================================================================
// Trade-Off Analysis
// ============================================================================

/**
 * Compare two options and identify gains/losses when choosing optionA over optionB.
 * Gains: constraints where optionA scores higher than optionB
 * Losses: constraints where optionA scores lower than optionB
 */
function compareOptions(
  evalA: EvaluationResult,
  evalB: EvaluationResult,
  options: Option[],
  constraints: Constraint[]
): TradeOff {
  const gains: string[] = [];
  const losses: string[] = [];
  const constraintContext: string[] = [];

  const optionB = options.find(o => o.id === evalB.optionId);
  const optionBName = optionB?.name ?? evalB.optionId;

  for (const scoreA of evalA.scores) {
    const scoreB = evalB.scores.find(s => s.constraintId === scoreA.constraintId);
    if (!scoreB) continue;

    const constraintName = getConstraintName(scoreA.constraintId, constraints);
    const diff = scoreA.weightedScore - scoreB.weightedScore;

    // Significant difference threshold (avoid noise from tiny differences)
    const threshold = 0.01;

    if (diff > threshold) {
      gains.push(`Better ${constraintName} than ${optionBName}`);
      constraintContext.push(scoreA.constraintId);
    } else if (diff < -threshold) {
      losses.push(`Worse ${constraintName} than ${optionBName}`);
      constraintContext.push(scoreA.constraintId);
    }
  }

  return {
    optionA: evalA.optionId,
    optionB: evalB.optionId,
    gains,
    losses,
    constraintContext: [...new Set(constraintContext)], // Remove duplicates
  };
}

/**
 * Analyze trade-offs between all pairs of options.
 * For N options, generates N*(N-1)/2 trade-off comparisons (each pair once).
 */
export function analyzeTradeOffs(
  evaluations: EvaluationResult[],
  options: Option[],
  constraints: Constraint[]
): TradeOff[] {
  const tradeOffs: TradeOff[] = [];

  // Compare each pair of options
  for (let i = 0; i < evaluations.length; i++) {
    for (let j = i + 1; j < evaluations.length; j++) {
      const evalA = evaluations[i]!;
      const evalB = evaluations[j]!;

      // Generate trade-off from A's perspective
      const tradeOff = compareOptions(evalA, evalB, options, constraints);
      tradeOffs.push(tradeOff);
    }
  }

  return tradeOffs;
}
