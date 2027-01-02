import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

function initSeedAdminApp() {
  if (getApps().length > 0) return getApp();

  const isEmulator = Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST
  );
  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (isEmulator && (!clientEmail || !rawPrivateKey)) {
    return initializeApp({ projectId: projectId || "demo-susl-sports" });
  }

  if (!projectId || !clientEmail || !rawPrivateKey) {
    throw new Error(
      "Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or emulator host env vars) before seeding."
    );
  }

  return initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey: rawPrivateKey.replace(/\\n/g, "\n"),
    }),
  });
}

const DEFAULT_SPORTS = [
  {
    slug: "football",
    name: "Football",
    participationType: "Team Sports",
    venueType: "Outdoor",
    description: "Compete, connect, and build teamwork on the university football field.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "basketball",
    name: "Basketball",
    participationType: "Team Sports",
    venueType: "Indoor",
    description: "Fast-paced team competition for every skill level at the indoor court.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "badminton",
    name: "Badminton",
    participationType: "Individual",
    venueType: "Indoor",
    description: "Develop speed, precision, and court awareness in the indoor complex.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80",
  },
  {
    slug: "athletics",
    name: "Athletics",
    participationType: "Individual",
    venueType: "Outdoor",
    description: "Run, jump, and throw toward your personal best on the track and field.",
    coverImageUrl:
      "https://images.unsplash.com/photo-1502904550040-7534597429ae?auto=format&fit=crop&w=1800&q=86",
  },
  {
    slug: "swimming",
    name: "Swimming",
    participationType: "Individual",
    venueType: "Indoor",
    description: "Build endurance and technique in the university swimming pool.",
    coverImageUrl: "",
  },
  {
    slug: "cricket",
    name: "Cricket",
    participationType: "Team Sports",
    venueType: "Outdoor",
    description: "Join a proud university tradition on the Sabaragamuwa cricket grounds.",
    coverImageUrl: "",
  },
  {
    slug: "volleyball",
    name: "Volleyball",
    participationType: "Team Sports",
    venueType: "Indoor",
    description: "Train and compete with an energetic university volleyball squad.",
    coverImageUrl: "",
  },
  {
    slug: "table-tennis",
    name: "Table Tennis",
    participationType: "Individual",
    venueType: "Indoor",
    description: "Sharpen your reactions in social and competitive table tennis play.",
    coverImageUrl: "",
  },
  {
    slug: "rugby",
    name: "Rugby",
    participationType: "Team Sports",
    venueType: "Outdoor",
    description: "Strength, discipline, and team spirit on the university rugby pitch.",
    coverImageUrl: "",
  },
  {
    slug: "tennis",
    name: "Tennis",
    participationType: "Individual",
    venueType: "Outdoor",
    description: "Improve your serve and compete on the outdoor university tennis courts.",
    coverImageUrl: "",
  },
] as const;

/**
 * Idempotently seeds the university sports catalog (`sports/{slug}`).
 * Runs via `scripts/seed/index.ts` (never imports `server-only`).
 */
export async function seed(): Promise<void> {
  const app = initSeedAdminApp();
  const db = getFirestore(app);
  const createdBy = process.env.SEED_CREATED_BY || "seed-script";

  let created = 0;
  let updated = 0;

  for (const sport of DEFAULT_SPORTS) {
    const ref = db.doc(`sports/${sport.slug}`);
    const snap = await ref.get();
    if (snap.exists) {
      await ref.set(
        {
          name: sport.name,
          slug: sport.slug,
          participationType: sport.participationType,
          venueType: sport.venueType,
          description: sport.description,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      updated += 1;
    } else {
      await ref.set({
        name: sport.name,
        slug: sport.slug,
        participationType: sport.participationType,
        venueType: sport.venueType,
        description: sport.description,
        status: "active",
        coverImageUrl: sport.coverImageUrl,
        coverImagePublicId: "",
        logoUrl: "",
        logoPublicId: "",
        coachName: "",
        contactEmail: "",
        contactPhone: "",
        createdBy,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      created += 1;
    }

    // Idempotently ensure default Men's and Women's rosters exist for every seeded sport.
    const defaultRosters = [
      { id: "male", name: "Men's Team", gender: "Male", displayOrder: 1 },
      { id: "female", name: "Women's Team", gender: "Female", displayOrder: 2 },
    ] as const;
    for (const roster of defaultRosters) {
      const rosterRef = db.doc(`sports/${sport.slug}/rosters/${roster.id}`);
      const rosterSnap = await rosterRef.get();
      if (!rosterSnap.exists) {
        await rosterRef.set({
          id: roster.id,
          name: roster.name,
          gender: roster.gender,
          description: null,
          displayOrder: roster.displayOrder,
          status: "active",
          createdBy,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }
  }

  console.log(`[seed:sports] Done: ${created} created, ${updated} updated.`);
}
