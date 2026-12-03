const mongoose = require('mongoose');
const config = require('./env');

let connectionPromise = null;

async function connectDB(uri = config.mongoUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // On Vercel or serverless production, localhost MongoDB is unavailable
  if (process.env.VERCEL && (!process.env.MONGODB_URI || uri.includes('127.0.0.1') || uri.includes('localhost'))) {
    throw new Error(
      'MONGODB_URI is not configured in Vercel Environment Variables. Add your MongoDB Atlas connection string to MONGODB_URI.'
    );
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 5000,
        bufferCommands: false,
      })
      .then((conn) => conn)
      .catch((err) => {
        connectionPromise = null;
        throw err;
      });
  }

  return connectionPromise;
}

module.exports = { connectDB };
