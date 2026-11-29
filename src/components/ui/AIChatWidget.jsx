import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useData } from "../../context/DataContext";
import { MessageSquare, X, Send, Sparkles, RotateCcw, Phone } from "lucide-react";

const QUICK_PROMPTS = [
  "რა ღირს ბეტონის საფეხურები?",
  "რომელი ფილა სჯობს ეზოსთვის?",
  "მიწოდება და კონტაქტი",
];

export default function AIChatWidget() {
  const { siteSettings } = useData();
  const navigate = useNavigate();

  const brandName = `${siteSettings?.brandName || "Naketobebi"}${siteSettings?.brandSuffix || ".GE"}`;
  const phone = siteSettings?.contactPhone || "+995 555 12 34 56";

  const initialGreeting = `გამარჯობა! 👋 მე ვარ ${brandName}-ის AI კონსულტანტი. დამისვით ნებისმიერი კითხვა ბეტონის ნაკეთობებზე, ფასებზე, ზომებზე ან მიწოდებაზე.`;

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", text: initialGreeting },
  ]);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, messages, isLoading]);

  if (siteSettings?.aiChatEnabled === false) {
    return null;
  }

  const sendMessage = async (textToSend) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || isLoading) return;

    const userMsg = { role: "user", text: trimmed };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    if (!textToSend) setInput("");
    setIsLoading(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: updatedMessages.filter((_, idx) => idx > 0 || updatedMessages[0].role === "user"),
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data?.success && data?.reply) {
          setMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
          setIsLoading(false);
          return;
        }
      }
      throw new Error("API error");
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: `ბოდიში, ამ წუთას AI კავშირი დროებით შეფერხდა. შეგიძლიათ დაგვიკავშირდეთ პირდაპირ ნომერზე ${phone} ან ეწვიოთ /contact გვერდს.`,
        },
      ]);
    } finally {
      clearTimeout(timeoutId);
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([{ role: "assistant", text: initialGreeting }]);
  };

  // Render text with clickable internal links (/products/..., /calculator, /contact)
  const renderMessageText = (text) => {
    const linkRegex = /(https?:\/\/[^\s)]+|\/(?:products\/[a-zA-Z0-9_-]+|products|calculator|contact|portfolio|about|faq|blog))/g;
    const parts = String(text).split(linkRegex);

    return parts.map((part, i) => {
      if (!part) return null;
      if (part.startsWith("/")) {
        return (
          <button
            key={i}
            type="button"
            onClick={() => {
              navigate(part);
              if (window.innerWidth < 640) setIsOpen(false);
            }}
            className="inline-flex items-center font-bold text-amber-500 hover:text-amber-400 underline underline-offset-2 mx-0.5 cursor-pointer"
          >
            {part}
          </button>
        );
      }
      if (part.startsWith("http://") || part.startsWith("https://")) {
        return (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-500 hover:underline break-all"
          >
            {part}
          </a>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end">
      {/* Chat Window */}
      {isOpen && (
        <div className="mb-3 w-[calc(100vw-2rem)] sm:w-[380px] h-[500px] max-h-[78vh] bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-2xl shadow-black/25 flex flex-col overflow-hidden animate-fade-in">
          {/* Header */}
          <div className="bg-stone-900 dark:bg-stone-950 px-4 py-3.5 flex items-center justify-between border-b border-stone-800 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center relative">
                <Sparkles className="w-4 h-4" />
                <span className="w-2 h-2 rounded-full bg-emerald-400 absolute -top-0.5 -right-0.5 ring-2 ring-stone-900" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white leading-tight">
                  {brandName} AI
                </h3>
                <p className="text-[11px] text-emerald-400 font-medium">
                  ონლაინ კონსულტანტი
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <a
                href={`tel:${phone.replace(/\s+/g, "")}`}
                title="პირდაპირი ზარი"
                className="p-2 rounded-lg text-stone-400 hover:text-amber-400 hover:bg-stone-800 transition"
              >
                <Phone className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={handleReset}
                title="საუბრის თავიდან დაწყება"
                className="p-2 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="დახურვა"
                className="p-2 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-stone-50 dark:bg-stone-950/60">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap shadow-sm ${
                    msg.role === "user"
                      ? "bg-amber-500 text-stone-950 font-medium rounded-br-sm"
                      : "bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 border border-stone-200/80 dark:border-stone-800 rounded-bl-sm"
                  }`}
                >
                  {renderMessageText(msg.text)}
                </div>
              </div>
            ))}

            {/* Quick prompts when only greeting is shown */}
            {messages.length === 1 && !isLoading && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="text-[11px] font-medium px-2.5 py-1.5 rounded-xl bg-white dark:bg-stone-900 hover:bg-amber-50 dark:hover:bg-amber-500/10 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-800 hover:border-amber-500/50 transition text-left cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1.5 shadow-sm">
                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-bounce" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="დაწერეთ შეკითხვა..."
              disabled={isLoading}
              className="flex-1 bg-stone-100 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-stone-900 dark:text-white placeholder-stone-400 focus:outline-none focus:border-amber-500 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label="გაგზავნა"
              className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 transition shadow-sm shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="AI კონსულტანტი"
        className="group flex items-center gap-2.5 bg-stone-900 dark:bg-amber-500 hover:bg-stone-800 dark:hover:bg-amber-400 text-white dark:text-stone-950 font-bold px-4 py-3 sm:px-5 sm:py-3.5 rounded-full shadow-xl shadow-black/25 border border-stone-700/60 dark:border-amber-400/50 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
      >
        {isOpen ? (
          <X className="w-5 h-5" />
        ) : (
          <>
            <span className="relative flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
              <span className="w-2 h-2 rounded-full bg-emerald-400 absolute -top-1 -right-1 ring-2 ring-stone-900 dark:ring-amber-500" />
            </span>
            <span className="text-xs sm:text-sm">AI კონსულტანტი</span>
          </>
        )}
      </button>
    </div>
  );
}
