"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireAdmin, assertCanAccessState } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";

// 3MB — armazenamento como data URL (base64 infla ~33% o payload; plataformas serverless
// como a Vercel (plano Hobby) limitam o corpo da requisição a ~4.5MB, então mantemos
// margem de segurança abaixo desse teto).
const MAX_FILE_SIZE = 3 * 1024 * 1024;

export async function listAttachments(dealId: string) {
  const user = await requireUser();
  const deal = await prisma.deal.findUniqueOrThrow({ where: { id: dealId } });
  assertCanAccessState(user, deal.state);

  // Nunca `fileUrl` aqui — é o conteúdo do arquivo em base64, só necessário na hora de
  // baixar (ver getAttachmentFileUrl), não para mostrar a lista. Sem isso, abrir a aba
  // Anexos de um processo transferia o conteúdo de TODOS os anexos de uma vez, mesmo
  // sem ninguém clicar para baixar nenhum.
  return prisma.attachment.findMany({
    where: { dealId },
    orderBy: { uploadedAt: "desc" },
    select: { id: true, dealId: true, fileName: true, fileType: true, uploadedAt: true },
  });
}

/** Busca o conteúdo (data URL) de UM anexo, sob demanda — só quando o usuário clica
 * para baixar (ver AttachmentsTab). listAttachments nunca traz isso. */
export async function getAttachmentFileUrl(id: string) {
  const user = await requireUser();
  const attachment = await prisma.attachment.findUniqueOrThrow({
    where: { id },
    include: { deal: true },
  });
  assertCanAccessState(user, attachment.deal.state);
  return { fileUrl: attachment.fileUrl, fileName: attachment.fileName };
}

/** Upload de anexo via FormData (Server Action) — arquivo é armazenado como data URL. */
export async function uploadAttachment(formData: FormData) {
  const user = await requireUser();
  const dealId = String(formData.get("dealId") ?? "");
  const file = formData.get("file");

  if (!dealId) throw new Error("Processo inválido.");
  if (!(file instanceof File)) throw new Error("Nenhum arquivo enviado.");
  if (file.size > MAX_FILE_SIZE) throw new Error("Arquivo excede o limite de 3MB.");

  const deal = await prisma.deal.findUniqueOrThrow({ where: { id: dealId } });
  assertCanAccessState(user, deal.state);

  const buffer = Buffer.from(await file.arrayBuffer());
  const base64 = buffer.toString("base64");
  const fileType = file.type || "application/octet-stream";
  const fileUrl = `data:${fileType};base64,${base64}`;

  const attachment = await prisma.attachment.create({
    data: { dealId, fileName: file.name, fileUrl, fileType },
  });

  await logAudit({ dealId, userId: user.id, action: `Anexou o arquivo "${file.name}"` });

  revalidatePath("/");
  return { id: attachment.id, fileName: attachment.fileName, fileType: attachment.fileType, uploadedAt: attachment.uploadedAt };
}

/** Restrito a administradores. */
export async function deleteAttachment(id: string) {
  const user = await requireUser();
  requireAdmin(user);
  const existing = await prisma.attachment.findUniqueOrThrow({ where: { id }, include: { deal: true } });
  assertCanAccessState(user, existing.deal.state);

  await prisma.attachment.delete({ where: { id } });
  await logAudit({ dealId: existing.dealId, userId: user.id, action: `Removeu o anexo "${existing.fileName}"` });

  revalidatePath("/");
}
