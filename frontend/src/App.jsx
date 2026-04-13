import { useState, useRef, useEffect } from 'react';
import { Send, Cpu, Zap, MessageSquare, ChevronRight, RotateCcw, CheckCircle, Layers } from 'lucide-react';
import { A2UIProvider, useA2UI } from './hooks/useA2UI.jsx';
import { A2UISurface } from './components/Renderer.jsx';
import './styles/globals.css';

// ─── Suggested prompts ────────────────────────────────────────────────────────
const SUGGESTIONS = [
  { icon: '🍽️', text: 'Book a restaurant table for 2 tonight at 7pm' },
  { icon: '📋', text: 'Create a project task tracker with priority and status' },
  { icon: '⚙️', text: 'Build an AI model configuration panel with sliders' },
  { icon: '🛒', text: 'Show a product order form with quantity and shipping' },
  { icon: '📅', text: 'Create a meeting scheduler for next week' },
  { icon: '🔍', text: 'Build a search form with filters and results list' },
];

// ─── Chat bubble ─────────────────────────────────────────────────────────────
function Bubble({ msg }) {
  const isUser = msg.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-fade-up`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-lg bg-accent/15 border border-accent/25 flex items-center justify-center mr-2.5 mt-0.5 shrink-0">
          <Cpu size={13} className="text-accent-lite" />
        </div>
      )}
      <div className={`max-w-xs px-3.5 py-2.5 rounded-xl text-sm font-body leading-relaxed ${
        isUser
          ? 'bg-accent text-white rounded-br-sm'
          : 'bg-card border border-border text-text-dim rounded-bl-sm'
      }`}>
        {msg.content}
      </div>
    </div>
  );
}

// ─── Action log entry ─────────────────────────────────────────────────────────
function ActionEntry({ action }) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 animate-fade-up">
      <CheckCircle size={12} className="text-emerald-400 shrink-0" />
      <span className="font-mono text-xs text-emerald-400">{action.actionName}</span>
      <span className="font-mono text-xs text-muted ml-auto">{action.surfaceId}</span>
    </div>
  );
}

// ─── Inner app (inside provider) ──────────────────────────────────────────────
function InnerApp() {
  const { history, loading, actionLog, sendMessage, surfaces } = useA2UI();
  const [input, setInput] = useState('');
  const [currentSurface, setCurrentSurface] = useState(null);
  const inputRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history, loading]);

  // Track which surface was last created
  useEffect(() => {
    const ids = Object.keys(surfaces);
    if (ids.length > 0) setCurrentSurface(ids[ids.length - 1]);
  }, [surfaces]);

  const handleSend = async (text) => {
    const msg = text || input.trim();
    if (!msg || loading) return;
    setInput('');
    await sendMessage(msg);
  };

  const hasSurface = currentSurface && surfaces[currentSurface]?.root;

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      {/* Header */}
      <header className="glass sticky top-0 z-20 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-accent/15 border border-accent/25 flex items-center justify-center">
            <Layers size={15} className="text-accent-lite" />
          </div>
          <div>
            <h1 className="font-display text-sm font-600 text-text">A2UI · Vertex AI</h1>
            <p className="font-mono text-[10px] text-text-dim">Agent-driven interfaces with Gemini</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">● Live</span>
          <a href="https://a2ui.org" target="_blank" rel="noreferrer"
            className="font-mono text-[10px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-text-dim border border-border transition-all">
            a2ui.org ↗
          </a>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* LEFT: Chat panel */}
        <div className="w-[340px] shrink-0 border-r border-border flex flex-col">
          {/* Chat messages */}
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
            {history.length === 0 && (
              <div className="flex flex-col gap-2 mt-2">
                <p className="font-body text-[11px] uppercase tracking-widest text-text-dim px-1 mb-1">Try asking...</p>
                {SUGGESTIONS.map((s, i) => (
                  <button key={i} onClick={() => handleSend(s.text)}
                    className="flex items-start gap-2.5 text-left px-3 py-2.5 rounded-xl border border-border hover:border-accent/40 hover:bg-white/[0.02] transition-all group"
                    style={{ animationDelay: `${i * 50}ms` }}>
                    <span className="text-base mt-0.5">{s.icon}</span>
                    <span className="font-body text-xs text-text-dim group-hover:text-text transition-colors leading-relaxed">{s.text}</span>
                    <ChevronRight size={12} className="ml-auto shrink-0 text-muted group-hover:text-accent mt-1 transition-colors" />
                  </button>
                ))}
              </div>
            )}
            {history.map((msg, i) => <Bubble key={i} msg={msg} />)}
            {loading && (
              <div className="flex items-center gap-2 text-text-dim animate-fade-up">
                <div className="w-7 h-7 rounded-lg bg-accent/15 border border-accent/25 flex items-center justify-center shrink-0">
                  <Cpu size={13} className="text-accent-lite animate-spin-slow" />
                </div>
                <div className="flex gap-1 px-3.5 py-2.5 rounded-xl bg-card border border-border rounded-bl-sm">
                  {[0,1,2].map(i => (
                    <span key={i} className="w-1.5 h-1.5 rounded-full bg-accent-lite animate-pulse-dot"
                      style={{ animationDelay: `${i * 200}ms` }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Action log */}
          {actionLog.length > 0 && (
            <div className="px-4 py-3 border-t border-border flex flex-col gap-1.5">
              <p className="font-body text-[10px] uppercase tracking-widest text-muted">Actions</p>
              {actionLog.slice(0, 3).map((a, i) => <ActionEntry key={i} action={a} />)}
            </div>
          )}

          {/* Input */}
          <div className="p-3 border-t border-border">
            <div className="flex gap-2 bg-card border border-border rounded-xl px-3 py-2 focus-within:border-accent/50 focus-within:glow-accent transition-all">
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                placeholder="Ask the agent to build a UI..."
                disabled={loading}
                className="flex-1 bg-transparent text-sm font-body text-text placeholder-muted focus:outline-none disabled:opacity-50"
              />
              <button onClick={() => handleSend()} disabled={!input.trim() || loading}
                className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center hover:bg-accent-lite disabled:opacity-40 transition-all shrink-0">
                <Send size={13} className="text-white" />
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT: A2UI Surface */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Surface toolbar */}
          <div className="px-6 py-3 border-b border-border flex items-center gap-3">
            <Zap size={13} className={`${hasSurface ? 'text-accent-lite' : 'text-muted'}`} />
            <span className="font-mono text-xs text-text-dim">
              {hasSurface ? `surface: ${currentSurface}` : 'No surface rendered yet'}
            </span>
            {hasSurface && (
              <span className="ml-auto font-mono text-[10px] px-2 py-0.5 rounded-full bg-accent/10 text-accent-lite border border-accent/20">
                {Object.keys(surfaces[currentSurface]?.components || {}).length} components
              </span>
            )}
          </div>

          {/* Surface canvas */}
          <div className="flex-1 overflow-y-auto p-8">
            {!hasSurface ? (
              <EmptyState onSuggest={handleSend} />
            ) : (
              <div className="max-w-xl mx-auto">
                <A2UISurface key={currentSurface} surfaceId={currentSurface} />
              </div>
            )}
          </div>

          {/* Surface switcher (if multiple surfaces) */}
          {Object.keys(surfaces).length > 1 && (
            <div className="px-6 py-3 border-t border-border flex items-center gap-2 overflow-x-auto">
              <span className="font-mono text-[10px] text-muted shrink-0">Surfaces:</span>
              {Object.keys(surfaces).map(sid => (
                <button key={sid} onClick={() => setCurrentSurface(sid)}
                  className={`font-mono text-[10px] px-2.5 py-1 rounded-full border transition-all shrink-0 ${
                    currentSurface === sid
                      ? 'bg-accent/15 text-accent-lite border-accent/30'
                      : 'bg-transparent text-muted border-border hover:border-accent/30'
                  }`}>
                  {sid}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────
function EmptyState({ onSuggest }) {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-center gap-8">
      <div className="relative">
        <div className="w-20 h-20 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center">
          <Layers size={32} className="text-accent-lite" />
        </div>
        <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-panel border border-border flex items-center justify-center">
          <Cpu size={10} className="text-accent" />
        </div>
      </div>
      <div>
        <h2 className="font-display text-2xl text-text mb-2">Agent-Driven UI</h2>
        <p className="font-body text-sm text-text-dim max-w-sm leading-relaxed">
          Send a message to the agent. Vertex AI (Gemini) will generate an A2UI surface —
          a native React interface built from your conversation.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 justify-center max-w-md">
        {SUGGESTIONS.slice(0,3).map((s,i) => (
          <button key={i} onClick={() => onSuggest(s.text)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-card border border-border hover:border-accent/40 text-sm font-body text-text-dim hover:text-text transition-all">
            <span>{s.icon}</span> <span>{s.text.slice(0,30)}...</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <A2UIProvider>
      <InnerApp />
    </A2UIProvider>
  );
}
