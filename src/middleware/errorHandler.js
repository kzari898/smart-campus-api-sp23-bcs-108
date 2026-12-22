// Central error handler. Express recognises it by its four parameters.
function errorHandler(err, req, res, _next) {
  let status = err.status || err.statusCode || 500;
  let message = err.message;

  // Bad ids (CastError) and schema validation failures are invalid input, not server errors.
  if (err.name === 'CastError') {
    status = 400;
    message = `Invalid ${err.path}`;
  } else if (err.name === 'ValidationError') {
    status = 400;
  }

  if (status >= 500) {
    console.error(err);
    message = 'Internal server error';
  }

  // Never send the stack trace to the client.
  res.status(status).json({ message });
}

module.exports = errorHandler;
