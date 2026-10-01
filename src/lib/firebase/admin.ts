/**
 * Firebase Admin SDK placeholder / preparation
 * Currently using client SDK; this will be connected when service account credentials are configured.
 */

export type FirebaseAdminConfig = {
  projectId?: string;
  clientEmail?: string;
  privateKey?: string;
};

export const adminConfig: FirebaseAdminConfig = {
  projectId: process.env.FIREBASE_PROJECT_ID,
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
};

export const isAdminConfigured = Boolean(
  adminConfig.projectId && adminConfig.clientEmail && adminConfig.privateKey
);

export const adminAuth = null;
export const adminDb = null;
