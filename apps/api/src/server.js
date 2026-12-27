import http from 'node:http';
import app from './app.js';
import env from './config/env.js';
import { testConnection } from './config/db.js';
import { seedDemoTenant } from './services/seed.service.js';
import { initSocket } from './config/socket.js';

const PORT = env.API_PORT || 4000;
const httpServer = http.createServer(app);
initSocket(httpServer);

httpServer.listen(PORT, '0.0.0.0', async () => {
  console.log(`=========================================`);
  console.log(`BS Supplies API started`);
  console.log(`Environment: ${env.NODE_ENV}`);
  console.log(`URL: http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/v1/health`);
  console.log(`Socket.IO: attached`);
  console.log(`=========================================`);
  await testConnection();
  await seedDemoTenant();
});
