import { createReadStream, statSync } from "fs";
import { Readable } from "stream";
import { NextRequest, NextResponse } from "next/server";

/**
 * Streaming file download with resume support
 * - Supports HTTP Range requests (206 Partial Content)
 * - Allows browsers/downloaders to resume from where they left off
 * - Fully streamed, no server memory overhead
 */
export function streamDownload(
  req: NextRequest,
  filePath: string,
  fileName: string,
  mimeType = "application/octet-stream"
): NextResponse {
  let stat: ReturnType<typeof statSync>;
  try {
    stat = statSync(filePath);
  } catch {
    return NextResponse.json({ error: "File not found on disk" }, { status: 404 });
  }

  const fileSize = stat.size;
  const rangeHeader = req.headers.get("range");

  const disposition = `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`;

  if (rangeHeader) {
    // Resume download: return 206 Partial Content
    const [startStr, endStr] = rangeHeader.replace(/bytes=/, "").split("-");
    const start = parseInt(startStr, 10);
    const end = endStr ? parseInt(endStr, 10) : fileSize - 1;

    if (start >= fileSize || end >= fileSize || start > end) {
      return new NextResponse(null, {
        status: 416, // Range Not Satisfiable
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }

    const chunkSize = end - start + 1;
    const nodeStream = createReadStream(filePath, { start, end });
    const webStream = Readable.toWeb(nodeStream) as ReadableStream;

    return new NextResponse(webStream, {
      status: 206,
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": disposition,
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Content-Length": chunkSize.toString(),
        "Accept-Ranges": "bytes",
      },
    });
  }

  // Full download
  const nodeStream = createReadStream(filePath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Disposition": disposition,
      "Content-Length": fileSize.toString(),
      "Accept-Ranges": "bytes",
    },
  });
}
