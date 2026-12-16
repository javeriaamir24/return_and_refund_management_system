/**
 * ADBMS Concept: Schema Validation ($jsonSchema)
 * File: backend/database/validation/schemaValidation.js
 *
 * Enforces BSON types, required fields, enums, and numeric bounds directly
 * inside MongoDB Server (independent of Mongoose application code).
 */
const mongoose = require('mongoose');
const { validators, applyValidators } = require('../../../database/validators/applyValidators');

const getValidationRulesSummary = async (db = mongoose.connection.db) => {
  const collections = await db.listCollections().toArray();
  return collections
    .filter((c) => c.type === 'collection' && c.options?.validator)
    .map((c) => ({
      collection: c.name,
      validationLevel: c.options.validationLevel || 'strict',
      validationAction: c.options.validationAction || 'error',
      requiredFields: c.options.validator?.$jsonSchema?.required || []
    }));
};

/**
 * Tests native MongoDB validation by bypassing Mongoose and attempting an invalid insert.
 * MongoDB rejects it with error code 121 (Document failed validation).
 */
const testNativeValidationRejection = async (db = mongoose.connection.db) => {
  const invalidDoc = {
    sku: 'INVALID-TEST',
    name: 'X',
    category: 'InvalidCategory',
    price: -99.99,
    stockQuantity: -5
  };

  try {
    await db.collection('products').insertOne(invalidDoc);
    return {
      success: false,
      blockedByDatabase: false,
      message: 'Document inserted because $jsonSchema validator is not attached yet.'
    };
  } catch (error) {
    return {
      success: true,
      blockedByDatabase: true,
      attemptedDocument: invalidDoc,
      mongoErrorCode: error.code,
      mongoErrorMessage: error.message
    };
  }
};

module.exports = {
  validators,
  applyValidators,
  getValidationRulesSummary,
  testNativeValidationRejection
};
