const express = require('express');
const cors = require('cors');
const config = require('./config/env');
const { connectDB } = require('./config/db');
const { seedDatabase } = require('./seed/seedDb');
const apiV1 = require('./routes');

let seedPromise = null;

async function ensureDbReady() {
  await connectDB();
  if (!config.isTesting && !seedPromise) {
    seedPromise = seedDatabase({ skipIfPopulated: true }).catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  if (seedPromise) {
    await seedPromise;
  }
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)) {
    return true;
  }
  // Allow Vercel deployment and preview URLs for the same project
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
    return true;
  }
  return false;
}

function createApp() {
  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        if (isOriginAllowed(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Ensure MongoDB connection and initial catalog seed on serverless / API requests
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureDbReady();
      return next();
    } catch (err) {
      console.error('[NearU DB Connection Error]', err);
      return res.status(503).json({
        success: false,
        error: 'Service Unavailable',
        message: err.message || 'Database connection failed',
      });
    }
  });

  app.use('/api/v1', apiV1);

  // JSON 404 handler matching API contract
  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: 'Not Found',
      message: 'The requested resource was not found',
    });
  });

  // Global error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error('[NearU Backend Error]', err);
    res.status(err.status || 500).json({
      success: false,
      error: err.status === 400 ? 'Bad Request' : 'Internal Server Error',
      message: err.message || 'An unexpected error occurred',
    });
  });

  return app;
}

async function startServer() {
  await ensureDbReady();
  console.log(`Connected to MongoDB: ${config.mongoUri}`);

  const app = createApp();
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`NearU Express MERN Backend running on http://127.0.0.1:${config.port}/api/v1`);
  });

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start NearU backend:', err);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
