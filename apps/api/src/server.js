import 'dotenv/config'; // Loads variables from .env file
import app from './app.js';
import { testConnection } from './config/db.js';

const PORT = process.env.API_PORT || 4000;

// Start the server
app.listen(PORT, async () => {
  console.log(`=========================================`);
  console.log(`🚀 BS Supplies API started`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 URL: http://localhost:${PORT}`);
  console.log(`🩺 Health: http://localhost:${PORT}/api/v1/health`);
  console.log(`=========================================`);

  // Test the database connection
  await testConnection();
});
