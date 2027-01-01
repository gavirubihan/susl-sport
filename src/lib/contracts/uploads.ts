import { z } from "zod";

export const UPLOAD_PURPOSES = [
  "sport-logo",
  "sport-cover",
  "sport-gallery",
  "event-post",
  "profile-photo",
] as const;

export const UPLOAD_OUTPUT_FORMAT = "webp" as const;

export const ALLOWED_UPLOAD_FORMATS = ["webp"] as const;

export const ALLOWED_UPLOAD_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const MAX_RAW_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB pre-conversion limit
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB post-conversion WebP limit

/**
 * Sport slugs use lowercase letters, digits, and hyphens only (no underscores),
 * keeping composite IDs such as `{indexNo}_{sportId}` unambiguous.
 */
export const sportSlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid sportId slug");

export const uploadSignatureRequestSchema = z
  .object({
    purpose: z.enum(UPLOAD_PURPOSES),
    sportId: sportSlugSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.purpose !== "profile-photo" && !data.sportId) {
      ctx.addIssue({
        code: "custom",
        path: ["sportId"],
        message: "sportId is required for sport uploads",
      });
    }
  });

export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];
export type UploadSignatureRequest = z.infer<typeof uploadSignatureRequestSchema>;

export interface UploadSignatureResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  allowedFormats: string[];
  format: string;
  uploadPreset?: string;
}

export interface UploadedImage {
  url: string;
  publicId: string;
}
