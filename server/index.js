import 'dotenv/config';
import { createApi } from './api.js';
import { v2 as cloudinary } from 'cloudinary';
import emailService from './services/emailService.js';
import { startNotificationService } from './services/notificationService.js';

const PORT = process.env.PORT || 5000;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

if (process.env.CLOUDINARY_CLOUD_NAME) {
  console.log(`Cloudinary configured: ${process.env.CLOUDINARY_CLOUD_NAME}`);
} else {
  console.warn('Cloudinary env vars missing — delete endpoint will not work.');
}

import { getFirebaseAdmin } from './admin.js';

const app = createApi({ getAdmin: getFirebaseAdmin, emailService, cloudinary });

let stopNotificationService = null;
const httpServer = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);

  // Notifications are listeners only: they add no HTTP route and do not alter
  // client message/call writes. Start them after Express is accepting traffic.
  getFirebaseAdmin()
    .then((admin) => startNotificationService(admin))
    .then((stop) => { stopNotificationService = stop; })
    .catch((error) => console.error('[Notifications] Startup failed:'));
});

const shutdown = (signal) => {
  console.info(`[Server] ${signal} received; stopping notification listeners.`);
  stopNotificationService?.();
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 10_000).unref();
};

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));
