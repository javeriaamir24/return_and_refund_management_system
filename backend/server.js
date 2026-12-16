const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { connectDB, getTopologyStatus } = require('./config/database');
const { errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const orderRoutes = require('./routes/orderRoutes');
const returnRoutes = require('./routes/returnRoutes');
const refundRoutes = require('./routes/refundRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const adbmsRoutes = require('./routes/adbmsRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

const app = express();

// Core middleware
app.use(cors());
app.use(express.json({ limit: '4mb' }));

// Health check endpoint (also reports MongoDB topology)
app.get('/api/health', async (req, res) => {
  const topology = await getTopologyStatus();
  res.json({
    success: true,
    service: 'Return & Refund Management System API',
    topology
  });
});

// Application modules
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/returns', returnRoutes);
app.use('/api/refunds', refundRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/adbms', adbmsRoutes);
app.use('/api/notifications', notificationRoutes);

// Fallback 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// Global error middleware
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
  });
};

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, startServer };
