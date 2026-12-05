import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import dropsRouter from './routes/drops.js';
import { connectRedis, pingRedis, isRedisConnected } from './redis.js';
import { errorHandler, requireJsonContentType } from './middleware/errorHandler.js';

const app = express();
const PORT = process.env.PORT || 3000;


const isDev = process.env.NODE_ENV !== 'production';
const allowedOrigins = new Set(
  (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST'],
  })
);

app.use(express.json({ limit: '110kb' }));
app.use(requireJsonContentType);

app.use((req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    const dropIdMatch = req.path.match(/\/api\/drops\/([^/]+)/);
    const logEntry = {
      timestamp: new Date().toISOString(),
      method: req.method,
      path: req.path,
      status: res.statusCode,
      latency_ms: Date.now() - start,
    };
    if (dropIdMatch) {
      logEntry.drop_id = dropIdMatch[1];
    }
    console.log(JSON.stringify(logEntry));
  });

  next();
});

app.use(async (req, res, next) => {
  req.redisAvailable = isRedisConnected() || (await pingRedis());
  next();
});

app.get('/health', async (_req, res) => {
  const ok = await pingRedis();
  if (ok) {
    return res.status(200).json({ status: 'ok', redis: 'connected' });
  }
  return res.status(503).json({ status: 'degraded', redis: 'disconnected' });
});

app.use('/api/drops', dropsRouter);

app.use(errorHandler);

async function start() {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'info',
        message: `Server listening on port ${PORT}`,
      })
    );
  });

  try {
    await connectRedis();
  } catch (err) {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'warn',
        message: 'Initial Redis connection failed; continuing in degraded mode',
        error: err.message,
      })
    );
  }
}

start();

export default app;
