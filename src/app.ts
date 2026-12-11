/* eslint-disable no-console */
import express, { Application, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import allRoutes from './app/routes';
import globalErrorHandler from './app/middlewares/globalErrorHandler';
import cookieParser from 'cookie-parser';
import passport from 'passport';
import './app/modules/auth/auth.passport';
import config from './app/config';

const app: Application = express();
const REQUEST_BODY_LIMIT = '5mb';

// Middleware setup

const formatDate = (date: Date) => {
  const options: Intl.DateTimeFormatOptions = {
    month: 'numeric',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric', // Include seconds
    hour12: true,
  };
  return new Intl.DateTimeFormat('en-US', options).format(date);
};

// Middleware to log requests and responses
const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  if (req.url.startsWith('/uploads')) {
    return next();
  }

  const method = req.method;
  const url = req.url;
  const query = JSON.stringify(req.query, null, 2); // Log query
  const params = JSON.stringify(req.params, null, 2); // Log params
  const formattedDate = formatDate(new Date());

  console.log('------------------------');
  console.log(
    `Api :- \x1b[0m\x1b[34m${method}\x1b[0m \x1b[32m${url}\x1b[0m \x1b[36m[${formattedDate}]\x1b[0m`
  );
  console.log('Query:', query); // Log the query
  console.log('Params:', params); // Log the params
  console.log('------------------------');

  next();
};

// Middleware setup
const allowedOrigins = new Set(config.cors_origins);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: REQUEST_BODY_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: REQUEST_BODY_LIMIT }));
app.use(cookieParser());
app.use(passport.initialize());
app.use(requestLogger);

// Use routes
app.use('/api/v1', allRoutes);

// Test route
const test = (req: Request, res: Response) => {
  res.send('Hello From Ecommerce Server!');
};
app.get('/', test);

// Global error handler
app.use(globalErrorHandler);

// Handle 404 - Not Found
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.url}`,
  });
});

export default app;
