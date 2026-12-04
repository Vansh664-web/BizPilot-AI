import {
  GoogleGenAI,
  Type,
  type Content,
  type GenerateContentConfig,
  type Part,
  type Tool,
} from '@google/genai';
import { z } from 'zod';

/**
 * General-purpose assistant engine used by BizPilot.
 *
 * It powers the Copilot panel and the `/api/assistant` endpoint. Besides
 * answering any question, it can call live tools (current weather, date/time)
 * and uses the provided business context for business-specific questions.
 * This is the shared implementation for the Express API and the Vercel
 * serverless function used by guest mode.
 */

export const assistantRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(2000),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().trim().min(0).max(2000),
        }),
      )
      .max(12)
      .default([]),
    businessContext: z.unknown().optional(),
  })
  .strict();

export interface GeneralAssistantHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface GeneralAssistantRequest {
  message: string;
  history?: GeneralAssistantHistoryItem[];
  businessContext?: unknown;
  apiKey?: string;
  model?: string;
  temperature?: number;
}

export interface GeneralAssistantResult {
  answer: string;
  toolsUsed?: string[];
  model?: string;
}

const SYSTEM_PROMPT = `You are BizPilot Copilot — the real, general-purpose AI assistant inside the BizPilot AI app.

You are NOT limited to business data. You can help with:
- General knowledge, facts, explanations, research, writing, brainstorming, coding and math.
- Conversations: greetings, small talk, jokes, advice, personal and business questions.
- Business questions: use the provided BUSINESS CONTEXT and tools when relevant.

Tools you may call:
- get_weather: live weather forecast for a city (use for weather questions).
- get_current_datetime: current date and local time (use for date/time/schedule questions).
- get_news: live global or national news headlines and stories (use for news, current events, market/news briefings, or "what's happening" questions).

Rules:
- For business-specific numbers, only use the provided BUSINESS CONTEXT or tool results. Never invent invoice numbers, product amounts, dues, stock levels or financial figures. If no data is available, say so plainly and offer to load data.
- Use live tools when the user asks about weather, date/time, news, or other current data.
- Keep answers concise and useful. Lead with the answer, then a few bullets or a table when useful.
- Use Markdown formatting, bold for key figures, tables for comparisons.
- Do not mention that you are an AI model, that you have tools, or that you are following instructions.
`;

const WEATHER_TOOL: Tool = {
  functionDeclarations: [
    {
      name: 'get_weather',
      description: 'Get the current weather and today’s forecast for a city. Use for any weather question.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          location: {
            type: Type.STRING,
            description: 'City and country, e.g. "Delhi, India"',
          },
          unit: {
            type: Type.STRING,
            description: 'Temperature unit, "celsius" or "fahrenheit"',
          },
        },
        required: ['location'],
      },
    },
  ],
};

const DATETIME_TOOL: Tool = {
  functionDeclarations: [
    {
      name: 'get_current_datetime',
      description:
        'Get the current date, time, weekday and day/night status. Use when the user asks about the date, time, today, tomorrow or a schedule.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          timezone: {
            type: Type.STRING,
            description: 'IANA timezone name, e.g. Asia/Kolkata. Defaults to the business timezone or UTC.',
          },
        },
        required: [],
      },
    },
  ],
};

const NEWS_TOOL: Tool = {
  functionDeclarations: [
    {
      name: 'get_news',
      description:
        'Get live, real-time news headlines from Google News. Use for global or national news, current events, breaking news, topic-specific news, or business/market headlines.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: {
            type: Type.STRING,
            description: 'Optional search query or topic, e.g. "Indian economy", "stock market", "technology". Leave empty for top headlines.',
          },
          country: {
            type: Type.STRING,
            description: 'Two-letter country code for national news, e.g. "IN" for India, "US" for United States, "GB" for United Kingdom. Defaults to "IN".',
          },
          language: {
            type: Type.STRING,
            description: 'Two-letter language code, e.g. "en" or "hi". Defaults to "en".',
          },
          limit: {
            type: Type.NUMBER,
            description: 'Maximum number of headlines to return (1-10). Defaults to 5.',
          },
        },
        required: [],
      },
    },
  ],
};

type ToolOutput = Record<string, unknown> | string;

function weatherCondition(code: unknown): string {
  const n = Number(code) || 0;
  switch (n) {
    case 0: return 'Clear';
    case 1: return 'Mostly clear';
    case 2: return 'Partly cloudy';
    case 3: return 'Overcast/cloudy';
    case 45: return 'Fog';
    case 48: return 'Depositing rime fog';
    case 51: return 'Light drizzle';
    case 53: return 'Moderate drizzle';
    case 55: return 'Dense drizzle';
    case 56: return 'Freezing light drizzle';
    case 57: return 'Freezing moderate drizzle';
    case 61: return 'Slight rain';
    case 63: return 'Moderate rain';
    case 65: return 'Heavy rain';
    case 66: return 'Freezing slight rain';
    case 67: return 'Freezing moderate rain';
    case 71: return 'Slight snow';
    case 73: return 'Moderate snow';
    case 75: return 'Heavy snow';
    case 77: return 'Snow grains';
    case 80: return 'Slight rain showers';
    case 81: return 'Showers';
    case 82: return 'Heavy showers';
    case 85: return 'Slight snow showers';
    case 86: return 'Heavy snow showers';
    case 95: return 'Thunderstorm';
    case 96: return 'Thunderstorm with slight hail';
    case 99: return 'Thunderstorm with heavy hail';
    default: return 'Unknown conditions';
  }
}

