/**
 * 404 handler for unmatched API routes.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

/**
 * Centralized Express error-handling middleware.
 */
export function errorHandler(err, req, res, _next) {
  if (
    err instanceof SyntaxError &&
    (err.status === 400 || err.statusCode === 400) &&
    "body" in err
  ) {
    return res.status(400).json({ message: "Invalid JSON body" });
  }

  console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);

  return res.status(500).json({ message: "Server error" });
}
