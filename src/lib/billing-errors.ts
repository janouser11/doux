export class BillingError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public userMessage?: string
  ) {
    super(message);
    this.name = 'BillingError';
  }
}

export const BillingErrorCodes = {
  // Authentication errors
  UNAUTHORIZED: 'UNAUTHORIZED',
  NO_TENANT: 'NO_TENANT',
  
  // Subscription errors
  ALREADY_SUBSCRIBED: 'ALREADY_SUBSCRIBED',
  NO_SUBSCRIPTION: 'NO_SUBSCRIPTION',
  SUBSCRIPTION_NOT_ACTIVE: 'SUBSCRIPTION_NOT_ACTIVE',
  
  // Webhook errors
  MISSING_SIGNATURE: 'MISSING_SIGNATURE',
  INVALID_SIGNATURE: 'INVALID_SIGNATURE',
  MISSING_USER_ID: 'MISSING_USER_ID',
  
  // Configuration errors
  MISSING_CONFIG: 'MISSING_CONFIG',
  INVALID_VARIANT: 'INVALID_VARIANT',
  
  // External service errors
  LEMON_SQUEEZY_ERROR: 'LEMON_SQUEEZY_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',
  
  // Rate limiting
  RATE_LIMITED: 'RATE_LIMITED',
} as const;

export const ErrorMessages = {
  [BillingErrorCodes.UNAUTHORIZED]: {
    log: 'Unauthorized access attempt',
    user: 'Please sign in to continue'
  },
  [BillingErrorCodes.NO_TENANT]: {
    log: 'No tenant ID found in session',
    user: 'Session error. Please sign in again'
  },
  [BillingErrorCodes.ALREADY_SUBSCRIBED]: {
    log: 'User already has an active subscription',
    user: 'You already have an active subscription'
  },
  [BillingErrorCodes.NO_SUBSCRIPTION]: {
    log: 'No subscription found for user',
    user: 'No subscription found'
  },
  [BillingErrorCodes.SUBSCRIPTION_NOT_ACTIVE]: {
    log: 'Attempted to cancel non-active subscription',
    user: 'No active subscription to cancel'
  },
  [BillingErrorCodes.MISSING_SIGNATURE]: {
    log: 'Webhook missing signature header',
    user: 'Invalid webhook request'
  },
  [BillingErrorCodes.INVALID_SIGNATURE]: {
    log: 'Webhook signature verification failed',
    user: 'Invalid webhook signature'
  },
  [BillingErrorCodes.MISSING_USER_ID]: {
    log: 'Webhook missing user_id in custom data',
    user: 'Invalid webhook data'
  },
  [BillingErrorCodes.MISSING_CONFIG]: {
    log: 'Missing required configuration',
    user: 'Service configuration error'
  },
  [BillingErrorCodes.INVALID_VARIANT]: {
    log: 'Invalid or missing product variant',
    user: 'Product configuration error'
  },
  [BillingErrorCodes.LEMON_SQUEEZY_ERROR]: {
    log: 'Lemon Squeezy API error',
    user: 'Payment service temporarily unavailable. Please try again later'
  },
  [BillingErrorCodes.DATABASE_ERROR]: {
    log: 'Database operation failed',
    user: 'Unable to process request. Please try again'
  },
  [BillingErrorCodes.RATE_LIMITED]: {
    log: 'Rate limit exceeded',
    user: 'Too many requests. Please try again later'
  },
} as const;

export function createBillingError(
  code: keyof typeof BillingErrorCodes,
  details?: string
): BillingError {
  const errorInfo = ErrorMessages[code];
  const logMessage = details ? `${errorInfo.log}: ${details}` : errorInfo.log;
  
  const statusCodeMap = {
    [BillingErrorCodes.UNAUTHORIZED]: 401,
    [BillingErrorCodes.NO_TENANT]: 401,
    [BillingErrorCodes.ALREADY_SUBSCRIBED]: 400,
    [BillingErrorCodes.NO_SUBSCRIPTION]: 404,
    [BillingErrorCodes.SUBSCRIPTION_NOT_ACTIVE]: 400,
    [BillingErrorCodes.MISSING_SIGNATURE]: 401,
    [BillingErrorCodes.INVALID_SIGNATURE]: 401,
    [BillingErrorCodes.MISSING_USER_ID]: 400,
    [BillingErrorCodes.MISSING_CONFIG]: 500,
    [BillingErrorCodes.INVALID_VARIANT]: 500,
    [BillingErrorCodes.LEMON_SQUEEZY_ERROR]: 503,
    [BillingErrorCodes.DATABASE_ERROR]: 500,
    [BillingErrorCodes.RATE_LIMITED]: 429,
  };
  
  return new BillingError(
    logMessage,
    code,
    statusCodeMap[code] || 500,
    errorInfo.user
  );
}

export function handleBillingError(error: unknown): {
  status: number;
  message: string;
  code?: string;
} {
  console.error('Billing error:', error);
  
  if (error instanceof BillingError) {
    return {
      status: error.statusCode,
      message: error.userMessage || error.message,
      code: error.code
    };
  }
  
  if (error instanceof Error) {
    // Check for specific error patterns
    if (error.message.includes('rate limit')) {
      return {
        status: 429,
        message: ErrorMessages[BillingErrorCodes.RATE_LIMITED].user,
        code: BillingErrorCodes.RATE_LIMITED
      };
    }
    
    if (error.message.includes('PGRST')) {
      return {
        status: 500,
        message: ErrorMessages[BillingErrorCodes.DATABASE_ERROR].user,
        code: BillingErrorCodes.DATABASE_ERROR
      };
    }
  }
  
  // Generic error
  return {
    status: 500,
    message: 'An unexpected error occurred. Please try again later.',
    code: 'UNKNOWN_ERROR'
  };
}