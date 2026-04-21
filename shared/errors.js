class AppError extends Error {
  constructor(code, message, statusCode = 400, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

function isAppError(error) {
  return error instanceof AppError;
}

function serializeError(error) {
  if (isAppError(error)) {
    return {
      code: error.code,
      message: error.message,
      details: error.details,
    };
  }

  return {
    code: 'INTERNAL_ERROR',
    message: error && error.message ? error.message : 'Unexpected error',
  };
}

module.exports = {
  AppError,
  isAppError,
  serializeError,
};
