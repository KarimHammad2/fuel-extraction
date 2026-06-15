import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const UploadSchema = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.string().min(1).max(100),
  data_base64: z.string().min(20),
});

const SignSchema = z.object({ path: z.string().min(1) });

// Upload a receipt image (from base64) to the receipts bucket.
export const uploadReceiptImage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => UploadSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const bytes = Uint8Array.from(atob(data.data_base64), (c) => c.charCodeAt(0));
    const path = `scans/${data.filename}`;
    const { error } = await supabaseAdmin.storage
      .from("receipts")
      .upload(path, bytes, { contentType: data.contentType, upsert: true });
    if (error) throw new Error(error.message);
    return { path };
  });

// Generate a signed URL for displaying a private receipt image.
export const signReceiptImage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => SignSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from("receipts")
      .createSignedUrl(data.path, 60 * 60); // 1h
    if (error) throw new Error(error.message);
    return { url: signed.signedUrl };
  });
