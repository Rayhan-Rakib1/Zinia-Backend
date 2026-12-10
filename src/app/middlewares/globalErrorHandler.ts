/* eslint-disable @typescript-eslint/no-explicit-any */
import { ErrorRequestHandler, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { TErrorSources, TGenericErrorResponse } from '../interface/error';
import config from '../config';
import handleValidationError from '../errors/HandleValidationError';
import handleZodError from '../errors/HandleZodError';
import handleCastError from '../errors/HandleCastError';
import handleDuplicateError from '../errors/HandleDuplicateError';
import AppError from '../errors/AppError';

const REQUEST_BODY_LIMIT_LABEL = '5 MB';

/**
 * Global error handler for Express.js applications.
 * Handles errors that occur during the request-response cycle.
 */
const globalErrorHandler: ErrorRequestHandler = (
  error,
  req,
  res: Response<TGenericErrorResponse>,
  _next
) => {
  void _next;

  let statusCode = 500;
  let message = 'Something Went Wrong';
  let errorSources: TErrorSources = [{ path: ' ', message: 'Something Went Wrong' }];
  let stack: string | undefined;
  console.log(error)
  // Handle different error types
  if (error instanceof ZodError) {
    const simplifiedError = handleZodError(error);
    statusCode = simplifiedError.statusCode;
    message = simplifiedError.message;
    errorSources = simplifiedError.errorSources ?? errorSources;
  } else if (error.name === 'ValidationError') {
    const simplifiedError = handleValidationError(error);
    statusCode = simplifiedError.statusCode;
    message = simplifiedError.message;
    errorSources = simplifiedError.errorSources ?? errorSources;
  } else if (error.name === 'CastError') {
    const simplifiedError = handleCastError(error);
    statusCode = simplifiedError.statusCode;
    message = simplifiedError.message;
    errorSources = simplifiedError.errorSources ?? errorSources;
  } else if ((error as any).code === 11000) {
    const simplifiedError = handleDuplicateError(error);
    statusCode = simplifiedError.statusCode;
    message = simplifiedError.message;
    errorSources = simplifiedError.errorSources ?? errorSources;
  } else if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    errorSources = [{ path: ' ', message: error.message }];
  } else if (error instanceof multer.MulterError) {
    statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message =
      error.code === 'LIMIT_FILE_SIZE'
        ? `Image must be ${REQUEST_BODY_LIMIT_LABEL} or smaller`
        : error.message;
    errorSources = [{ path: 'file', message }];
  } else if ((error as any).type === 'entity.too.large') {
    statusCode = 413;
    message = `Request body must be ${REQUEST_BODY_LIMIT_LABEL} or smaller`;
    errorSources = [{ path: 'body', message }];
  } else if (typeof (error as any).statusCode === 'number' || typeof (error as any).status === 'number') {
    statusCode = (error as any).statusCode || (error as any).status;
    message = error.message || message;
    errorSources = [{ path: ' ', message }];
  } else if (error instanceof Error) {
    message = error.message;
    errorSources = [{ path: ' ', message: error.message }];
  }

  // Only attach stack in development
  if (config.node_env === 'development' && error instanceof Error) {
    stack = error.stack;
  }

  // Base response (always safe for prod)
  const response: TGenericErrorResponse = {
    statusCode,
    success: false,
    message,
  };

  // Add debug info only in development
  if (config.node_env === 'development') {
    response.errorSources = errorSources;
    if (stack) response.stack = stack;
  }

  res.status(statusCode).json(response);
};

export default globalErrorHandler;
