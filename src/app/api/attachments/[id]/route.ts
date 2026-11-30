import { getAttachmentData } from "@/lib/server/repo";
import { errorResponse } from "@/lib/server/errors";
import { sanitizeMimeType } from "@/lib/server/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const attachment = await getAttachmentData(id);
    const body = Buffer.from(attachment.data);
    const mimeType = sanitizeMimeType(attachment.mimeType);
    const filename = attachment.name.replace(/["\r\n]/g, "_");
    const inline =
      /^image\/(png|jpe?g|gif|webp|avif)$/i.test(mimeType) ||
      mimeType === "application/pdf";

    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(body.byteLength),
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(
          attachment.name,
        )}`,
        "Cache-Control": "private, max-age=60",
        "X-Content-Type-Options": "nosniff",
        // Neutralises any active content that could be embedded in a file.
        "Content-Security-Policy": "sandbox; default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Frame-Options": "SAMEORIGIN",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
