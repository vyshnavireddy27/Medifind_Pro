import { useState, useRef, useEffect } from "react";
import {
  Bot,
  Send,
  Trash2,
  Sparkles,
  RefreshCw,
  User,
  ShieldCheck,
  Droplets,
  Activity,
  Building2,
  Users,
  MessageSquare,
  HelpCircle,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { hospitalPortalAIChat } from "@/lib/blood-bank.functions";
import { toast } from "sonner";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
};

type HospitalAIAssistantProps = {
  hospitalSession: any;
};

const SUGGESTED_QUESTIONS = [
  { label: "Check Blood Stock", query: "How many blood units and what blood groups do we currently have in stock?" },
  { label: "Pending Blood Requests", query: "Which patients are currently waiting for blood and how many units are needed?" },
  { label: "Hospital Availability", query: "Which hospitals in the network have AB+ or other compatible blood available?" },
  { label: "Communication Status", query: "Did Yashoda and Apollo receive our latest blood requests and SMS alerts?" },
  { label: "Today's Requests", query: "Show today's blood requests and their fulfillment status." },
  { label: "Active Emergency Requests", query: "Which emergency blood requests are currently active?" },
];

function formatTime(dateStr?: string) {
  try {
    const d = dateStr ? new Date(dateStr) : new Date();
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    return `${hours}:${minutes} ${ampm}`;
  } catch {
    return "";
  }
}

// Simple markdown formatter for clean bullet points, bold text, and numbered lists
function renderFormattedContent(content: string) {
  const lines = content.split("\n");

  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1.5" />;
        }

        // Section header
        if (trimmed.startsWith("### ")) {
          return (
            <h4 key={idx} className="font-extrabold text-slate-900 text-sm mt-3 mb-1">
              {trimmed.replace(/^###\s+/, "")}
            </h4>
          );
        }
        if (trimmed.startsWith("## ")) {
          return (
            <h3 key={idx} className="font-extrabold text-slate-900 text-base mt-3 mb-1">
              {trimmed.replace(/^##\s+/, "")}
            </h3>
          );
        }

        // Bullet point
        if (trimmed.startsWith("• ") || trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          const text = trimmed.replace(/^([•\-\*])\s+/, "");
          return (
            <div key={idx} className="flex items-start gap-2.5 ml-1">
              <span className="text-[#0F75BC] font-black text-base leading-tight select-none">•</span>
              <div className="flex-1 text-slate-800">
                {parseBoldAndItalics(text)}
              </div>
            </div>
          );
        }

        // Numbered list
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 ml-1">
              <span className="text-[#0F75BC] font-bold text-xs shrink-0 mt-0.5 min-w-[16px]">
                {numMatch[1]}.
              </span>
              <div className="flex-1 text-slate-800">
                {parseBoldAndItalics(numMatch[2])}
              </div>
            </div>
          );
        }

        // Normal paragraph
        return (
          <p key={idx} className="text-slate-800">
            {parseBoldAndItalics(line)}
          </p>
        );
      })}
    </div>
  );
}

