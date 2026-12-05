import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Eraser, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AXIOM_SUGGESTIONS, answerAxiom, type AxiomAnswer } from '../lib/axiomChat';
import { uid } from '../lib/utils';
import { useAppState } from '../store/AppStore';
import { Avatar, Badge, Button, Card, Input, PageHeader } from '../components/ui';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  answer?: AxiomAnswer;
}

function assistantMessage(answer: AxiomAnswer): Message {
  return { id: uid('msg'), role: 'assistant', content: answer.text, answer };
}

const GREETING: AxiomAnswer = {
  text: 'Welcome to AXIOM. I run entirely on this workspace — ask a question and I will answer from your projects, ledger, decisions, deadlines and datasets.',
  bullets: [
    'I never call a server, so answers are deterministic and available offline.',
    'Start with one of the prompts below, or name a project code.',
  ],
  links: [
    { label: 'Command Center', to: '/' },
    { label: 'Decision Lab', to: '/decisions' },
  ],
};

export default function Axiom(): ReactNode {
  const state = useAppState();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([assistantMessage(GREETING)]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const ask = (question: string) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    const answer = answerAxiom(state, trimmed);
    setMessages((current) => [
      ...current,
      { id: uid('msg'), role: 'user', content: trimmed },
      assistantMessage(answer),
    ]);
    setInput('');
  };

  return (
    <div>
      <PageHeader
        eyebrow="AXIOM"
        title="Local portfolio assistant"
        description="Ask about delivery, finance, decisions, deadlines or data. AXIOM answers from this workspace — no server, no external AI."
        actions={
          <Badge tone="mint" dot>
            Local engine · no server
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_300px]">
        <Card className="flex flex-col">
          <div
            aria-live="polite"
            className="flex-1 space-y-4 overflow-y-auto pr-1"
            aria-label="AXIOM conversation"
          >
            {messages.map((message) =>
              message.role === 'user' ? (
                <div key={message.id} className="flex justify-end gap-2.5">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-md border border-volt-500/25 bg-volt-500/[0.09] px-3.5 py-2.5 text-xs leading-relaxed text-mist-100">
                    {message.content}
                  </div>
                  <Avatar name={state.workspace.name} size="sm" />
                </div>
              ) : (
                <div key={message.id} className="flex gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-volt-400/30 bg-gradient-to-br from-volt-500/25 to-ink-800 text-volt-200">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] leading-relaxed text-mist-200">{message.content}</p>
                    {message.answer && message.answer.bullets.length > 0 ? (
                      <ul className="mt-2.5 space-y-1.5">
                        {message.answer.bullets.map((bullet) => (
                          <li
                            key={bullet}
                            className="flex items-start gap-2 text-[11px] leading-relaxed text-mist-400"
                          >
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-volt-400" />
                            {bullet}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {message.answer && message.answer.links.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {message.answer.links.map((link) => (
                          <Link
                            key={`${message.id}-${link.to}`}
                            to={link.to}
                            className="inline-flex items-center gap-1 rounded-full border border-line bg-ink-800/80 px-2.5 py-1 text-[10px] font-medium text-volt-200 transition hover:border-volt-500/40 hover:text-volt-100"
                          >
                            {link.label}
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              ),
            )}
            <div ref={bottomRef} />
          </div>

          <form
            className="mt-4 border-t border-line-soft pt-4"
            onSubmit={(event) => {
              event.preventDefault();
              ask(input);
            }}
          >
            <div className="flex items-center gap-2">
              <Input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask AXIOM…"
                aria-label="Ask AXIOM"
                className="h-10"
              />
              <Button type="submit" variant="primary" disabled={!input.trim()}>
                <Send className="h-3.5 w-3.5" />
                Ask
              </Button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-[10px] text-mist-500">
                Deterministic answers from local records. No data leaves this browser.
              </p>
              <Button
                size="sm"
                variant="ghost"
                type="button"
                onClick={() => setMessages([assistantMessage(GREETING)])}
              >
                <Eraser className="h-3 w-3" />
                Clear
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          <Card>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-mint-300" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-mist-400">
                How AXIOM works
              </p>
            </div>
            <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-mist-400">
              <li>Reads the same workspace records every screen uses.</li>
              <li>Ranks the matching rule set, so the same question gives the same answer.</li>
              <li>Never calls an AI server; there are no API keys or hidden requests.</li>
            </ul>
          </Card>

          <Card>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-mist-400">
              Try asking
            </p>
            <div className="mt-3 flex flex-col gap-1.5">
              {AXIOM_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => ask(suggestion)}
                  className="rounded-lg border border-line-soft bg-ink-900/50 px-3 py-2 text-left text-[11px] leading-relaxed text-mist-300 transition hover:border-line-strong hover:bg-ink-850 hover:text-mist-100"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
