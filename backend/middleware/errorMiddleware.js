/**
 * Global Error Handling Middleware
 * Converts Mongoose validation errors, duplicate key errors (code 11000),
 * and invalid ObjectId cast errors into clear JSON messages for beginners.
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // Mongoose invalid ObjectId (CastError)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    const errors = Object.values(err.errors).map((e) => e.message);
    message = errors.join('; ');
  }

  // MongoDB unique index violation (E11000)
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate value for unique field '${duplicateField}'. Please use a different value.`;
  }

  // MongoDB native $jsonSchema validation failure (code 121)
  if (err.code === 121) {
    statusCode = 400;
    message = `Database schema validation failed: ${err.message}`;
  }

  res.status(statusCode).json({
    success: false,
    message,
    errorCode: err.code || null
  });
};

module.exports = { errorHandler };