function parseBoldAndItalics(text: string) {
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`)/g);

  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && !part.startsWith("**")) {
      return (
        <em key={i} className="italic text-slate-700">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={i} className="font-mono text-xs bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded border border-slate-200">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export function HospitalAIAssistant({ hospitalSession }: HospitalAIAssistantProps) {
  const hospitalName = hospitalSession?.name || "Our Hospital";

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `Hello! I am your **MediFind Hospital AI Assistant** for **${hospitalName}**.\n\nI can answer questions regarding:\n• **Blood Stock & Live Inventory** in our hospital\n• **Active Patient Requirements** & fulfillment status\n• **Network Hospital Availability** & compatible donor matches\n• **Communication Status** (SMS alerts, email dispatches, partner responses)\n• **Fulfillment Details** & emergency case tracking\n\nHow can I help you today?`,
      timestamp: new Date().toISOString(),
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend !== undefined ? textToSend : input).trim();
    if (!query || loading) return;

    const userMessage: Message = {
      id: `user_${Date.now()}`,
      role: "user",
      content: query,
      timestamp: new Date().toISOString(),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      // Build server payload including conversation history
      const formattedHistory = newMessages.map((m) => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.content,
      }));

      const res = await hospitalPortalAIChat({
        data: {
          messages: formattedHistory,
          hospitalSession: hospitalSession
            ? {
                id: hospitalSession.id,
                name: hospitalSession.name,
                email: hospitalSession.email,
                city: hospitalSession.city,
                phone: hospitalSession.phone || hospitalSession.contact,
              }
            : null,
        },
      });

      if (res && res.response) {
        const assistantMessage: Message = {
          id: `ai_${Date.now()}`,
          role: "assistant",
          content: res.response,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        const fallbackMsg: Message = {
          id: `ai_err_${Date.now()}`,
          role: "assistant",
          content:
            "I couldn't retrieve the latest MediFind data right now. Please try again.",
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, fallbackMsg]);
      }
    } catch (err) {
      console.error("[HospitalAIAssistant] Error sending chat:", err);
      const errMsg: Message = {
        id: `ai_err_${Date.now()}`,
        role: "assistant",
        content:
          "An error occurred while communicating with the AI service. Please check your connection and try again.",
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearConversation = () => {
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        role: "assistant",
        content: `Conversation reset. I'm ready to answer any questions regarding blood stock, patients, hospital coordination, or communications for **${hospitalName}**.`,
        timestamp: new Date().toISOString(),
      },
    ]);
    toast.success("Conversation cleared");
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 max-w-6xl mx-auto">
      {/* 1. Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 border border-blue-100 rounded-full text-[#0F75BC] font-bold text-xs mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#0F75BC]" />
            <span>Hospital Operational Intelligence</span>
          </div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0F75BC] to-[#0A5A91] text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <Bot className="w-5 h-5" />
            </div>
            AI Assistant
          </h2>
          <p className="text-base text-slate-500 font-medium mt-1">
            Ask questions about blood requests, patients, hospitals, blood stock, and portal activity.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearConversation}
            className="h-10 px-3.5 rounded-xl border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-bold gap-1.5 cursor-pointer shadow-2xs"
            title="Clear conversation history"
          >
            <Trash2 className="w-4 h-4 text-slate-400" />
            <span>Clear Chat</span>
          </Button>
        </div>
      </div>

      {/* 2. Main Chat Container */}
      <Card className="shadow-xl shadow-slate-200/40 border border-slate-100 rounded-[2.25rem] bg-white overflow-hidden flex flex-col h-[700px]">
        {/* Chat Header Status Bar */}
        <div className="px-6 py-3.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold text-slate-700">
              Connected to Live MediFind Database ({hospitalName})
            </span>
          </div>
          <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-[11px] px-2.5 py-0.5">
            Real-time Verified
          </Badge>
        </div>

        {/* 3. Messages Stream Area */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 bg-slate-50/30">
          {messages.map((msg) => {
            const isUser = msg.role === "user";

            return (
              <div
                key={msg.id}
                className={`flex gap-3.5 max-w-3xl ${isUser ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                {/* Avatar */}
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs font-black text-xs ${
                    isUser
                      ? "bg-[#0F75BC] text-white"
                      : "bg-white border border-blue-200 text-[#0F75BC]"
                  }`}
                >
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                {/* Message Body */}
                <div className={`space-y-1 ${isUser ? "items-end text-right" : "items-start text-left"}`}>
                  <div
                    className={`rounded-2xl px-5 py-4 shadow-sm text-left ${
                      isUser
                        ? "bg-[#0F75BC] text-white rounded-tr-none font-medium leading-relaxed"
                        : "bg-white text-slate-900 border border-slate-200/80 rounded-tl-none shadow-slate-200/30"
                    }`}
                  >
                    {isUser ? (
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      renderFormattedContent(msg.content)
                    )}
                  </div>

                  <span className="text-[10px] font-semibold text-slate-400 px-1 block">
                    {formatTime(msg.timestamp)}
                  </span>
                </div>
              </div>
            );
          })}

          {/* Typing Indicator */}
          {loading && (
            <div className="flex gap-3.5 max-w-xl mr-auto animate-in fade-in duration-200">
              <div className="w-9 h-9 rounded-xl bg-white border border-blue-200 text-[#0F75BC] flex items-center justify-center shrink-0 shadow-xs">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-white border border-slate-200/80 rounded-2xl rounded-tl-none p-4 shadow-sm shadow-slate-200/30 flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Querying MediFind records</span>
                <div className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0F75BC] animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0F75BC] animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0F75BC] animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* 4. Quick Suggestions Bar */}
        <div className="px-6 py-3 bg-white border-t border-slate-100 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#0F75BC]" />
            Suggested:
          </span>
          {SUGGESTED_QUESTIONS.map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSendMessage(q.query)}
              disabled={loading}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-[#0F75BC] border border-slate-200 hover:border-blue-200 transition-colors whitespace-nowrap cursor-pointer shrink-0 disabled:opacity-50"
            >
              {q.label}
            </button>
          ))}
        </div>

        {/* 5. Input Bar */}
        <div className="p-4 md:p-6 bg-slate-50/80 border-t border-slate-100">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-end gap-3"
          >
            <div className="relative flex-1 bg-white rounded-2xl border border-slate-200 shadow-xs focus-within:ring-2 focus-within:ring-[#0F75BC] focus-within:border-transparent transition-all">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask your question about blood stock, patients, hospitals, or requests..."
                rows={1}
                disabled={loading}
                className="w-full resize-none p-3.5 max-h-32 text-sm text-slate-900 placeholder:text-slate-400 font-medium outline-none bg-transparent rounded-2xl"
                style={{ minHeight: "44px" }}
              />
            </div>

            <Button
              type="submit"
              disabled={!input.trim() || loading}
              className="h-11 px-5 rounded-2xl bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-extrabold shadow-md shadow-blue-500/20 gap-2 shrink-0 cursor-pointer disabled:opacity-40 transition-all"
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Send</span>
            </Button>
          </form>

          <p className="text-[11px] text-slate-400 font-medium mt-2 text-center">
            Press <strong className="text-slate-600 font-semibold">Enter</strong> to send • <strong className="text-slate-600 font-semibold">Shift + Enter</strong> for new line • Grounded in real-time Hospital Portal data
          </p>
        </div>
      </Card>
    </div>
  );
}
