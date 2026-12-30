import { auth } from "@/lib/firebase/client";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type UploadedImage,
  type UploadPurpose,
  type UploadSignatureResponse,
} from "@/lib/contracts/uploads";

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Uploads an image directly to Cloudinary using a server-signed payload.
 * The server chooses the target folder; the browser never sees the API secret.
 */
export async function uploadImage(
  file: File,
  purpose: UploadPurpose,
  sportId?: string
): Promise<UploadedImage> {
  if (!(ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type)) {
    throw new Error("Only JPG, PNG, and WebP images are allowed.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Image must be 5 MB or smaller.");
  }

  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in required to upload images.");
  }

  const token = await user.getIdToken();
  const sigRes = await fetch("/api/upload-signature", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      purpose,
      ...(sportId ? { sportId } : {}),
    }),
  });

  const sigBody = (await sigRes.json().catch(() => null)) as
    | ApiEnvelope<UploadSignatureResponse>
    | null;

  if (!sigRes.ok || !sigBody?.ok || !sigBody.data) {
    throw new Error(sigBody?.error?.message ?? "Failed to get upload signature.");
  }

  const sig = sigBody.data;
  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", sig.apiKey);
  formData.append("timestamp", String(sig.timestamp));
  formData.append("signature", sig.signature);
  formData.append("folder", sig.folder);
  formData.append("allowed_formats", sig.allowedFormats.join(","));
  if (sig.uploadPreset) {
    formData.append("upload_preset", sig.uploadPreset);
  }

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(sig.cloudName)}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const uploadPayload = (await uploadRes.json().catch(() => null)) as
    | { secure_url?: string; public_id?: string; error?: { message?: string } }
    | null;

  if (!uploadRes.ok || !uploadPayload?.secure_url || !uploadPayload?.public_id) {
    throw new Error(uploadPayload?.error?.message ?? "Image upload failed.");
  }

  return {
    url: uploadPayload.secure_url,
    publicId: uploadPayload.public_id,
  };
}
