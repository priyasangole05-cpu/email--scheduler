const { Queue } = require('bullmq');
const IORedis = require('ioredis');
require('dotenv').config();

// This connects to Redis. Redis is the thing that actually stores scheduled jobs
// on disk, which is WHY jobs survive a server restart (see README "Persistence").
const connection = new IORedis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
  maxRetriesPerRequest: null
});

// A "Queue" is where we ADD jobs (from server.js).
// A separate "Worker" (see worker.js) is what actually PROCESSES them.
const emailQueue = new Queue('emailQueue', { connection });

module.exports = { emailQueue, connection };
