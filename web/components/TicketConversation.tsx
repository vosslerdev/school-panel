"use client";

import { Loader2, Send } from "lucide-react";
import { useEffect, useRef } from "react";

import { Message } from "@/components/panelui/message";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Ticket, TicketMessage } from "@/lib/tickets-shared";

function formatTime(value: string): string {
  return new Date(value).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function TicketMessageView({ body, authorName, createdAt, isOwn }: Omit<TicketMessage, "id">) {
  return (
    <Message from={isOwn ? "user" : "assistant"}>
      <Message.Content>
        <Message.Header>
          <strong>{isOwn ? "Вы" : authorName}</strong>
          <time dateTime={createdAt}>{formatTime(createdAt)}</time>
        </Message.Header>
        <Message.Bubble className={isOwn ? undefined : "max-w-[88%] rounded-[1.25rem] rounded-ss-md border bg-background px-4 py-2.5 sm:max-w-[75%]"}>
          <Message.BubbleContent className="text-sm leading-6 whitespace-pre-wrap">
            {body}
          </Message.BubbleContent>
        </Message.Bubble>
      </Message.Content>
    </Message>
  );
}

interface TicketConversationProps {
  ticket: Ticket;
  initialOwn: boolean;
  inputId?: string;
  value?: string;
  sending?: boolean;
  placeholder?: string;
  onValueChange?: (value: string) => void;
  onSend?: () => void;
  fill?: boolean;
}

export function TicketConversation({
  ticket,
  initialOwn,
  inputId,
  value = "",
  sending = false,
  placeholder = "Написать сообщение",
  onValueChange,
  onSend,
  fill = false,
}: TicketConversationProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const messageCount = ticket.messages.length;

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [ticket.id, messageCount]);

  const send = () => {
    if (!sending && value.trim()) onSend?.();
  };

  return (
    <div className={`overflow-hidden ${fill ? "flex min-h-[320px] flex-1 flex-col" : ""}`}>
      <div
        ref={scrollRef}
        role="log"
        aria-label={`Переписка по обращению ${ticket.subject}`}
        className={`grid content-start gap-5 overflow-y-auto ${fill ? "min-h-0 flex-1 py-2" : "max-h-96 min-h-32 p-4"}`}
      >
        <TicketMessageView
          body={ticket.body}
          authorName={ticket.authorName}
          createdAt={ticket.createdAt}
          isOwn={initialOwn}
        />
        {ticket.messages.map((message) => (
          <TicketMessageView key={message.id} {...message} />
        ))}
      </div>

      {onSend && onValueChange && inputId ? (
        <form
          className="bg-background py-2.5"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <Label htmlFor={inputId} className="sr-only">Новое сообщение</Label>
          <div className="flex items-end gap-2 rounded-xl bg-muted/60 p-1.5 focus-within:ring-3 focus-within:ring-ring/50">
            <Textarea
              id={inputId}
              rows={1}
              maxLength={4000}
              value={value}
              disabled={sending}
              placeholder={placeholder}
              title="Enter отправляет сообщение. Shift+Enter добавляет новую строку"
              className="max-h-32 min-h-9 resize-none border-0 px-2.5 py-1.5 shadow-none focus-visible:ring-0"
              onChange={(event) => onValueChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  send();
                }
              }}
            />
            <Button
              type="submit"
              size="icon-sm"
              disabled={sending || !value.trim()}
              aria-label="Отправить сообщение"
              className="mb-0.5 shrink-0"
            >
              {sending ? <Loader2 className="animate-spin" /> : <Send />}
            </Button>
          </div>
        </form>
      ) : ticket.status === "resolved" ? (
        <p className="bg-background py-3 text-sm text-muted-foreground">
          Обращение закрыто. Для нового вопроса создайте тикет.
        </p>
      ) : null}
    </div>
  );
}
