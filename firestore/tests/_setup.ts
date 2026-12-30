import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";

export const PROJECT_ID = "demo-susl-sports";

const RULES_PATH = resolve(process.cwd(), "firestore.rules");

function parseHostPort(envVar: string | undefined, defaultHost: string, defaultPort: number) {
  if (!envVar) return { host: defaultHost, port: defaultPort };
  const [host, portStr] = envVar.split(":");
  const port = Number(portStr);
  return {
    host: host || defaultHost,
    port: Number.isFinite(port) && port > 0 ? port : defaultPort,
  };
}

let testEnv: RulesTestEnvironment | null = null;

export async function initTestEnv(): Promise<RulesTestEnvironment> {
  if (!existsSync(RULES_PATH)) {
    throw new Error("firestore.rules not found. Run `pnpm rules:build` before running rules tests.");
  }

  const { host, port } = parseHostPort(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1", 8080);
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host,
      port,
      rules: readFileSync(RULES_PATH, "utf8"),
    },
  });
  return testEnv;
}

export async function cleanupTestEnv(): Promise<void> {
  if (testEnv) {
    await testEnv.cleanup();
    testEnv = null;
  }
}

export async function clearFirestore(env: RulesTestEnvironment): Promise<void> {
  await env.clearFirestore();
}

export function unauthedDb(env: RulesTestEnvironment) {
  return env.unauthenticatedContext().firestore();
}

export function studentDb(
  env: RulesTestEnvironment,
  uid: string,
  indexNo: string,
  sportIds: string[] = []
) {
  return env
    .authenticatedContext(uid, {
      role: "student",
      indexNo,
      sportIds,
    })
    .firestore();
}

export function superAdminDb(env: RulesTestEnvironment, uid: string) {
  return env
    .authenticatedContext(uid, {
      role: "superAdmin",
    })
    .firestore();
}