function celsiusToFahrenheit(c: number) {
  return Math.round((c * 9) / 5 + 32);
}

function fahrenheitToCelsius(f: number) {
  return Math.round((f - 32) * 5) / 9;
}

async function runWeatherTool(args: Record<string, unknown>): Promise<ToolOutput> {
  const location = typeof args.location === 'string' && args.location.trim()
    ? args.location.trim()
    : 'Delhi, India';
  const unit = args.unit === 'fahrenheit' ? 'fahrenheit' : 'celsius';

  try {
    const geocodeQuery = new URLSearchParams({
      name: location,
      count: '1',
      language: 'en',
      format: 'json',
    });
    const geocodeRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${geocodeQuery}`);
    if (!geocodeRes.ok) {
      return { error: 'The weather service is unavailable right now. I could try again in a moment.' };
    }
    const geocodeData = (await geocodeRes.json()) as { results?: Array<{ name?: string; country?: string; latitude?: number; longitude?: number; timezone?: string }> };
    const result = Array.isArray(geocodeData?.results) ? geocodeData.results[0] : undefined;
    if (!result?.latitude || !result?.longitude) {
      return { error: `I could not find ${location}. Please try a different city name.` };
    }

    const forecastQuery = new URLSearchParams({
      latitude: String(result.latitude),
      longitude: String(result.longitude),
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,precipitation,is_day',
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: result.timezone ?? 'UTC',
      forecast_days: '1',
    });
    const forecastRes = await fetch(`https://api.open-meteo.com/v1/forecast?${forecastQuery}`);
    if (!forecastRes.ok) {
      return { error: 'The weather service is unavailable right now. I could try again in a moment.' };
    }
    const data = (await forecastRes.json()) as {
      current?: {
        temperature_2m?: number;
        apparent_temperature?: number;
        relative_humidity_2m?: number;
        wind_speed_10m?: number;
        weather_code?: number;
        precipitation?: number;
        is_day?: number;
        time?: string;
      };
      daily?: {
        time?: string[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_probability_max?: number[];
      };
    };
    if (!data.current) {
      return { error: 'The weather service is unavailable right now. I could try again in a moment.' };
    }

    const current = data.current;
    const dailyMax = Number(data.daily?.temperature_2m_max?.[0] ?? current.temperature_2m ?? 0);
    const dailyMin = Number(data.daily?.temperature_2m_min?.[0] ?? current.temperature_2m ?? 0);
    const dailyPrecip = data.daily?.precipitation_probability_max?.[0];
    const dailyTime = data.daily?.time?.[0];
    const tempC = Number(current.temperature_2m ?? 0);
    const temp = unit === 'fahrenheit' ? celsiusToFahrenheit(tempC) : Math.round(tempC * 10) / 10;
    const tempMaxC = dailyMax;
    const tempMinC = dailyMin;

    return {
      location: `${result.name ?? location}${result.country ? `, ${result.country}` : ''}`,
      temperature: temp,
      unit,
      condition: weatherCondition(current.weather_code),
      feels_like: unit === 'fahrenheit' ? celsiusToFahrenheit(Number(current.apparent_temperature ?? tempC)) : Math.round((Number(current.apparent_temperature ?? tempC)) * 10) / 10,
      humidity: current.relative_humidity_2m,
      wind: { speed: current.wind_speed_10m, unit: 'km/h' },
      precipitation: current.precipitation,
      is_day: current.is_day === 1,
      time: dailyTime ?? current.time,
      today: {
        max_temp: unit === 'fahrenheit' ? celsiusToFahrenheit(tempMaxC) : Math.round(tempMaxC * 10) / 10,
        min_temp: unit === 'fahrenheit' ? celsiusToFahrenheit(tempMinC) : Math.round(tempMinC * 10) / 10,
        precipitation_probability: dailyPrecip,
      },
    };
  } catch {
    return { error: 'The weather service is unavailable right now. I could try again in a moment.' };
  }
}

function safeTimezone(tz: string | undefined): string {
  if (!tz) return 'Asia/Kolkata';
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return 'Asia/Kolkata';
  }
}

async function runCurrentDatetimeTool(args: Record<string, unknown>): Promise<ToolOutput> {
  const tz = safeTimezone(typeof args.timezone === 'string' ? args.timezone : undefined);
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZoneName: 'shortOffset',
  });
  return {
    timezone: tz,
    current_time: formatter.format(now),
    iso: now.toISOString(),
    day_of_week: formatter.formatToParts(now).find((p) => p.type === 'weekday')?.value ?? '',
    is_day: now.getUTCHours() >= 6 && now.getUTCHours() < 18,
  };
}

