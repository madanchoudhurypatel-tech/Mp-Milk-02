import { Bot, Mic, MicOff, Paperclip, Send, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { querySmartAssistant } from '../lib/assistant';
import { getNowTime12 } from '../lib/formatters';
import { getCopy } from '../lib/i18n';
import type { AppSettings, ChatMessage, MilkEntry } from '../types';

interface SmartAIViewProps {
  entries: MilkEntry[];
  settings: AppSettings;
  onAttachMedia?: (file: File) => void;
  onClose?: () => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function SmartAIView({ entries, settings, onAttachMedia, onClose }: SmartAIViewProps) {
  const t = getCopy(settings.lang);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-0',
      role: 'assistant',
      text: t.aiWelcome,
      source: 'offline_rules',
      timestamp: getNowTime12(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const attachRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isThinking]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const sendQuery = async (rawText: string) => {
    const query = rawText.trim();
    if (!query || isThinking) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: getNowTime12(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    const reply = await querySmartAssistant(query, entries, settings);
    const botMsg: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      text: reply.text,
      source: reply.source,
      timestamp: getNowTime12(),
    };
    setMessages((prev) => [...prev, botMsg]);
    setIsThinking(false);
  };

  const handleToggleMic = () => {
    if (isListening) {
      recRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) return;

    try {
      const recognition = new SR();
      recognition.lang = settings.lang === 'hi' ? 'hi-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setInput(transcript);
        }
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        text: t.aiWelcome,
        source: 'offline_rules',
        timestamp: getNowTime12(),
      },
    ]);
  };

  const supportsMic =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );

  return (
    <div
      className={`mp-card mx-auto flex max-w-3xl flex-col rounded-2xl ${
        onClose ? 'h-full w-full' : 'h-[calc(100dvh-165px)] lg:h-[calc(100dvh-120px)]'
      }`}
    >
      {/* Screen 7 Header */}
      <div
        className="flex items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5"
        style={{ borderColor: 'var(--mp-border)' }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--mp-accent-soft)', color: 'var(--mp-accent)' }}
          >
            <Bot className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold" style={{ color: 'var(--mp-text)' }}>
              {t.aiTitle}
            </h2>
            <p className="truncate text-xs" style={{ color: 'var(--mp-muted)' }}>
              {settings.localLlmEnabled ? t.sourceLocalLlm : t.sourceRules} · {t.offlineNote}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleResetChat}
            aria-label="Reset chat"
            className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl transition-colors"
            style={{ color: 'var(--mp-muted)' }}
          >
            <Trash2 className="h-4 w-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI"
              className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-full border transition-colors"
              style={{
                backgroundColor: 'var(--mp-input)',
                borderColor: 'var(--mp-border)',
                color: 'var(--mp-text)',
              }}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-5">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed tabular-nums sm:max-w-[80%] ${
                m.role === 'user' ? 'rounded-br-sm font-semibold' : 'rounded-bl-sm border'
              }`}
              style={
                m.role === 'user'
                  ? { backgroundColor: 'var(--mp-accent)', color: 'var(--mp-accent-ink)' }
                  : {
                      backgroundColor: 'var(--mp-card-raised)',
                      borderColor: 'var(--mp-border)',
                      color: 'var(--mp-text-soft)',
                    }
              }
            >
              {m.text}
            </div>
            <span
              className="mt-1 px-1 font-mono text-[10px] tabular-nums"
              style={{ color: 'var(--mp-muted)' }}
            >
              {m.role === 'assistant'
                ? `${m.source === 'local_llm' ? t.sourceLocalLlm : t.sourceRules} · ${m.timestamp}`
                : m.timestamp}
            </span>
          </div>
        ))}
        {isThinking && (
          <div className="flex items-start">
            <div
              className="rounded-2xl rounded-bl-sm border px-4 py-3 text-xs"
              style={{
                backgroundColor: 'var(--mp-card-raised)',
                borderColor: 'var(--mp-border)',
                color: 'var(--mp-muted)',
              }}
            >
              ...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts */}
      <div
        className="flex gap-2 overflow-x-auto border-t px-4 py-2.5 sm:px-5"
        style={{ borderColor: 'var(--mp-border)' }}
      >
        {t.quickPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendQuery(prompt)}
            className="min-h-[36px] shrink-0 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap"
            style={{
              backgroundColor: 'var(--mp-input)',
              borderColor: 'var(--mp-border)',
              color: 'var(--mp-text-soft)',
            }}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input Bar with Attach (Photo/PDF/Video) + Mic + Round Send Button */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuery(input);
        }}
        className="flex items-center gap-2 border-t p-3 sm:px-5"
        style={{ borderColor: 'var(--mp-border)' }}
      >
        {onAttachMedia && (
          <>
            <input
              ref={attachRef}
              type="file"
              accept="image/*,application/pdf,video/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onAttachMedia(file);
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => attachRef.current?.click()}
              aria-label={settings.lang === 'hi' ? 'फोटो / PDF / वीडियो से एंट्री' : 'Scan Photo / PDF / Video'}
              title={settings.lang === 'hi' ? 'फोटो / PDF / वीडियो से एंट्री' : 'Scan Photo / PDF / Video'}
              className="flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-full border transition-colors hover:brightness-110"
              style={{
                backgroundColor: 'var(--mp-gold-soft)',
                borderColor: 'var(--mp-gold-border)',
                color: 'var(--mp-gold)',
              }}
            >
              <Paperclip className="h-4 w-4" />
            </button>
          </>
        )}
        {supportsMic && (
          <button
            type="button"
            onClick={handleToggleMic}
            aria-label={isListening ? t.listening : t.listenMic}
            className="flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-full border transition-colors"
            style={{
              backgroundColor: isListening ? 'var(--mp-gold-soft)' : 'var(--mp-input)',
              borderColor: isListening ? 'var(--mp-gold)' : 'var(--mp-border)',
              color: isListening ? 'var(--mp-gold)' : 'var(--mp-muted)',
            }}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isListening ? t.listening : t.aiPlaceholder}
          className="mp-input min-h-[46px] flex-1 rounded-full px-4 text-sm"
        />
        <button
          type="submit"
          disabled={!input.trim() || isThinking}
          aria-label={t.send}
          className="mp-btn-accent flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
