export function errorHandler(err, req, res, _next) {
  if (err.type === 'entity.too.large') {
    return res.status(400).json({ error: 'Payload exceeds maximum size of 100KB.' });
  }

  if (err.message === 'Storage backend unavailable.') {
    return res.status(503).json({ error: 'Storage backend unavailable.' });
  }

  const status = err.status || 500;
  const message =
    status === 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error.'
      : err.message || 'Internal server error.';

  if (status === 500) {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'error',
        message: err.message,
        path: req.path,
        method: req.method,
      })
    );
  }

  res.status(status).json({ error: message });
}

export function requireJsonContentType(req, res, next) {
  if (req.method === 'POST' && req.path.startsWith('/api/drops')) {
    const contentType = req.headers['content-type'];
    if (!contentType || !contentType.includes('application/json')) {
      return res.status(400).json({ error: 'Content-Type must be application/json.' });
    }
  }
  next();
}

export function requireRedis(req, res, next) {
  if (!req.redisAvailable) {
    return res.status(503).json({ error: 'Storage backend unavailable.' });
  }
  next();
}
