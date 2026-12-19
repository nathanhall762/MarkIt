import type { APIRoute } from 'astro';

export const prerender = false;

interface BotApiItem {
  qrCode: string;
  title: string;
  actionType: string;
  price: number;
}

interface BotApiUnit {
  id: string;
  unitNumber: string;
  status: string;
  monthlyRent: number;
  paidThrough: string;
}

interface BotApiRequest {
  prompt: string;
  currentRoute: string;
  preferredProvider?: 'auto' | 'gemini' | 'ollama' | 'local';
  context: {
    vaultItems: BotApiItem[];
    rentCreditBalance: number;
    vaultProActive: boolean;
    units: BotApiUnit[];
    activeLockerCount: number;
  };
}

interface BotStructuredAction {
  type: 'navigate' | 'set_item_action' | 'set_layout' | 'scan_qr';
  href?: string;
  qrCode?: string;
  mode?: 'store' | 'sell' | 'rent';
  layout?: 'A' | 'B' | 'C';
}

interface BotStructuredResponse {
  provider: 'gemini' | 'ollama' | 'fallback';
  model?: string;
  text: string;
  cardKind?:
    | 'vault_summary'
    | 'item_cards'
    | 'unit_pay_card'
    | 'locker_status_card'
    | 'rent_offset_card';
  qrCodes?: string[];
  unitId?: string;
  chips?: string[];
  action?: BotStructuredAction;
}

const VALID_ROUTES = new Set([
  '/app',
  '/pay',
  '/shop',
  '/facility',
  '/admin',
  '/reseller',
]);

function getEnv(key: string): string | undefined {
  const fromProcess =
    typeof process !== 'undefined' ? process.env?.[key] : undefined;
  const fromMeta = (import.meta.env as Record<string, string | undefined>)?.[
    key
  ];
  const val = (fromProcess ?? fromMeta ?? '').trim();
  return val.length > 0 ? val : undefined;
}

function buildSystemPrompt(req: BotApiRequest): string {
  const { currentRoute, context } = req;
  const itemLines = context.vaultItems
    .slice(0, 12)
    .map(
      (i) =>
        `- ${i.qrCode}: "${i.title}" ($${i.price}, mode=${i.actionType})`,
    )
    .join('\n');
  const unitLines = context.units
    .slice(0, 8)
    .map(
      (u) =>
        `- ${u.id}: Unit ${u.unitNumber} (${u.status}, $${u.monthlyRent}/mo, paidThru=${u.paidThrough})`,
    )
    .join('\n');

  return [
    'You are MarkIt Bot, a concise, helpful, Grok-style assistant inside MarkIt Storage.',
    'Keep answers crisp (1-3 sentences max), practical, and never reveal private seller unit numbers on /shop.',
    `Current route: ${currentRoute}`,
    `Rent credit balance: $${context.rentCreditBalance.toFixed(2)} (0%-fee closed-loop credits)`,
    `Vault Pro active: ${context.vaultProActive}`,
    `Active Smart Locker handoffs: ${context.activeLockerCount}`,
    'Tenant vault items:',
    itemLines || '(none)',
    'Units summary:',
    unitLines || '(none)',
    '',
    'Respond ONLY with valid JSON matching this exact shape (no markdown fences):',
    '{',
    '  "text": "Short helpful reply",',
    '  "cardKind": "vault_summary" | "item_cards" | "unit_pay_card" | "locker_status_card" | "rent_offset_card" | null,',
    '  "qrCodes": ["optional QRCode strings from vault items"],',
    '  "unitId": "optional unit id like u-a104",',
    '  "chips": ["2 to 4 short next prompt suggestions"],',
    '  "action": { "type": "navigate", "href": "/app|/pay|/shop|/facility|/admin|/reseller" }',
    '           | { "type": "set_item_action", "qrCode": "...", "mode": "store|sell|rent" }',
    '           | { "type": "set_layout", "layout": "A|B|C" }',
    '           | { "type": "scan_qr" }',
    '           | null',
    '}',
  ].join('\n');
}

function parseJsonResponse(
  rawText: string,
): Partial<BotStructuredResponse> | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) {
    return rawText.trim() ? { text: rawText.trim() } : null;
  }
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Partial<BotStructuredResponse>;
  } catch {
    return rawText.trim() ? { text: rawText.trim() } : null;
  }
}

