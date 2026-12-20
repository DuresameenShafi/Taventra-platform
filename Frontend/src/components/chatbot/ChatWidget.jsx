import { useEffect, useRef, useState } from 'react';
import { Link, useMatch } from 'react-router-dom';
import { MessageCircle, X, Send, RotateCcw } from 'lucide-react';
import { getChatbotResponse } from '../../services/api';
import { formatPrice, availability } from '../../utils/format';
import { readableOn } from '../../utils/color';
import './ChatWidget.css';

let uid = 0;
const nid = () => `m${Date.now().toString(36)}${uid++}`;

export default function ChatWidget({ business }) {
  const cfg = business.chatbotConfig;
  const base = `/store/${business.slug}`;
  const key = `taventra.chat.${business.id}`;
  const productMatch = useMatch('/store/:slug/product/:productId');
  const welcome = () => [{ id: 'welcome', role: 'bot', text: cfg?.welcomeMessage || 'Hi! How can I help?' }];

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(() => {
    try { const saved = JSON.parse(localStorage.getItem(key)); return saved?.length ? saved : welcome(); } catch { return welcome(); }
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const logRef = useRef(null), inputRef = useRef(null), launcherRef = useRef(null);

  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(messages.slice(-40))); } catch { /* ignore */ } }, [messages, key]);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [messages, busy, error, open]);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);

  if (!cfg?.enabled) return null;
  const color = cfg.appearance?.color || '#0f4c3a';

  const ask = async (text) => {
    setBusy(true); setError(null);
    try {
      const r = await getChatbotResponse(business.id, text, { productId: productMatch?.params.productId });
      setMessages((m) => [...m, { id: nid(), role: 'bot', ...r }]);
    } catch (e) { setError({ message: e.message, text }); } finally { setBusy(false); }
  };
  const send = (text) => {
    const t = text.trim();
    if (!t || busy) return;
    setMessages((m) => [...m, { id: nid(), role: 'user', text: t }]);
    setInput('');
    ask(t);
  };
  const close = () => { setOpen(false); launcherRef.current?.focus(); };
  const clear = () => { setMessages(welcome()); setError(null); setInput(''); };

  const last = messages[messages.length - 1];
  const noUserYet = messages.every((m) => m.role === 'bot');
  const chips = busy ? [] : last?.suggestions || (noUserYet ? (cfg.suggestedQuestions || []).slice(0, 4) : []);

  return (
    <div className={`chat chat--${cfg.appearance?.position === 'left' ? 'left' : 'right'} ${open ? 'chat--open' : ''}`}
      style={{ '--chat-color': color, '--chat-contrast': readableOn(color) }}>
      {open && (
        <section className="chat__panel" role="dialog" aria-label={`Chat with ${cfg.name}`} onKeyDown={(e) => e.key === 'Escape' && close()}>
          <header className="chat__head">
            <div><strong>{cfg.name}</strong><span>Automated assistant</span></div>
            <div className="chat__tools">
              <button onClick={clear} aria-label="Clear conversation" title="Clear conversation"><RotateCcw size={18} /></button>
              <button onClick={close} aria-label="Close chat"><X size={20} /></button>
            </div>
          </header>

          <div className="chat__log" role="log" aria-live="polite" ref={logRef}>
            {messages.map((m) => (
              <div key={m.id} className={`chat__msg chat__msg--${m.role}`}>
                <p>{m.text}</p>
                {m.products?.length > 0 && (
                  <ul className="chat__cards">
                    {m.products.map((p) => (
                      <li key={p.id}>
                        <Link to={`${base}/product/${p.id}`} onClick={() => window.innerWidth < 600 && setOpen(false)}>
                          <strong>{p.name}</strong><span>{formatPrice(p.price)} · {availability(p.stock).label}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {busy && <div className="chat__msg chat__msg--bot chat__typing" role="status" aria-label="Assistant is typing"><i /><i /><i /></div>}
            {error && (
              <div className="chat__error" role="alert">
                <p>{error.message || 'Something went wrong.'} </p>
                <button onClick={() => ask(error.text)}>Try again</button>
              </div>
            )}
          </div>

          {chips.length > 0 && (
            <div className="chat__chips">{chips.map((q) => <button key={q} onClick={() => send(q)}>{q}</button>)}</div>
          )}
          <form className="chat__form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} maxLength={300} placeholder="Ask about products, prices, stock" aria-label="Type your question" />
            <button type="submit" aria-label="Send message" disabled={!input.trim() || busy}><Send size={18} /></button>
          </form>
          <p className="chat__note">Automated replies based on this store's catalogue. Not a person.</p>
        </section>
      )}
      <button ref={launcherRef} className="chat__launcher" aria-expanded={open} aria-label={open ? 'Close chat' : `Open chat with ${cfg.name}`} onClick={() => (open ? close() : setOpen(true))}>
        {open ? <X size={24} /> : <MessageCircle size={24} />}
      </button>
    </div>
  );
}
