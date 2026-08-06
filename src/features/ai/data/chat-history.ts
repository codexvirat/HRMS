import { prisma } from '@/core/infrastructure/db/prisma';

export interface ChatMessageView {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  createdAt: string;
}

function toView(row: {
  id: string;
  role: string;
  content: string;
  createdAt: Date;
}): ChatMessageView {
  return {
    id: row.id,
    role: row.role as 'USER' | 'ASSISTANT',
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getChatHistory(
  organizationId: string,
  userId: string,
): Promise<ChatMessageView[]> {
  const rows = await prisma.aiChatMessage.findMany({
    where: { organizationId, userId },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map(toView);
}
