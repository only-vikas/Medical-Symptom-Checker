import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

const QUICK_PROMPTS = [
  'Explain my top predicted condition in simple terms.',
  'What self-care precautions are recommended right now?',
  'What warning signs mean I should see a doctor urgently?'
];

export default function AiChatbot({
  selectedSymptomNames,
  predictions,
  queuedPrompt,
  onClearQueuedPrompt
}) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hello! I am your NVIDIA Nemotron Medical Assistant. Select symptoms on the left or ask me any question about possible conditions, precautions, or when to seek clinical care.'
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

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">AI Medical Assistant (NVIDIA Nemotron)</h2>
          <p className="card-subtitle">
            Context-aware guidance grounded on your {selectedSymptomNames.length} selected symptom(s).
          </p>
        </div>
        <span className="brand-badge">Live AI</span>
      </div>

      <div className="prompt-suggestions">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            className="prompt-chip"
            disabled={streaming}
            onClick={() => sendPrompt(q)}
          >
            {q}
          </button>
        ))}
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="chat-window" aria-live="polite">
        {messages.map((msg, idx) => (
          <div key={idx} className={`chat-bubble ${msg.role}`}>
            {msg.content || (streaming && idx === messages.length - 1 ? 'Thinking...' : '')}
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>

      <form className="chat-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="text-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about symptoms, precautions, or red flags..."
          disabled={streaming}
        />
        <button type="submit" className="btn btn-primary" disabled={streaming || !input.trim()}>
          {streaming ? 'Streaming...' : 'Send'}
        </button>
      </form>
    </section>
  );
}
