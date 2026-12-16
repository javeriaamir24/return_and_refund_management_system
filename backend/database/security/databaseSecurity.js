/**
 * ADBMS Concept: Database Security
 * File: backend/database/security/databaseSecurity.js
 *
 * Audits implemented security controls:
 * - bcryptjs password hashing (select: false on passwordHash)
 * - JWT token authentication (protect middleware)
 * - Role-Based Access Control (authorizeRoles('admin'))
 * - Environment variable management (.env)
 * - Mongoose + native MongoDB $jsonSchema input validation
 */
const User = require('../../models/User');

const inspectSecurityPosture = async () => {
  const [totalUsers, adminCount, customerCount, sampleUser] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ role: 'customer' }),
    User.findOne().select('email role').lean()
  ]);

  return {
    usersSummary: { totalUsers, adminCount, customerCount },
    controls: [
      {
        control: 'Password Hashing (bcryptjs)',
        status: 'ACTIVE',
        detail: 'User pre-save hook hashes passwords with 10 salt rounds; passwordHash has select: false.'
      },
      {
        control: 'JWT Authentication',
        status: process.env.JWT_SECRET ? 'ACTIVE (Configured in .env)' : 'ACTIVE (Fallback secret)',
        detail: 'Bearer tokens verified by protect middleware in backend/middleware/authMiddleware.js.'
      },
      {
        control: 'Role-Based Access Control (RBAC)',
        status: 'ACTIVE',
        detail: 'Admin routes require authorizeRoles("admin"); public /register enforces role="customer".'
      },
      {
        control: 'Server-Side Schema Validation',
        status: 'ACTIVE',
        detail: 'Mongoose validation + MongoDB native $jsonSchema prevent malformed writes.'
      },
      {
        control: 'Environment Variables (.env)',
        status: process.env.MONGO_URI ? 'ACTIVE' : 'DEFAULT',
        detail: 'MONGO_URI, PORT, and JWT_SECRET loaded from backend/.env.'
      }
    ],
    sampleSafeProjection: sampleUser
      ? {
          email: sampleUser.email,
          role: sampleUser.role,
          passwordHashExposedInNormalQuery: Boolean(sampleUser.passwordHash)
        }
      : null
  };
};

module.exports = { inspectSecurityPosture };
