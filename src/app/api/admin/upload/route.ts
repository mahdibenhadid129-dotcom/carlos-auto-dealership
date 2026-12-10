import crypto from "crypto";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { detectImageMimeFromBytes } from "@/lib/validation";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_FOLDERS = new Set(["vehicles", "hero", "branding"]);

const MIME_TO_EXT: Record<"image/jpeg" | "image/png" | "image/webp", string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data upload." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const folderRaw = String(formData.get("folder") || "vehicles").trim();
  const folder = ALLOWED_FOLDERS.has(folderRaw) ? folderRaw : "vehicles";

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please choose an image file to upload." },
      { status: 400 }
    );
  }

  if (file.size === 0) {
    return NextResponse.json(
      { error: "Uploaded file is empty." },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 5 MB maximum upload limit." },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  // Verify real file signature (magic bytes), not just client-supplied Content-Type
  const detectedMime = detectImageMimeFromBytes(bytes);
  if (!detectedMime) {
    return NextResponse.json(
      { error: "Only valid JPG, PNG, or WebP images are permitted." },
      { status: 400 }
    );
  }

  const ext = MIME_TO_EXT[detectedMime];
  const objectPath = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await owner.supabase.storage
    .from("dealership-media")
    .upload(objectPath, bytes, {
      contentType: detectedMime,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      {
        error:
          uploadError.message ||
          "Upload failed. Ensure the dealership-media bucket and owner storage RLS policy exist.",
      },
      { status: 500 }
    );
  }

  const {
    data: { publicUrl },
  } = owner.supabase.storage.from("dealership-media").getPublicUrl(objectPath);

  return NextResponse.json(
    { url: publicUrl, path: objectPath },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}