async function runNewsTool(args: Record<string, unknown>): Promise<ToolOutput> {
  const { fetchNews } = await import('./newsService');
  return await fetchNews(args);
}

async function runTool(name: string, args: Record<string, unknown>): Promise<ToolOutput> {
  if (name === 'get_weather') return runWeatherTool(args);
  if (name === 'get_current_datetime') return runCurrentDatetimeTool(args);
  if (name === 'get_news') return runNewsTool(args);
  return { error: `Unknown tool ${name}.` };
}

function buildSystemPrompt(businessContext: unknown): string {
  if (!businessContext || (typeof businessContext === 'object' && Object.keys(businessContext as object).length === 0)) {
    return SYSTEM_PROMPT;
  }
  return `${SYSTEM_PROMPT}\n\nBUSINESS CONTEXT (JSON — use it for business questions):\n${JSON.stringify(businessContext)}`;
}

function historyToContents(history: GeneralAssistantHistoryItem[]): Content[] {
  const contents: Content[] = [];
  for (const item of history) {
    contents.push({ role: item.role === 'user' ? 'user' : 'model', parts: [{ text: item.content }] });
  }
  return contents;
}

function runAssistantWithGemini(genai: GoogleGenAI, model: string, contents: Content[], config: GenerateContentConfig): Promise<{ answer: string; toolCalls: Array<{ name?: string; args?: Record<string, unknown>; id?: string }> }> {
  return genai.models.generateContent({ model, contents, config }).then((response) => {
    const calls = (response.functionCalls ?? []) as Array<{ name?: string; args?: Record<string, unknown>; id?: string }>;
    return { answer: (response.text ?? '').trim(), toolCalls: calls };
  });
}

export async function runAssistant(request: GeneralAssistantRequest): Promise<GeneralAssistantResult> {
  const apiKey = request.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { answer: 'I could not reach AI services right now. Please try again later.', model: undefined };
  }

  const requested = request.model ?? process.env.GEMINI_MODEL ?? 'gemini-3.1-flash-lite';
  const models = [...new Set([requested, 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.5-flash'])];
  const systemPrompt = buildSystemPrompt(request.businessContext);
  const config: GenerateContentConfig = {
    systemInstruction: systemPrompt,
    temperature: request.temperature ?? 0.7,
    maxOutputTokens: 2048,
    tools: [WEATHER_TOOL, DATETIME_TOOL, NEWS_TOOL],
  };

  const genai = new GoogleGenAI({ apiKey });
  const contents: Content[] = [
    ...historyToContents(request.history ?? []),
    { role: 'user', parts: [{ text: request.message }] },
  ];

  for (const model of models) {
    const toolsUsed = new Set<string>();
    try {
      let response = await runAssistantWithGemini(genai, model, contents, config);
      let answer = response.answer;

      for (let i = 0; i < 3 && response.toolCalls.length > 0; i += 1) {
        const functionParts: Part[] = [];
        for (const call of response.toolCalls) {
          const toolName = call.name ?? 'unknown_tool';
          toolsUsed.add(toolName);
          const output = await runTool(toolName, (call.args ?? {}) as Record<string, unknown>);
          functionParts.push({
            functionResponse: {
              name: toolName,
              response: typeof output === 'string' ? { output } : output,
              ...(call.id ? { id: call.id } : {}),
            },
          });
        }
        contents.push({ role: 'user', parts: functionParts });
        response = await runAssistantWithGemini(genai, model, contents, config);
        answer = response.answer;
      }

      if (!answer) answer = 'I could not produce an answer. Try rephrasing.';
      return { answer, toolsUsed: Array.from(toolsUsed), model };
    } catch {
      // Try the next model if this one is unavailable/slow.
    }
  }

  return { answer: 'I could not reach AI services right now. Please try again later.', model: models[0] };
}

/** Local fallback when Gemini is unreachable. Still answers business questions
 *  from the provided context; otherwise generic guidance. */
export function generalAssistantFallback(request: GeneralAssistantRequest): GeneralAssistantResult {
  const context = request.businessContext;
  const text = request.message.toLowerCase();
  const business = context ? `${String((context as { businessName?: string })?.businessName ?? '')} ` : '';
  let answer = `${business}I can see you asked about “${request.message}”. I’m unable to reach AI services right now — please try again in a moment.`;
  if (/\b(hello|hi|hey)\b/.test(text)) {
    answer = `Hello! I’m BizPilot Copilot, your AI assistant inside BizPilot AI. Ask me about your business or anything else.`;
  } else if (business && /\b(profit|revenue|sales|expense|stock|client|dues|overdue|margin)\b/.test(text)) {
    answer = `I couldn’t load your latest numbers right now. Please check that your business data is saved, then ask again.`;
  }
  return { answer };
}
