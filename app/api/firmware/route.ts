import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getFirmwarePermission } from "@/lib/firmware-permission";
import { NextRequest, NextResponse } from "next/server";
import { mkdir, unlink } from "fs/promises";
import { createWriteStream } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import Busboy from "busboy";
import { Readable } from "stream";

const UPLOAD_DIR = process.env.UPLOAD_DIR || "./uploads";

// GET /api/firmware?q=modelName&status=xxx
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hasFirmwareAccess, hasFirmwareManage } = await getFirmwarePermission(session.user.id, session.user.role);
  if (!hasFirmwareAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const q = req.nextUrl.searchParams.get("q") || "";
  const status = req.nextUrl.searchParams.get("status") || "";
  const category = req.nextUrl.searchParams.get("category") || "";
  const canManage = hasFirmwareManage;

  const where: any = {};
  if (q) where.modelName = { contains: q, mode: "insensitive" };
  if (category) where.productCategory = { contains: category, mode: "insensitive" };
  if (status) {
    where.status = status;
  } else if (!canManage) {
    where.status = "RELEASED";
  }

  const firmwares = await prisma.firmware.findMany({
    where,
    include: { uploadedBy: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(firmwares);
}

// POST /api/firmware - streaming upload, supports large files
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hasFirmwareManage } = await getFirmwarePermission(session.user.id, session.user.role);
  if (!hasFirmwareManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") || "";
  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json({ error: "multipart/form-data required" }, { status: 400 });
  }

  const firmwareDir = path.join(UPLOAD_DIR, "firmware");
  await mkdir(firmwareDir, { recursive: true });

  return new Promise<NextResponse>((resolve) => {
    const busboy = Busboy({ headers: { "content-type": contentType } });

    const fields: Record<string, string> = {};
    let filePath = "";
    let originalName = "";
    let fileSize = 0;
    let writeError: Error | null = null;

    busboy.on("field", (name, value) => {
      fields[name] = value;
    });

    busboy.on("file", (_fieldname, fileStream, info) => {
      originalName = Buffer.from(info.filename, "latin1").toString("utf8");
      const ext = path.extname(originalName);
      const fileName = `${randomUUID()}${ext}`;
      filePath = path.join(firmwareDir, fileName);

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

      const { modelName, version, description, productCategory } = fields;
      if (!filePath || !modelName || !version) {
        if (filePath) unlink(filePath).catch(() => {});
        resolve(NextResponse.json({ error: "Missing required fields" }, { status: 400 }));
        return;
      }

      try {
        const firmware = await prisma.firmware.create({
          data: {
            modelName: modelName.trim(),
            version: version.trim(),
            description: description?.trim() || null,
            productCategory: productCategory?.trim() || null,
            originalName,
            path: filePath,
            size: fileSize,
            status: "DRAFT",
            uploadedById: session.user.id,
          },
        });
        resolve(NextResponse.json(firmware, { status: 201 }));
      } catch (err) {
        unlink(filePath).catch(() => {});
        resolve(NextResponse.json({ error: "Database write failed" }, { status: 500 }));
      }
    });

    busboy.on("error", (err) => {
      resolve(NextResponse.json({ error: "Parse failed" }, { status: 500 }));
    });

    // Convert Web ReadableStream to Node.js stream and pipe to busboy
    const nodeStream = Readable.fromWeb(req.body as any);
    nodeStream.pipe(busboy);
  });
}
