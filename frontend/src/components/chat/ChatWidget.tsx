// The chat in the corner of every page. It sends the question with what is on screen; the server does the rest.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { MessageCircle, RotateCcw, SendHorizontal, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCompare } from "@/context/CompareContext";
import { useCurrency } from "@/context/CurrencyContext";
import { apiPost } from "@/lib/api";
import { getChatPage } from "@/lib/chatPage";

interface Reply { answer: string; mode: "model" | "template" | "guardrail"; links: { label: string; to: string }[]; sources: { title: string; url: string }[]; note: string }
interface Message { id: number; role: "user" | "assistant"; content: string; reply?: Reply; failed?: boolean }
let nextId = 1;

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const { ids } = useCompare();
  const { rate } = useCurrency();
  const opener = useRef<HTMLButtonElement>(null), field = useRef<HTMLInputElement>(null), list = useRef<HTMLDivElement>(null);

  const ask = useMutation({
    mutationFn: ({ message, history }: { message: string; history: Message[] }) => apiPost<Reply>("/chat", {
      message, ...getChatPage(), compare_ids: ids, inr_rate: rate, history: history.filter((m) => !m.failed).slice(-8).map(({ role, content }) => ({ role, content })),
    }),
    onSuccess: (reply) => setMessages((all) => [...all, { id: nextId++, role: "assistant", content: reply.answer, reply }]),
    onError: (e) => setMessages((all) => [...all, { id: nextId++, role: "assistant", content: e.message, failed: true }]),
  });
  const send = (message: string) => {
    if (!message.trim() || ask.isPending) return;
    setMessages((all) => [...all, { id: nextId++, role: "user", content: message.trim() }]);
    ask.mutate({ message: message.trim(), history: messages });
    setText("");
    field.current?.focus();
  };
  const close = () => { setOpen(false); opener.current?.focus(); };

  useEffect(() => { if (open) field.current?.focus(); }, [open]);
  useEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight; }, [messages, ask.isPending, open]);

  const page = open ? getChatPage() : {};
  const starters = page.program_id || page.inputs
    ? ["Is this worth it?", "What if I come back to India?", "How heavy is the EMI?"]
    : ids.length > 1 ? ["Which of my programs is better?", "Cheapest computer science program", "What is NPV?"]
    : ["Is CMU computer science worth it?", "What if I come back to India after Georgia Tech?", "Cheapest data science program", "Is this data real?"];
  return (
    <div className="no-print">
      {/* Below the open navbar menu and dialogs, above the page. */}
      <button ref={opener} type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="chat-panel" data-testid="chat-open"
        className={`fixed right-4 bottom-4 z-40 inline-flex h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary sm:px-5 font-medium text-white shadow-lg shadow-black/40 transition duration-200 outline-none hover:bg-[#0d857b] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none ${open ? "pointer-events-none scale-75 opacity-0" : ""}`}>
        <MessageCircle className="size-5" aria-hidden /><span className="max-sm:sr-only">Ask a question</span>
      </button>
      {open && (
        <div id="chat-panel" role="dialog" aria-label="Ask DegreeOS" onKeyDown={(e) => { if (e.key === "Escape") close(); }} data-testid="chat-panel"
          className="fixed inset-0 z-50 flex origin-bottom-right flex-col border-slate-700 bg-popover shadow-2xl shadow-black/60 duration-200 animate-in fade-in zoom-in-90 motion-reduce:animate-none sm:inset-auto sm:right-4 sm:bottom-4 sm:h-[min(36rem,calc(100dvh-2rem))] sm:w-[25rem] sm:rounded-2xl sm:border">
          <header className="flex items-center justify-between gap-2 border-b border-slate-700/70 px-4 py-2.5">
            <h2 className="font-heading font-bold">Ask DegreeOS</h2>
            <div className="flex gap-1">
              {messages.length > 0 && <Button size="icon-sm" variant="ghost" aria-label="Start again" disabled={ask.isPending} onClick={() => setMessages([])} data-testid="chat-reset"><RotateCcw className="size-4" /></Button>}
              <Button size="icon-sm" variant="ghost" aria-label="Close chat" onClick={close} data-testid="chat-close"><X className="size-5" /></Button>
            </div>
          </header>
          <div ref={list} data-lenis-prevent tabIndex={0} role="log" aria-label="Conversation" className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 outline-none focus-visible:ring-1 focus-visible:ring-ring">
            {!messages.length && (
              <div><p className="text-sm">Ask what a degree costs, whether it pays off, or what happens if you come back.</p>
                <div className="mt-3 flex flex-col items-start gap-2">{starters.map((s, i) => <button key={s} type="button" onClick={() => send(s)} data-testid="chat-starter" style={{ animationDelay: `${80 + i * 50}ms` }}
                  className="cursor-pointer rounded-xl border border-slate-600 px-3 py-2 text-left text-sm transition-colors duration-300 animate-in fade-in slide-in-from-bottom-2 fill-mode-both outline-none hover:border-accent hover:bg-accent/10 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:animate-none">{s}</button>)}</div></div>
            )}
            {messages.map((m) => m.role === "user" ? (
              <p key={m.id} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-sm break-words whitespace-pre-wrap text-white duration-200 animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none" data-testid="chat-question">{m.content}</p>
            ) : (
              <div key={m.id} className="max-w-[94%] text-sm duration-300 animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none" data-testid="chat-answer" data-mode={m.reply?.mode}>
                <div className={`space-y-2 rounded-2xl rounded-bl-md px-3.5 py-2.5 break-words ${m.failed ? "border border-red-500/40" : "bg-[#0F172A]"}`}>
                  {m.reply?.note && <p className="text-xs text-[#FBBF24]">{m.reply.note}</p>}
                  {m.content.split("\n\n").map((part, i) => <p key={i} className="whitespace-pre-wrap">{part}</p>)}
                </div>
                {!!m.reply?.links.length && <div className="mt-2 flex flex-wrap gap-2">{m.reply.links.map((l) => <Link key={l.to} to={l.to} onClick={() => { if (innerWidth < 640) setOpen(false); }} data-testid="chat-link" className="rounded-lg border border-slate-600 px-2.5 py-1.5 text-xs text-[#5EEAD4] outline-none hover:border-accent focus-visible:ring-2 focus-visible:ring-ring">{l.label}</Link>)}</div>}
                {!!m.reply?.sources.length && <details className="mt-2 text-xs text-muted-foreground"><summary className="cursor-pointer">Sources</summary><ul className="mt-1 space-y-1">{m.reply.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="text-[#38BDF8] underline">{s.title}</a></li>)}</ul></details>}
              </div>
            ))}
            {ask.isPending && <p className="flex w-fit gap-1 rounded-2xl bg-[#0F172A] px-4 py-3.5" role="status"><span className="sr-only">Working it out</span>{[0, 150, 300].map((d) => <span key={d} aria-hidden style={{ animationDelay: `${d}ms` }} className="size-1.5 animate-bounce rounded-full bg-slate-400 motion-reduce:animate-none" />)}</p>}
          </div>
          <form onSubmit={(e: FormEvent) => { e.preventDefault(); send(text); }} className="border-t border-slate-700/70 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="flex gap-2">
              <Input ref={field} aria-label="Your question" placeholder="Is Georgia Tech worth it?" maxLength={1000} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} className="text-base sm:text-sm" data-testid="chat-input" />
              <Button type="submit" aria-label="Send" disabled={!text.trim() || ask.isPending} data-testid="chat-send"><SendHorizontal className="size-4" /></Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Estimates, not financial or visa advice. Don't share ID, card or bank numbers.</p>
          </form>
        </div>
      )}
    </div>
  );
}
