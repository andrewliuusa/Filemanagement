import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { mkdir, unlink } from "fs/promises";
import { createWriteStream } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import Busboy from "busboy";
import { Readable } from "stream";

const UPLOAD_DIR = process.env.UPLOAD_DIR || "./uploads";

// GET /api/files?folderId=xxx
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const folderId = req.nextUrl.searchParams.get("folderId");
  if (!folderId) return NextResponse.json({ error: "folderId required" }, { status: 400 });

  const isAdmin = session.user.role === "ADMIN";

  if (!isAdmin) {
    const perm = await prisma.folderPermission.findUnique({
      where: { userId_folderId: { userId: session.user.id, folderId } },
    });
    if (!perm || !perm.canDownload) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const files = await prisma.file.findMany({
    where: { folderId },
    include: { uploadedBy: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(files);
}

// POST /api/files - streaming upload, supports large files
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const contentType = req.headers.get("content-type") || "";
  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json({ error: "multipart/form-data required" }, { status: 400 });
  }

  const tempDir = path.join(UPLOAD_DIR, "temp");
  await mkdir(tempDir, { recursive: true });

  return new Promise<NextResponse>((resolve) => {
    const busboy = Busboy({ headers: { "content-type": contentType } });

    let folderId = "";
    let filePath = "";
    let originalName = "";
    let mimeType = "application/octet-stream";
    let fileSize = 0;
    let writeError: Error | null = null;

    busboy.on("field", (name, value) => {
      if (name === "folderId") folderId = value;
    });

    busboy.on("file", (_fieldname, fileStream, info) => {
      originalName = Buffer.from(info.filename, "latin1").toString("utf8");
      mimeType = info.mimeType || "application/octet-stream";
      const ext = path.extname(originalName);
      const fileName = `${randomUUID()}${ext}`;

      filePath = path.join(tempDir, fileName);
      const writeStream = createWriteStream(filePath);
      fileStream.on("data", (chunk: Buffer) => { fileSize += chunk.length; });
      fileStream.on("error", (err) => { writeError = err; });
      fileStream.pipe(writeStream);
    });

    busboy.on("finish", async () => {
      if (writeError) {
        if (filePath) unlink(filePath).catch(() => {});
        resolve(NextResponse.json({ error: "File write failed" }, { status: 500 }));
        return;
      }

      if (!filePath || !folderId) {
        if (filePath) unlink(filePath).catch(() => {});
        resolve(NextResponse.json({ error: "Missing file or folderId" }, { status: 400 }));
        return;
      }

      // Permission check
      const isAdmin = session.user.role === "ADMIN";
      if (!isAdmin) {
        const perm = await prisma.folderPermission.findUnique({
          where: { userId_folderId: { userId: session.user.id, folderId } },
        });
        if (!perm || !perm.canUpload) {
          unlink(filePath).catch(() => {});
          resolve(NextResponse.json({ error: "Forbidden" }, { status: 403 }));
          return;
        }
      }

      // Move to final directory
      const { rename } = await import("fs/promises");
      const folderDir = path.join(UPLOAD_DIR, "files", folderId);
      await mkdir(folderDir, { recursive: true });
      const finalName = path.basename(filePath);
      const finalPath = path.join(folderDir, finalName);
      await rename(filePath, finalPath);

      try {
        const savedFile = await prisma.file.create({
          data: {
            name: finalName,
            originalName,
            path: finalPath,
            size: fileSize,
            mimeType,
            folderId,
            uploadedById: session.user.id,
          },
        });
        resolve(NextResponse.json(savedFile, { status: 201 }));
      } catch {
        unlink(finalPath).catch(() => {});
        resolve(NextResponse.json({ error: "Database write failed" }, { status: 500 }));
      }
    });

    busboy.on("error", () => {
      resolve(NextResponse.json({ error: "Parse failed" }, { status: 500 }));
    });

    const nodeStream = Readable.fromWeb(req.body as any);
    nodeStream.pipe(busboy);
  });
}
