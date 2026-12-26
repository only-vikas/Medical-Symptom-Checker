import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

const QUICK_PROMPTS = [
  'Explain my top predicted condition in plain English.',
  'What safe home-care precautions should I follow right now?',
  'Which warning signs mean I should see a doctor today?'
];

/**
 * Lightweight inline formatter for **bold** spans so AI responses
 * render cleanly without raw markdown asterisks.
 */
function renderFormattedText(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function AiChatbot({
  selectedSymptomNames,
  predictions,
  queuedPrompt,
  onClearQueuedPrompt,
  onBackToChecker
}) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hello! I am your Medical Symptom Checker AI Assistant powered by NVIDIA Nemotron. Select symptoms in the Symptom Checker tab or ask me directly about conditions, precautions, or when to seek clinical care.'
    }
  ]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState('');
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  async function sendPrompt(promptText) {
    const trimmed = promptText.trim();
    if (!trimmed || streaming) return;

    const nextMessages = [...messages, { role: 'user', content: trimmed }];
    setMessages([...nextMessages, { role: 'assistant', content: '' }]);
    setInput('');
    setError('');
    setStreaming(true);

    try {
      await api.streamChat({
        messages: nextMessages,
        context: {
          selectedSymptoms: selectedSymptomNames,
          predictions: predictions.map((p) => ({
            name: p.name,
            confidence: p.confidence,
            severity: p.severity
          }))
        },
        onToken: (token) => {
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            updated[updated.length - 1] = {
              ...last,
              content: last.content + token
            };
            return updated;
          });
        }
      });
    } catch (err) {
      setError(err.message);
      setMessages((prev) => {
        const updated = [...prev];
        if (updated[updated.length - 1]?.content === '') {
          updated.pop();
        }
        return updated;
      });
    } finally {
      setStreaming(false);
    }
  }

  useEffect(() => {
    if (queuedPrompt) {
      sendPrompt(queuedPrompt);
      onClearQueuedPrompt();
    }
  }, [queuedPrompt]);

  function handleSubmit(e) {
    e.preventDefault();
    sendPrompt(input);
  }

  const topMatch = predictions?.[0];

  return (
    <section className="tp-card">
      <div className="tp-card-head">
        <div>
          <h1 className="tp-headline-md">AI Medical Assistant (NVIDIA Nemotron)</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--tp-on-surface-variant)' }}>
            Grounded on {selectedSymptomNames.length} selected symptom(s)
            {topMatch ? ` · Top ML match: ${topMatch.name} (${Math.round(topMatch.confidence)}%)` : ''}.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {onBackToChecker && (
            <button
              type="button"
              className="tp-btn tp-btn-secondary tp-btn-sm"
              onClick={onBackToChecker}
            >
              Adjust Symptoms
            </button>
          )}
          <span className="tp-model-badge">
            <span className="material-symbols-outlined" style={{ fontSize: 14 }} aria-hidden="true">
              smart_toy
            </span>
            Live Stream
          </span>
        </div>
      </div>

      {selectedSymptomNames.length > 0 && (
        <div className="tp-advice-box" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <strong>Active context:</strong>
          {selectedSymptomNames.map((name) => (
            <span key={name} className="tp-glossary-pill" style={{ padding: '2px 10px' }}>
              {name}
            </span>
          ))}
        </div>
      )}

      <div className="tp-chip-list-tight">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="tp-cat-chip"
            disabled={streaming}
            onClick={() => sendPrompt(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      {error && <div className="tp-alert-error">{error}</div>}

      <div className="tp-chat-messages" aria-live="polite">
        {messages.map((msg, idx) => (
          <div key={idx} className={`tp-bubble ${msg.role}`}>
            {msg.content
              ? renderFormattedText(msg.content)
              : streaming && idx === messages.length - 1
                ? 'Thinking...'
                : ''}
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>

      <form className="tp-chat-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="tp-text-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your symptoms, precautions, or red-flag signs..."
          disabled={streaming}
        />
        <button
          type="submit"
          className="tp-btn tp-btn-primary"
          disabled={streaming || !input.trim()}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            send
          </span>
          {streaming ? 'Streaming...' : 'Send'}
        </button>
      </form>
    </section>
  );
}
