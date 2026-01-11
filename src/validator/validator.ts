// Request validation logic

import {
  type ComparisonRequest,
  type ValidationResult,
  type ConstraintType,
  ErrorCodes,
  ErrorMessages,
} from '../types';

const VALID_CONSTRAINT_TYPES: ConstraintType[] = ['minimize', 'maximize', 'boolean', 'match'];
const MIN_WEIGHT = 1;
const MAX_WEIGHT = 10;

/**
 * Validates that a value is a non-empty string
 */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/**
 * Validates that a value is a valid AttributeValue (string, number, or boolean)
 */
function isValidAttributeValue(value: unknown): boolean {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
}

/**
 * Validates a single option structure
 */
function validateOption(option: unknown, index: number): string[] {
  const errors: string[] = [];

  if (typeof option !== 'object' || option === null) {
    errors.push(`Option at index ${index}: must be an object`);
    return errors;
  }

  const opt = option as Record<string, unknown>;

  if (!isNonEmptyString(opt.id)) {
    errors.push(`Option at index ${index}: id must be a non-empty string`);
  }

  if (!isNonEmptyString(opt.name)) {
    errors.push(`Option at index ${index}: name must be a non-empty string`);
  }

  if (typeof opt.attributes !== 'object' || opt.attributes === null || Array.isArray(opt.attributes)) {
    errors.push(`Option at index ${index}: attributes must be an object`);
  } else {
    const attrs = opt.attributes as Record<string, unknown>;
    for (const [key, value] of Object.entries(attrs)) {
      if (!isValidAttributeValue(value)) {
        errors.push(`Option at index ${index}: attribute '${key}' must be a string, number, or boolean`);
      }
    }
  }

  return errors;
}

/**
 * Validates a single constraint structure
 */
function validateConstraint(constraint: unknown, index: number): string[] {
  const errors: string[] = [];

  if (typeof constraint !== 'object' || constraint === null) {
    errors.push(`Constraint at index ${index}: must be an object`);
    return errors;
  }

  const con = constraint as Record<string, unknown>;

  if (!isNonEmptyString(con.id)) {
    errors.push(`Constraint at index ${index}: id must be a non-empty string`);
  }

  if (!isNonEmptyString(con.name)) {
    errors.push(`Constraint at index ${index}: name must be a non-empty string`);
  }

  // Validate type
  if (!isNonEmptyString(con.type) || !VALID_CONSTRAINT_TYPES.includes(con.type as ConstraintType)) {
    errors.push(`Constraint at index ${index}: ${ErrorMessages[ErrorCodes.INVALID_CONSTRAINT_TYPE]}`);
  }

  // Validate weight if provided
  if (con.weight !== undefined) {
    if (typeof con.weight !== 'number' || con.weight < MIN_WEIGHT || con.weight > MAX_WEIGHT) {
      errors.push(`Constraint at index ${index}: ${ErrorMessages[ErrorCodes.INVALID_WEIGHT]}`);
    }
  }

  // Validate targetValue for boolean/match constraints
  const constraintType = con.type as ConstraintType;
  if (constraintType === 'boolean' || constraintType === 'match') {
    if (con.targetValue === undefined || !isValidAttributeValue(con.targetValue)) {
      errors.push(`Constraint at index ${index}: ${ErrorMessages[ErrorCodes.MISSING_TARGET]}`);
    }
  }

  return errors;
}

/**
 * Validates a comparison request and returns a ValidationResult
 */
export function validateRequest(request: unknown): ValidationResult<ComparisonRequest> {
  const errors: string[] = [];

  // Check if request is an object
  if (typeof request !== 'object' || request === null) {
    return {
      success: false,
      error: {
        code: ErrorCodes.INVALID_OPTION,
        message: 'Request must be an object',
      },
    };
  }

  const req = request as Record<string, unknown>;

  // Validate options array exists and is an array
  if (!Array.isArray(req.options)) {
    return {
      success: false,
      error: {
        code: ErrorCodes.INVALID_OPTION,
        message: 'Options must be an array',
      },
    };
  }

  // Validate minimum 2 options requirement
  if (req.options.length < 2) {
    return {
      success: false,
      error: {
        code: ErrorCodes.INSUFFICIENT_OPTIONS,
        message: ErrorMessages[ErrorCodes.INSUFFICIENT_OPTIONS],
      },
    };
  }

  // Validate each option
  for (let i = 0; i < req.options.length; i++) {
    const optionErrors = validateOption(req.options[i], i);
    errors.push(...optionErrors);
  }

  // Validate constraints array exists and is an array
  if (!Array.isArray(req.constraints)) {
    return {
      success: false,
      error: {
        code: ErrorCodes.INVALID_CONSTRAINT,
        message: 'Constraints must be an array',
      },
    };
  }

  // Validate each constraint
  for (let i = 0; i < req.constraints.length; i++) {
    const constraintErrors = validateConstraint(req.constraints[i], i);
    errors.push(...constraintErrors);
  }

  // Validate priorities if provided
  if (req.priorities !== undefined) {
    if (!Array.isArray(req.priorities)) {
      errors.push('Priorities must be an array of strings');
    } else {
      for (let i = 0; i < req.priorities.length; i++) {
        if (typeof req.priorities[i] !== 'string') {
          errors.push(`Priority at index ${i}: must be a string`);
        }
      }
    }
  }

  // Return validation result
  if (errors.length > 0) {
    return {
      success: false,
      error: {
        code: ErrorCodes.INVALID_OPTION,
        message: 'Validation failed',
        details: errors,
      },
    };
  }

  return {
    success: true,
    data: req as unknown as ComparisonRequest,
  };
}
