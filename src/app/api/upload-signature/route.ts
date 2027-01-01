import { createHash } from "node:crypto";
import { route, parseBody } from "@/lib/api/handler";
import { Errors } from "@/lib/api/errors";
import { requireActiveStudent, requireAdminOf } from "@/lib/server/auth";
import {
  ALLOWED_UPLOAD_FORMATS,
  UPLOAD_OUTPUT_FORMAT,
  uploadSignatureRequestSchema,
  type UploadPurpose,
} from "@/lib/contracts/uploads";

const SPORT_FOLDER_MAP: Record<Exclude<UploadPurpose, "profile-photo">, string> = {
  "sport-logo": "logo",
  "sport-cover": "cover",
  "sport-gallery": "gallery",
  "event-post": "events",
};

function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  const canonical = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(`${canonical}${apiSecret}`).digest("hex");
}

export const POST = route(async (req) => {
  const body = await parseBody(req, uploadSignatureRequestSchema);

  let folder: string;
  if (body.purpose === "profile-photo") {
    const caller = await requireActiveStudent(req);
    folder = `profiles/${caller.indexNo}`;
  } else {
    const sportId = body.sportId!;
    await requireAdminOf(req, sportId);
    folder = `sports/${sportId}/${SPORT_FOLDER_MAP[body.purpose]}`;
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET?.trim() || undefined;

  if (!cloudName || !apiKey || !apiSecret) {
    throw Errors.internal("Upload signing is not configured");
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const allowedFormatsStr = ALLOWED_UPLOAD_FORMATS.join(",");

  const signedParams: Record<string, string> = {
    allowed_formats: allowedFormatsStr,
    folder,
    format: UPLOAD_OUTPUT_FORMAT,
    timestamp: String(timestamp),
    ...(uploadPreset ? { upload_preset: uploadPreset } : {}),
  };

  const signature = signCloudinaryParams(signedParams, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    allowedFormats: [...ALLOWED_UPLOAD_FORMATS],
    format: UPLOAD_OUTPUT_FORMAT,
    ...(uploadPreset ? { uploadPreset } : {}),
  };
});
