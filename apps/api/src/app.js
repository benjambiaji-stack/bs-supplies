import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import tenantRoutes from './routes/tenant.routes.js';
import authRoutes from './routes/auth.routes.js'; // <-- ADDED THIS LINE

// Create the Express application
const app = express();

// Middleware: Security and utility
app.use(helmet()); // Adds secure HTTP headers
app.use(cors());   // Allows web/desktop clients to connect
app.use(express.json()); // Parses incoming JSON requests

// A simple logging middleware to see requests in the terminal
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// --- ROUTES ---

// Health Check Endpoint
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'BS Supplies API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Routes
app.use('/api/v1/tenants', tenantRoutes);
app.use('/api/v1/auth', authRoutes); // <-- ADDED THIS LINE

// 404 Handler (for routes that don't exist)
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Route not found'
  });
});

export default app;
