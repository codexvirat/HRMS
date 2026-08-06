'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';

import { VoiceInputButton } from '@/components/shared/voice-input-button';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

import {
  clearChatHistory,
  sendChatMessage,
  type SendChatMessageResult,
} from '../actions/chat.action';
import type { ChatMessageView } from '../data/chat-history';

const initialState: SendChatMessageResult | null = null;

export function ChatPanel({
  initialMessages,
  aiConfigured,
}: {
  initialMessages: ChatMessageView[];
  aiConfigured: boolean;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState('');
  const [state, formAction, pending] = useActionState(sendChatMessage, initialState);
  const [isClearing, startClearing] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state?.success && state.userMessage && state.assistantMessage) {
      setMessages((prev) => [...prev, state.userMessage!, state.assistantMessage!]);
      setDraft('');
      formRef.current?.reset();
    }
  }, [state]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  function handleClear() {
    startClearing(async () => {
      await clearChatHistory();
      setMessages([]);
    });
  }

  return (
    <div className="grid gap-4">
      {!aiConfigured && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          AI assistant not configured — set <code>ANTHROPIC_API_KEY</code> to enable full AI-powered
          answers. You&apos;ll still get a plain numbers snapshot of your business below.
        </div>
      )}

      <Card>
        <CardContent className="grid gap-4 p-4">
          <div
            ref={listRef}
            className="flex max-h-[28rem] min-h-[16rem] flex-col gap-3 overflow-y-auto"
          >
            {messages.length === 0 && (
              <p className="text-muted-foreground text-sm">
                Ask about revenue, occupancy, low stock, receivables, or anything else about your
                business.
              </p>
            )}
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  'max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-line',
                  message.role === 'USER'
                    ? 'bg-primary text-primary-foreground ml-auto'
                    : 'bg-muted mr-auto',
                )}
              >
                {message.content}
              </div>
            ))}
            {pending && (
              <div className="bg-muted text-muted-foreground mr-auto max-w-[85%] rounded-lg px-3 py-2 text-sm">
                Thinking...
              </div>
            )}
          </div>

          <form ref={formRef} action={formAction} className="flex items-end gap-2">
            <Textarea
              name="message"
              placeholder="Ask a question about your business..."
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              required
              className="flex-1"
            />
            <VoiceInputButton
              label="Voice input"
              onTranscript={(text) => setDraft((prev) => (prev ? `${prev} ${text}` : text))}
            />
            <Button type="submit" disabled={pending}>
              {pending ? 'Sending...' : 'Send'}
            </Button>
          </form>
          {state?.error && <p className="text-destructive text-xs">{state.error}</p>}

          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              disabled={isClearing}
            >
              {isClearing ? 'Clearing...' : 'Clear history'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
