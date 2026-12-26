const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

function buildSystemPrompt({ selectedSymptoms = [], predictions = [] }) {
  const symptomText = selectedSymptoms.length > 0
    ? selectedSymptoms.join(', ')
    : 'None selected yet';

  const predictionText = predictions.length > 0
    ? predictions
        .slice(0, 3)
        .map((p, idx) => `${idx + 1}. ${p.name} (${p.confidence}% ML confidence, severity: ${p.severity})`)
        .join('\n')
    : 'No ML prediction generated yet';

  return [
    'You are an empathetic, structured Medical Symptom Checker AI Assistant powered by NVIDIA Nemotron.',
    'Explain clearly, concisely, and calmly using plain language and short bullet points.',
    'Always include a brief reminder that your guidance is informational and not a formal medical diagnosis.',
    'If red-flag symptoms (such as shortness of breath, chest tightness, severe fever, or neurological deficits) are present, advise seeking prompt medical evaluation.',
    '',
    `Current patient-selected symptoms: ${symptomText}`,
    'Trained ML Classifier Top Matches:',
    predictionText
  ].join('\n');
}

/**
 * Streams chat completions from OpenRouter (nvidia/nemotron-3.5-super-vl:free)
 * and forwards text tokens to the provided callback.
 */
async function streamMedicalChat({ messages = [], context = {}, onToken, signal }) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3.5-super-vl:free';

  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY is missing from .env');
  }

  const systemMessage = {
    role: 'system',
    content: buildSystemPrompt(context)
  };

  const sanitizedHistory = messages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-12);

  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.CLIENT_ORIGIN || 'http://localhost:5173',
      'X-Title': 'Medical Symptom Checker'
    },
    body: JSON.stringify({
      model,
      messages: [systemMessage, ...sanitizedHistory],
      stream: true
    })
  });

  if (!response.ok || !response.body) {
    const errorText = await response.text();
    throw new Error(`OpenRouter request failed (${response.status}): ${errorText}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullContent = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue;

      try {
        const parsed = JSON.parse(payload);
        const token = parsed.choices?.[0]?.delta?.content;
        if (token) {
          fullContent += token;
          if (onToken) onToken(token);
        }
      } catch {
        // Ignore partial SSE keep-alive/comment lines
      }
    }
  }

  return fullContent;
}

module.exports = { streamMedicalChat };
