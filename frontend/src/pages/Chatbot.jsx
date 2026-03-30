import React, { useState, useEffect, useRef } from 'react';

const CHAT_API = 'http://localhost:5000/api/chat';
const SUGG_API = 'http://localhost:5000/api/chat/suggestions';

export default function Chatbot() {
  const [messages, setMessages]     = useState([
    {
      role: 'assistant',
      answer: "Hello! I'm your medical data assistant. Ask me anything about the patient database — admissions, diagnoses, doctors, trends, and more.",
      sql: null
    }
  ]);
  const [input, setInput]           = useState('');
  const [loading, setLoading]       = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSql, setShowSql]       = useState({});
  const [history, setHistory]       = useState([]);
  const bottomRef = useRef(null);

  useEffect(() => {
    fetch(SUGG_API).then(r => r.json()).then(setSuggestions).catch(()=>{});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (text) => {
    const msg = text || input.trim();
    if (!msg || loading) return;
    setInput('');

    const userMsg = { role: 'user', answer: msg };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    const newHistory = [...history, { role: 'user', content: msg }];

    try {
      const res = await fetch(CHAT_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, history: newHistory })
      });
      const data = await res.json();

      const assistantMsg = {
        role: 'assistant',
        answer: data.answer || data.error || 'Something went wrong.',
        sql:    data.sql || null,
        raw:    data.raw || null,
        rows:   data.rows || 0
      };

      setMessages(prev => [...prev, assistantMsg]);
      setHistory([
        ...newHistory,
        { role: 'assistant', content: data.answer || '' }
      ]);
    } catch (e) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        answer: 'Could not reach the chatbot server. Make sure it is running on port 5000.',
        sql: null
      }]);
    } finally {
      setLoading(false);
    }
  };

  const toggleSql = (i) => setShowSql(prev => ({ ...prev, [i]: !prev[i] }));

  return (
    <div className="page" style={{ height: '100vh', display: 'flex', flexDirection: 'column', padding: 0 }}>

      {/* Header */}
      <div style={{
        padding: '24px 32px 16px',
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg-panel)',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 10,
            background: 'rgba(0,210,180,0.1)',
            border: '1px solid rgba(0,210,180,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, color: 'var(--accent)'
          }}>◎</div>
          <div>
            <div className="page-title" style={{ fontSize: 18 }}>AI Data Assistant</div>
            <div className="page-subtitle">Ask questions about your patient database in plain English</div>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--accent)' }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', boxShadow: '0 0 6px var(--accent)', animation: 'pulse 2s infinite' }}/>
            Groq LLM Connected
          </div>
        </div>
      </div>

      {/* Suggestion Pills */}
      {messages.length <= 1 && (
        <div style={{ padding: '16px 32px', flexShrink: 0 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
            Try asking
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {suggestions.map((s, i) => (
              <button key={i} onClick={() => sendMessage(s)}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 20,
                  padding: '6px 14px',
                  color: 'var(--text-secondary)',
                  fontSize: 12,
                  cursor: 'pointer',
                  fontFamily: 'var(--font-sans)',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.color = 'var(--accent)'; }}
                onMouseLeave={e => { e.target.style.borderColor = 'var(--border)'; e.target.style.color = 'var(--text-secondary)'; }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 32px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {messages.map((msg, i) => (
          <div key={i} style={{
            display: 'flex',
            justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
            gap: 10,
            alignItems: 'flex-start'
          }}>
            {msg.role === 'assistant' && (
              <div style={{
                width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                background: 'rgba(0,210,180,0.1)',
                border: '1px solid rgba(0,210,180,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 14, color: 'var(--accent)', marginTop: 2
              }}>◎</div>
            )}

            <div style={{ maxWidth: '75%', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {/* Bubble */}
              <div style={{
                background: msg.role === 'user' ? 'rgba(0,210,180,0.1)' : 'var(--bg-card)',
                border: `1px solid ${msg.role === 'user' ? 'rgba(0,210,180,0.2)' : 'var(--border)'}`,
                borderRadius: msg.role === 'user' ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
                padding: '12px 16px',
                color: 'var(--text-primary)',
                fontSize: 13.5,
                lineHeight: 1.6,
                whiteSpace: 'pre-wrap',
              }}>
                {msg.answer}
              </div>

              {/* SQL toggle */}
              {msg.sql && (
                <div>
                  <button onClick={() => toggleSql(i)} style={{
                    background: 'transparent', border: 'none',
                    color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer',
                    fontFamily: 'var(--font-sans)', display: 'flex', alignItems: 'center', gap: 4,
                    padding: '2px 0'
                  }}>
                    {showSql[i] ? '▾' : '▸'} {showSql[i] ? 'Hide' : 'Show'} SQL · {msg.rows} row{msg.rows !== 1 ? 's' : ''}
                  </button>
                  {showSql[i] && (
                    <div style={{
                      background: 'var(--bg-base)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: '10px 14px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                      color: 'var(--accent)',
                      whiteSpace: 'pre-wrap',
                      marginTop: 4
                    }}>
                      {msg.sql}
                    </div>
                  )}
                </div>
              )}
            </div>

            {msg.role === 'user' && (
              <div style={{
                width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                background: 'rgba(61,139,255,0.1)',
                border: '1px solid rgba(61,139,255,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 13, color: 'var(--accent2)', marginTop: 2
              }}>U</div>
            )}
          </div>
        ))}

        {/* Typing indicator */}
        {loading && (
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8,
              background: 'rgba(0,210,180,0.1)',
              border: '1px solid rgba(0,210,180,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 14, color: 'var(--accent)'
            }}>◎</div>
            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: '4px 16px 16px 16px',
              padding: '14px 18px',
              display: 'flex', gap: 5, alignItems: 'center'
            }}>
              {[0,1,2].map(d => (
                <div key={d} style={{
                  width: 7, height: 7, borderRadius: '50%',
                  background: 'var(--accent)',
                  animation: `pulse 1.2s ease-in-out ${d * 0.2}s infinite`
                }}/>
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{
        padding: '16px 32px 24px',
        borderTop: '1px solid var(--border)',
        background: 'var(--bg-panel)',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <input
            style={{
              flex: 1,
              background: 'var(--bg-input)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              padding: '12px 16px',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-sans)',
              fontSize: 14,
              outline: 'none',
              transition: 'border-color 0.2s',
            }}
            placeholder="Ask anything about the patient data..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            onFocus={e => e.target.style.borderColor = 'var(--border-active)'}
            onBlur={e => e.target.style.borderColor = 'var(--border)'}
            disabled={loading}
          />
          <button
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            style={{
              background: loading || !input.trim() ? 'rgba(0,210,180,0.3)' : 'var(--accent)',
              border: 'none',
              borderRadius: 10,
              padding: '12px 20px',
              color: '#080c10',
              fontFamily: 'var(--font-sans)',
              fontWeight: 600,
              fontSize: 14,
              cursor: loading || !input.trim() ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s',
              whiteSpace: 'nowrap'
            }}
          >
            {loading ? '...' : 'Send ↑'}
          </button>
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, textAlign: 'center' }}>
          Powered by Groq · Only reads from your patient database · Press Enter to send
        </div>
      </div>
    </div>
  );
}