import { useState, useRef, useEffect } from "react";
import { MessageCircle, X, Send, User, Bot, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { chatWithAI } from "@/lib/chat.functions";

type MessageItem = {
  role: "user" | "model";
  content: string;
};

const CHAT_STORAGE_KEY = "medifind_session_chat_history";

export function Chatbot() {
  const [open, setOpen] = useState(false);

  const [messages, setMessages] = useState<MessageItem[]>(() => {
    if (typeof window === "undefined") {
      return [
        {
          role: "model",
          content:
            "👋 Hi! I'm your MediFind AI Assistant.\nI can help with:\n• Medical report understanding\n• Symptoms guidance\n• Hospital & specialist recommendations\n• Blood bank & donor eligibility guidance",
        },
      ];
    }
    try {
      const saved = sessionStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {
      // ignore
    }
    return [
      {
        role: "model",
        content:
          "👋 Hi! I'm your MediFind AI Assistant.\nI can help with:\n• Medical report understanding\n• Symptoms guidance\n• Hospital & specialist recommendations\n• Blood bank & donor eligibility guidance",
      },
    ];
  });

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
    } catch (_) {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, open]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg = input.trim();
    setInput("");

    const newMessages: MessageItem[] = [...messages, { role: "user", content: userMsg }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      let context = undefined;
      const savedContext = localStorage.getItem("medifind_chat_context");
      if (savedContext) {
        try {
          context = JSON.parse(savedContext);
        } catch (e) {
          // ignore
        }
      }

      const res = await chatWithAI({ data: { messages: newMessages, context } });
      if (res.errorLog) {
        console.error("Gemini API Error details:", res.errorLog);
      }
      if (res.response) {
        setMessages((prev) => [...prev, { role: "model", content: res.response }]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "model",
            content: "Sorry, I couldn't respond right now. Please try again in a moment.",
          },
        ]);
      }
    } catch (e) {
      console.error("Local network error connecting to Chat API:", e);
      setMessages((prev) => [
        ...prev,
        {
          role: "model",
          content: "Sorry, I couldn't respond right now. Please try again in a moment.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      <div className="relative ml-4 group">
        <Button
          variant="default"
          size="icon"
          className="relative h-[48px] w-[48px] rounded-full shadow-lg hover:opacity-90 transition-opacity z-10 cursor-pointer"
          onClick={() => setOpen(true)}
        >
          <MessageCircle className="!w-6 !h-6 text-primary-foreground" strokeWidth={2.5} />
          <span className="sr-only">Open AI Chatbot</span>
        </Button>
      </div>


      {open && (
        <div
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col bg-background border shadow-2xl rounded-2xl overflow-hidden animate-in slide-in-from-bottom-8 fade-in duration-300
          w-[90vw] h-[80vh] sm:w-[450px] sm:h-[700px] max-h-[90vh]"
        >
          <div className="flex items-center justify-between border-b px-4 py-3 bg-primary text-primary-foreground">
            <div className="flex items-center gap-2 font-semibold">
              <Bot className="h-5 w-5" />
              MediFind AI Assistant
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-primary-foreground hover:bg-primary-foreground/20 hover:text-white"
                onClick={() => setOpen(false)}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-primary-foreground hover:bg-primary-foreground/20 hover:text-white"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <ScrollArea className="flex-1 p-4" ref={scrollRef}>
            <div className="flex flex-col gap-4 pb-4">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "model" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary mt-1">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`rounded-xl px-4 py-3 max-w-[85%] text-sm shadow-sm whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-primary/10 border border-primary/20 text-slate-900 dark:text-slate-100"
                        : "bg-muted border border-border text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    {msg.content}
                  </div>
                  {msg.role === "user" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary mt-1">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))}
              {isLoading && (
                <div className="flex gap-3 justify-start">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary mt-1">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="rounded-xl px-4 py-3 max-w-[85%] text-sm bg-muted border border-border flex items-center gap-1 shadow-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-foreground/50 animate-bounce"></span>
                    <span className="h-1.5 w-1.5 rounded-full bg-foreground/50 animate-bounce delay-75"></span>
                    <span className="h-1.5 w-1.5 rounded-full bg-foreground/50 animate-bounce delay-150"></span>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          <div className="p-4 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="flex gap-2 relative">
              <Input
                placeholder="Ask about health or hospitals..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                className="pr-12 py-6 rounded-xl shadow-sm bg-background text-slate-900 dark:text-slate-100 placeholder:text-muted-foreground"
              />
              <Button
                size="icon"
                disabled={!input.trim() || isLoading}
                onClick={handleSend}
                className="absolute right-1 top-1 bottom-1 h-auto rounded-lg px-3"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-3 font-medium">
              AI can make mistakes. Not a substitute for medical advice.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
