import "@/server-only";
import type { BunRequest } from "bun";
import { z } from "zod/v4";
import { timestampSchema } from "@/util/datetime";
import { uuidSchema } from "@/util/uuid";
import { downloadResponse } from "@/util/download-response";
import {
  archiveEmail,
  bulkArchiveEmails,
  bulkDeleteEmails,
  clearEmails,
  deleteEmail,
  getAllEmails,
  getEmail,
  getEmailRaw,
  unarchiveEmail,
} from "./model";
import { getEmailAttachment, parseEmailContent } from "./parser";
import type { EmailDetail } from "./schema";

const bulkBodySchema = z.object({
  ids: z.array(uuidSchema).optional().default([]),
});

const archiveBodySchema = z.object({
  archived_timestamp: timestampSchema.nullish(),
});

const attachmentIndexSchema = z
  .string()
  .regex(/^\d{1,6}$/)
  .transform(Number);

const notFound = () => new Response(null, { status: 404 });

export const emailController = {
  "/api/emails": {
    GET: (req: Request) => {
      const includeArchived =
        new URL(req.url).searchParams.get("includeArchived") === "true";
      return Response.json(getAllEmails(includeArchived));
    },
    DELETE: () => Response.json({ status: "ok", deleted_count: clearEmails() }),
  },
  "/api/emails/bulk-delete": {
    DELETE: async (req: Request) => {
      const { ids } = bulkBodySchema.parse(await req.json());
      return Response.json({
        status: "ok",
        deleted_count: bulkDeleteEmails(ids),
      });
    },
  },
  "/api/emails/bulk-archive": {
    PATCH: async (req: Request) => {
      const { ids } = bulkBodySchema.parse(await req.json());
      return Response.json({
        status: "ok",
        archived_count: bulkArchiveEmails(ids),
      });
    },
  },
  "/api/emails/:id": {
    GET: async (req: BunRequest<"/api/emails/:id">) => {
      const id = uuidSchema.safeParse(req.params.id);
      if (!id.success) return notFound();
      const email = getEmail(id.data);
      const raw = getEmailRaw(id.data);
      if (!email || !raw) return notFound();

      const detail: EmailDetail = {
        ...email,
        ...(await parseEmailContent(raw, { inlineImages: true })),
      };
      return Response.json(detail);
    },
    PATCH: async (req: BunRequest<"/api/emails/:id">) => {
      const id = uuidSchema.safeParse(req.params.id);
      if (!id.success) return notFound();
      const body = archiveBodySchema.parse(await req.json());
      const email =
        body.archived_timestamp === null
          ? unarchiveEmail(id.data)
          : archiveEmail(id.data);
      return email ? Response.json(email) : notFound();
    },
    DELETE: (req: BunRequest<"/api/emails/:id">) => {
      const id = uuidSchema.safeParse(req.params.id);
      if (!id.success) return notFound();
      deleteEmail(id.data);
      return Response.json({ status: "ok" });
    },
  },
  "/api/emails/:id/raw": {
    GET: (req: BunRequest<"/api/emails/:id/raw">) => {
      const id = uuidSchema.safeParse(req.params.id);
      const raw = id.success ? getEmailRaw(id.data) : null;
      return raw ? downloadResponse(raw, `${req.params.id}.eml`) : notFound();
    },
  },
  "/api/emails/:id/attachments/:index": {
    GET: async (req: BunRequest<"/api/emails/:id/attachments/:index">) => {
      const id = uuidSchema.safeParse(req.params.id);
      const index = attachmentIndexSchema.safeParse(req.params.index);
      const raw = id.success && index.success ? getEmailRaw(id.data) : null;
      if (!raw || !index.success) return notFound();

      const attachment = await getEmailAttachment(raw, index.data);
      if (!attachment) return notFound();
      return downloadResponse(
        Buffer.from(attachment.content),
        attachment.filename ?? `attachment-${index.data}`,
      );
    },
  },
};
