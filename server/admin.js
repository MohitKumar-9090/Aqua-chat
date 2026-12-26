import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getDatabase } from 'firebase-admin/database';
import { getMessaging } from 'firebase-admin/messaging';

function init() {
  const env = process.env;
  const json = env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim().replace(/^'|'$/g, '');
  const account = json ? JSON.parse(json) : {
    projectId: env.FIREBASE_PROJECT_ID,
    clientEmail: env.FIREBASE_CLIENT_EMAIL,
    privateKey: env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
  };
  const project = account.project_id || account.projectId;
  const databaseURL = env.FIREBASE_DATABASE_URL || (project && 'https://' + project + '-default-rtdb.firebaseio.com');
  return initializeApp({
    ...(json || account.privateKey ? { credential: cert(account) } : {}),
    ...(databaseURL ? { databaseURL } : {})
  });
}

export async function getFirebaseAdmin() {
  const app = getApps()[0] || init();
  return {
    auth: () => getAuth(app),
    database: () => getDatabase(app),
    messaging: () => getMessaging(app),
    firestore: Object.assign(() => getFirestore(app), { FieldValue, Timestamp })
  };
}
