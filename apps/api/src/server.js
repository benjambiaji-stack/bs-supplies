import app from './app.js';
import env from './config/env.js';
import { testConnection } from './config/db.js';
import { seedDemoTenant } from './services/seed.service.js';

const PORT = env.API_PORT || 4000;

app.listen(PORT, '0.0.0.0', async () => {
  console.log(`=========================================`);
  console.log(`BS Supplies API started`);
  console.log(`Environment: ${env.NODE_ENV}`);
  console.log(`URL: http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/v1/health`);
  console.log(`=========================================`);
  
  // Run test connection
  await testConnection();
  
  // Seed admin user if it doesn't exist (idempotent)
  await seedDemoTenant();
});
