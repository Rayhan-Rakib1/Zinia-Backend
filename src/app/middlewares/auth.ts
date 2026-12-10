import { NextFunction, Request, Response } from 'express';
import catchAsync from '../utils/catchAsync';
import AppError from '../errors/AppError';
import jwt, { JwtPayload } from 'jsonwebtoken';
import config from '../config';
import {
  ADMIN_AUTH_COOKIE_NAME,
  CUSTOMER_AUTH_COOKIE_NAME,
} from '../constants/auth';
import { CustomerModel } from '../modules/customer/customer.model';
import { USERROLE } from '../modules/user/user.const';

/**
 * Middleware to authorize requests.
 * Checks if the request has a valid authorization token.
 * If not, it throws an unauthorized error.
 */

const AuthorizeRequest = (...roles: string[]) => {
  return catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const token =
      roles.includes(USERROLE.ADMIN)
        ? req.cookies[ADMIN_AUTH_COOKIE_NAME] || req.cookies[CUSTOMER_AUTH_COOKIE_NAME]
        : req.cookies[CUSTOMER_AUTH_COOKIE_NAME] || req.cookies[ADMIN_AUTH_COOKIE_NAME];

    // If no token is provided, throw an unauthorized error
    if (!token) {
      throw new AppError(401, 'Unauthorized Access');
    }
    try {
      const decoded = jwt.verify(token, config.jwt_access_secret as string) as JwtPayload;
      req.user = decoded;
      if (roles.length > 0 && !roles.includes(decoded?.role)) {
        throw new AppError(401, 'Unauthorized Access');
      }

      if (decoded?.role === USERROLE.CUSTOMER) {
        const customer = await CustomerModel.findById(decoded.id).select('status');
        if (!customer) {
          throw new AppError(401, 'Unauthorized Access');
        }

        if (customer.status === 'BLOCKED') {
          throw new AppError(403, 'Your account has been blocked. Please contact support.');
        }
      }
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(401, 'Unauthorized Access');
    }
    next();
  });
};

export const RejectBlockedCustomerToken = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const token = req.cookies[CUSTOMER_AUTH_COOKIE_NAME];
  if (!token) {
    next();
    return;
  }

  try {
    const decoded = jwt.verify(token, config.jwt_access_secret as string) as JwtPayload;
    if (decoded?.role !== USERROLE.CUSTOMER) {
      next();
      return;
    }

    const customer = await CustomerModel.findById(decoded.id).select('status');
    if (customer?.status === 'BLOCKED') {
      throw new AppError(403, 'Your account has been blocked. Please contact support.');
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
  }

  next();
});

export default AuthorizeRequest;
