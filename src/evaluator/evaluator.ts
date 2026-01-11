// Option evaluation logic for the Decision Comparison Tool

import type { Option, Constraint, AttributeValue } from '../types';
import { calculateWeightedScore, MAX_SCORE, getEffectiveWeight } from '../scorer/scorer';

// ============================================================================
// Types
// ============================================================================

export interface ConstraintScore {
  constraintId: string;
  rawScore: number;
  weightedScore: number;
  explanation: string;
}

export interface EvaluationResult {
  optionId: string;
  scores: ConstraintScore[];
  totalScore: number;
  normalizedScore: number; // 0-100
}

// ============================================================================
// Single Option Evaluation
// ============================================================================

/**
 * Collect all values for a specific constraint attribute across all options.
 * Used for relative scoring (minimize/maximize).
 */
function collectAllValuesForConstraint(
  options: Option[],
  constraintId: string
): AttributeValue[] {
  return options
    .map(opt => opt.attributes[constraintId])
    .filter((v): v is AttributeValue => v !== undefined);
}

/**
 * Evaluate a single option against all constraints.
 * Produces a ConstraintScore for each constraint and calculates total/normalized scores.
 */
export function evaluateOption(
  option: Option,
  constraints: Constraint[],
  allOptions: Option[]
): EvaluationResult {
  const scores: ConstraintScore[] = [];
  let totalWeightedScore = 0;
  let totalMaxPossibleScore = 0;

  for (const constraint of constraints) {
    const value = option.attributes[constraint.id];
    const allValues = collectAllValuesForConstraint(allOptions, constraint.id);
    
    // Calculate weighted score
    const result = calculateWeightedScore(
      value ?? getDefaultValue(constraint.type),
      constraint,
      allValues.length > 0 ? allValues : [value ?? getDefaultValue(constraint.type)]
    );

    const constraintScore: ConstraintScore = {
      constraintId: constraint.id,
      rawScore: result.rawScore,
      weightedScore: result.weightedScore,
      explanation: result.explanation,
    };

    scores.push(constraintScore);
    totalWeightedScore += result.weightedScore;
    
    // Calculate max possible score for this constraint
    const weight = getEffectiveWeight(constraint);
    totalMaxPossibleScore += MAX_SCORE * weight;
  }

  // Normalize score to 0-100 range
  const normalizedScore = totalMaxPossibleScore > 0
    ? (totalWeightedScore / totalMaxPossibleScore) * 100
    : 0;

  return {
    optionId: option.id,
    scores,
    totalScore: totalWeightedScore,
    normalizedScore,
  };
}

/**
 * Get default value for a constraint type when attribute is missing.
 */
function getDefaultValue(type: Constraint['type']): AttributeValue {
  switch (type) {
    case 'minimize':
    case 'maximize':
      return 0;
    case 'boolean':
      return false;
    case 'match':
      return '';
  }
}

// ============================================================================
// Batch Evaluation
// ============================================================================

/**
 * Evaluate all options independently against all constraints.
 * Returns an array of EvaluationResult, one for each option.
 */
export function evaluateAllOptions(
  options: Option[],
  constraints: Constraint[]
): EvaluationResult[] {
  return options.map(option => evaluateOption(option, constraints, options));
}
