export function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(JSON.stringify({ level: 'info', service: 'community', event: 'http_request', method: req.method, path: req.path, status: res.statusCode, durationMs: Number(durationMs.toFixed(2)) }));
  });
  next();
}
