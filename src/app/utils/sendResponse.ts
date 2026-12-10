import { Response } from 'express';

interface TResponse<T> {
  message: string;
  data: T;
  statusCode?: number;
  meta?: unknown;
  success?: boolean;
}

const sendResponse = <T>(res: Response, data: TResponse<T>) => {
  res.status(200).json({
    statusCode: data?.statusCode || 200,
    success: data?.success ?? true,
    message: data.message,
    meta: data.meta,
    data: data.data,
  });
};

export default sendResponse;