function sanitizeResponse(
  parsed: Partial<BotStructuredResponse>,
  provider: 'gemini' | 'ollama',
  model: string,
): BotStructuredResponse {
  const allowedCards = new Set([
    'vault_summary',
    'item_cards',
    'unit_pay_card',
    'locker_status_card',
    'rent_offset_card',
  ]);
  const cardKind =
    parsed.cardKind && allowedCards.has(parsed.cardKind)
      ? parsed.cardKind
      : undefined;

  let action: BotStructuredAction | undefined;
  if (parsed.action && typeof parsed.action === 'object') {
    const a = parsed.action;
    if (a.type === 'navigate' && a.href && VALID_ROUTES.has(a.href)) {
      action = { type: 'navigate', href: a.href };
    } else if (
      a.type === 'set_item_action' &&
      a.qrCode &&
      (a.mode === 'store' || a.mode === 'sell' || a.mode === 'rent')
    ) {
      action = { type: 'set_item_action', qrCode: a.qrCode, mode: a.mode };
    } else if (
      a.type === 'set_layout' &&
      (a.layout === 'A' || a.layout === 'B' || a.layout === 'C')
    ) {
      action = { type: 'set_layout', layout: a.layout };
    } else if (a.type === 'scan_qr') {
      action = { type: 'scan_qr' };
    }
  }

  return {
    provider,
    model,
    text:
      typeof parsed.text === 'string' && parsed.text.trim()
        ? parsed.text.trim()
        : 'Done.',
    cardKind,
    qrCodes: Array.isArray(parsed.qrCodes)
      ? parsed.qrCodes.filter((q): q is string => typeof q === 'string')
      : undefined,
    unitId: typeof parsed.unitId === 'string' ? parsed.unitId : undefined,
    chips: Array.isArray(parsed.chips)
      ? parsed.chips
          .filter((c): c is string => typeof c === 'string')
          .slice(0, 4)
      : undefined,
    action,
  };
}

async function callGemini(
  req: BotApiRequest,
  apiKey: string,
  model: string,
): Promise<BotStructuredResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemPrompt(req) }],
        },
        contents: [{ role: 'user', parts: [{ text: req.prompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const parsed = parseJsonResponse(rawText);
    if (!parsed) throw new Error('Empty Gemini response');
    return sanitizeResponse(parsed, 'gemini', model);
  } finally {
    clearTimeout(timeout);
  }
}

async function callOllama(
  req: BotApiRequest,
  baseUrl: string,
  model: string,
): Promise<BotStructuredResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const endpoint = `${baseUrl.replace(/\/$/, '')}/api/chat`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        format: 'json',
        messages: [
          { role: 'system', content: buildSystemPrompt(req) },
          { role: 'user', content: req.prompt },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Ollama HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      message?: { content?: string };
    };
    const rawText = data.message?.content ?? '';
    const parsed = parseJsonResponse(rawText);
    if (!parsed) throw new Error('Empty Ollama response');
    return sanitizeResponse(parsed, 'ollama', model);
  } finally {
    clearTimeout(timeout);
  }
}

export const GET: APIRoute = async () => {
  const geminiConfigured = Boolean(getEnv('GEMINI_API_KEY'));
  const ollamaUrl = getEnv('OLLAMA_URL') ?? 'http://127.0.0.1:11434';
  const ollamaModel = getEnv('OLLAMA_MODEL') ?? 'llama3.2:3b';
  const geminiModel = getEnv('GEMINI_MODEL') ?? 'gemini-2.5-flash';

  let ollamaReachable = false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 800);
  try {
    const res = await fetch(`${ollamaUrl.replace(/\/$/, '')}/api/tags`, {
      signal: controller.signal,
    });
    ollamaReachable = res.ok;
  } catch {
    ollamaReachable = false;
  } finally {
    clearTimeout(timeout);
  }

  return new Response(
    JSON.stringify({
      defaultProvider: getEnv('BOT_PROVIDER') ?? 'auto',
      geminiConfigured,
      geminiModel,
      ollamaReachable,
      ollamaUrl,
      ollamaModel,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    },
  );
};

export const POST: APIRoute = async ({ request }) => {
  let payload: BotApiRequest;
  try {
    payload = (await request.json()) as BotApiRequest;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!payload?.prompt || typeof payload.prompt !== 'string') {
    return new Response(JSON.stringify({ error: 'Missing prompt' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const preferred =
    payload.preferredProvider ??
    (getEnv('BOT_PROVIDER') as BotApiRequest['preferredProvider']) ??
    'auto';

  const geminiKey = getEnv('GEMINI_API_KEY');
  const geminiModel = getEnv('GEMINI_MODEL') ?? 'gemini-2.5-flash';
  const ollamaUrl = getEnv('OLLAMA_URL') ?? 'http://127.0.0.1:11434';
  const ollamaModel = getEnv('OLLAMA_MODEL') ?? 'llama3.2:3b';

  if (preferred === 'local') {
    return new Response(
      JSON.stringify({ provider: 'fallback', text: '' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const attempts: Array<'gemini' | 'ollama'> =
    preferred === 'gemini'
      ? ['gemini']
      : preferred === 'ollama'
        ? ['ollama']
        : ['ollama', 'gemini'];

  for (const target of attempts) {
    try {
      if (target === 'gemini' && geminiKey) {
        const result = await callGemini(payload, geminiKey, geminiModel);
        return new Response(JSON.stringify(result), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (target === 'ollama') {
        const result = await callOllama(payload, ollamaUrl, ollamaModel);
        return new Response(JSON.stringify(result), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    } catch {
      // Fall through cleanly to next provider or local rule engine
    }
  }

  return new Response(
    JSON.stringify({
      provider: 'fallback',
      text: '',
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
};
