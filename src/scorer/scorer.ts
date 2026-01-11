// Scoring system logic for the Decision Comparison Tool

import type { AttributeValue, Constraint } from '../types';

// ============================================================================
// Configuration
// ============================================================================

export const DEFAULT_WEIGHT = 5;
export const MAX_SCORE = 100;

// ============================================================================
// Types
// ============================================================================

export interface ScoreResult {
  score: number;
  explanation: string;
}

export interface WeightedScoreResult extends ScoreResult {
  rawScore: number;
  weightedScore: number;
  weight: number;
}

// ============================================================================
// Score Calculation
// ============================================================================

/**
 * Calculate score for a minimize constraint.
 * Lower values are better: score = maxScore * (1 - value/maxValue)
 */
function calculateMinimizeScore(
  value: number,
  allValues: number[]
): ScoreResult {
  const maxValue = Math.max(...allValues);
  
  // Handle edge case where all values are 0
  if (maxValue === 0) {
    return {
      score: MAX_SCORE,
      explanation: `Value ${value} scores ${MAX_SCORE} (all values are 0, lower is better)`,
    };
  }
  
  const score = MAX_SCORE * (1 - value / maxValue);
  return {
    score,
    explanation: `Value ${value} scores ${score.toFixed(1)} (lower is better, max value: ${maxValue})`,
  };
}

/**
 * Calculate score for a maximize constraint.
 * Higher values are better: score = maxScore * (value/maxValue)
 */
function calculateMaximizeScore(
  value: number,
  allValues: number[]
): ScoreResult {
  const maxValue = Math.max(...allValues);
  
  // Handle edge case where all values are 0
  if (maxValue === 0) {
    return {
      score: 0,
      explanation: `Value ${value} scores 0 (all values are 0, higher is better)`,
    };
  }
  
  const score = MAX_SCORE * (value / maxValue);
  return {
    score,
    explanation: `Value ${value} scores ${score.toFixed(1)} (higher is better, max value: ${maxValue})`,
  };
}

/**
 * Calculate score for a boolean constraint.
 * Matches target: maxScore, otherwise: 0
 */
function calculateBooleanScore(
  value: boolean,
  targetValue: boolean
): ScoreResult {
  const matches = value === targetValue;
  const score = matches ? MAX_SCORE : 0;
  return {
    score,
    explanation: `Value ${value} ${matches ? 'matches' : 'does not match'} target ${targetValue}, scores ${score}`,
  };
}

/**
 * Calculate score for a match constraint.
 * Exact match: maxScore, otherwise: 0
 */
function calculateMatchScore(
  value: AttributeValue,
  targetValue: AttributeValue
): ScoreResult {
  const matches = value === targetValue;
  const score = matches ? MAX_SCORE : 0;
  return {
    score,
    explanation: `Value "${value}" ${matches ? 'matches' : 'does not match'} target "${targetValue}", scores ${score}`,
  };
}

/**
 * Calculate score for a value against a constraint.
 * Dispatches to the appropriate scoring function based on constraint type.
 */
export function calculateScore(
  value: AttributeValue,
  constraint: Constraint,
  allValues: AttributeValue[]
): ScoreResult {
  switch (constraint.type) {
    case 'minimize': {
      const numericValue = typeof value === 'number' ? value : 0;
      const numericAllValues = allValues
        .filter((v): v is number => typeof v === 'number');
      return calculateMinimizeScore(numericValue, numericAllValues);
    }
    
    case 'maximize': {
      const numericValue = typeof value === 'number' ? value : 0;
      const numericAllValues = allValues
        .filter((v): v is number => typeof v === 'number');
      return calculateMaximizeScore(numericValue, numericAllValues);
    }
    
    case 'boolean': {
      const boolValue = typeof value === 'boolean' ? value : false;
      const targetBool = typeof constraint.targetValue === 'boolean' 
        ? constraint.targetValue 
        : true;
      return calculateBooleanScore(boolValue, targetBool);
    }
    
    case 'match': {
      const targetValue = constraint.targetValue ?? '';
      return calculateMatchScore(value, targetValue);
    }
    
    default: {
      // Should never happen with proper validation
      return {
        score: 0,
        explanation: `Unknown constraint type: ${constraint.type}`,
      };
    }
  }
}

// ============================================================================
// Weight Normalization
// ============================================================================

/**
 * Get the effective weight for a constraint.
 * Returns the constraint's weight if provided, otherwise returns DEFAULT_WEIGHT.
 */
export function getEffectiveWeight(constraint: Constraint): number {
  return constraint.weight ?? DEFAULT_WEIGHT;
}

/**
 * Calculate weighted score for a value against a constraint.
 * Applies the constraint's weight (or default) to the raw score.
 */
export function calculateWeightedScore(
  value: AttributeValue,
  constraint: Constraint,
  allValues: AttributeValue[]
): WeightedScoreResult {
  const { score, explanation } = calculateScore(value, constraint, allValues);
  const weight = getEffectiveWeight(constraint);
  const weightedScore = score * weight;
  
  return {
    rawScore: score,
    weightedScore,
    weight,
    score: weightedScore,
    explanation: `${explanation} (weight: ${weight}, weighted score: ${weightedScore.toFixed(1)})`,
  };
}
