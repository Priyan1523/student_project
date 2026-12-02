const express = require('express');
const cors = require('cors');
const config = require('./config/env');
const { connectDB } = require('./config/db');
const apiV1 = require('./routes');

function createApp() {
  const app = express();

  app.use(
    cors({
      origin: config.corsOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api/v1', apiV1);

  // JSON 404 handler matching Flask backend behavior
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
  await connectDB();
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
