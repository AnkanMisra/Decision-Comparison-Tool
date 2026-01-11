// Core type definitions for the Decision Comparison Tool

// ============================================================================
// Primitive Types
// ============================================================================

export type AttributeValue = string | number | boolean;

// ============================================================================
// Input Types
// ============================================================================

export interface Option {
  id: string;
  name: string;
  attributes: Record<string, AttributeValue>;
}

export type ConstraintType = 'minimize' | 'maximize' | 'boolean' | 'match';

export interface Constraint {
  id: string;
  name: string;
  weight?: number; // 1-10, defaults to 5
  type: ConstraintType;
  targetValue?: AttributeValue; // Required for boolean/match constraints
}

export interface ComparisonRequest {
  options: Option[];
  constraints: Constraint[];
  priorities?: string[]; // Optional ordered list of constraint IDs
}

// ============================================================================
// Validation Types
// ============================================================================

export interface ValidationSuccess<T> {
  success: true;
  data: T;
}

export interface ValidationError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: string[];
  };
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationError;

// ============================================================================
// Error Codes
// ============================================================================

export const ErrorCodes = {
  INSUFFICIENT_OPTIONS: 'INSUFFICIENT_OPTIONS',
  INVALID_OPTION: 'INVALID_OPTION',
  INVALID_CONSTRAINT: 'INVALID_CONSTRAINT',
  INVALID_WEIGHT: 'INVALID_WEIGHT',
  INVALID_CONSTRAINT_TYPE: 'INVALID_CONSTRAINT_TYPE',
  MISSING_TARGET: 'MISSING_TARGET',
  MISSING_ATTRIBUTE: 'MISSING_ATTRIBUTE',
  TYPE_MISMATCH: 'TYPE_MISMATCH',
} as const;

export type ErrorCode = typeof ErrorCodes[keyof typeof ErrorCodes];

// ============================================================================
// Error Messages
// ============================================================================

export const ErrorMessages: Record<ErrorCode, string> = {
  [ErrorCodes.INSUFFICIENT_OPTIONS]: 'At least 2 options are required for comparison',
  [ErrorCodes.INVALID_OPTION]: 'Option must have id, name, and attributes',
  [ErrorCodes.INVALID_CONSTRAINT]: 'Constraint must have id, name, and type',
  [ErrorCodes.INVALID_WEIGHT]: 'Constraint weight must be between 1 and 10',
  [ErrorCodes.INVALID_CONSTRAINT_TYPE]: 'Constraint type must be: minimize, maximize, boolean, or match',
  [ErrorCodes.MISSING_TARGET]: 'Boolean and match constraints require targetValue',
  [ErrorCodes.MISSING_ATTRIBUTE]: "Option '{optionId}' missing attribute for constraint '{constraintId}'",
  [ErrorCodes.TYPE_MISMATCH]: "Attribute type mismatch for constraint '{constraintId}'",
};
