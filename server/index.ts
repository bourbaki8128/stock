import express from "express";
import { createServer } from "http";
import { log, setupVite, serveStatic } from "./vite";
import { registerRoutes } from "./routes";
import fs from "fs";
import path from "path";
import { fileURLToPath } from 'url';

const startTime = Date.now();
console.log(`[${new Date().toISOString()}] Starting server...`);

// Read and set Google service account key
try {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const serviceAccountPath = path.join(__dirname, '../attached_assets/Pasted--type-service-account-project-id-micro-reef-447108-d9-private-key-id-ae042-1742798417233.txt');

  console.log('Loading service account from:', serviceAccountPath);
  const serviceAccountKey = fs.readFileSync(serviceAccountPath, 'utf8');

  // Validate JSON format and log important fields
  const credentials = JSON.parse(serviceAccountKey);
  console.log('Service account loaded:', {
    project_id: credentials.project_id,
    client_email: credentials.client_email
  });

  process.env.***REMOVED***
  console.log('Service account key set successfully');
} catch (error) {
  console.error('Failed to load service account key:', error);
  process.exit(1);
}

const app = express();

// Basic middleware
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Set APP_URL from request
app.use((req, res, next) => {
  if (!process.env.APP_URL) {
    process.env.APP_URL = `${req.protocol}://${req.get('host')}`;
  }
  next();
});

// Register routes
const port = process.env.PORT || 5000;
let server = createServer(app);

(async () => {
  try {
    // Register routes before starting the server
    console.log(`[${new Date().toISOString()}] Setting up routes...`);
    await registerRoutes(app);
    console.log(`[${new Date().toISOString()}] Routes setup complete`);

    if (process.env.NODE_ENV === 'production') {
      // In production, serve built files
      serveStatic(app);
    } else {
      // In development, use Vite dev server
      console.log(`[${new Date().toISOString()}] Setting up Vite...`);
      await setupVite(app, server);
      console.log(`[${new Date().toISOString()}] Vite setup complete`);
    }

    server.listen({
      port,
      host: "0.0.0.0",
    }, () => {
      const duration = Date.now() - startTime;
      console.log(`[${new Date().toISOString()}] Server started in ${process.env.NODE_ENV || 'development'} mode`);
      console.log(`[${new Date().toISOString()}] Startup took ${duration}ms`);
      console.log(`[${new Date().toISOString()}] Listening on port ${port}`);
    });
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Failed to setup server:`, error);
    process.exit(1);
  }
})();