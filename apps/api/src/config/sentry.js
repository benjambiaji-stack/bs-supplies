import * as Sentry from '@sentry/node';

export const initSentry = (app) => {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) {
    console.log('Sentry: SENTRY_DSN not set — error tracking disabled');
    return null;
  }
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || 'development',
    tracesSampleRate: 0.1,
    beforeSend(event) {
      // Strip cookie header from captured requests — refresh tokens must never leave the server
      if (event.request?.cookies) event.request.cookies = '[Filtered]';
      return event;
    },
  });
  if (Sentry.Handlers?.requestHandler) app.use(Sentry.Handlers.requestHandler());
  return Sentry;
};

export const captureException = (err, context) => {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  Sentry.captureException(err, context ? { extra: context } : undefined);
};
