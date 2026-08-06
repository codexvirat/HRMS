import { requireActiveOrganizationId, requireSession } from '@/core/infrastructure/auth/session';
import { ChatPanel } from '@/features/ai/components/chat-panel';
import { getChatHistory } from '@/features/ai/data/chat-history';
import { isAiConfigured } from '@/features/ai/infrastructure/ai-provider';

export default async function AiOverviewPage() {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();

  const history = await getChatHistory(organizationId, session.user.id);

  return <ChatPanel initialMessages={history} aiConfigured={isAiConfigured()} />;
}
