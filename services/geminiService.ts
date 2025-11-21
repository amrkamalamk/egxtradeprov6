
import { GoogleGenAI } from "@google/genai";
import { AnalysisResultData, WatchlistItem, CandleData, ChatMessage, HotPick, NewsItem } from "../types";

// --- Caching Constants ---
const CACHE_DURATIONS = {
  HOT_PICK: 30 * 60 * 1000,   // 30 minutes
  PICKS: 30 * 60 * 1000,      // 30 minutes
  SCALPS: 30 * 60 * 1000,     // 30 minutes
  FORECAST: 60 * 60 * 1000,   // 60 minutes
  WATCHLIST: 2 * 60 * 1000,   // 2 minutes
  CHART: 15 * 60 * 1000       // 15 minutes
};

// --- Cache Helpers ---
const getCachedData = (key: string, duration: number) => {
  try {
    const item = localStorage.getItem(key);
    if (!item) return null;
    
    const parsed = JSON.parse(item);
    const age = Date.now() - parsed.timestamp;
    
    if (age < duration) {
      return parsed.data;
    }
    return null;
  } catch (e) {
    return null;
  }
};

const setCachedData = (key: string, data: any) => {
  try {
    const payload = JSON.stringify({
      data,
      timestamp: Date.now()
    });
    localStorage.setItem(key, payload);
  } catch (e) {
    // Ignore storage full errors
  }
};

// --- Simple Queue System ---
class RequestQueue {
  private queue: Array<() => Promise<any>> = [];
  private isProcessing = false;
  private delayMs = 4000; // 4 seconds delay (Strictly under 15 RPM limit)

  add<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          const result = await fn();
          resolve(result);
        } catch (e) {
          console.warn("API Request Warning:", e);
          // We resolve with a safe fallback instead of rejecting to prevent UI crashes
          resolve(null as any); 
        }
      });
      this.process();
    });
  }

  private async process() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    while (this.queue.length > 0) {
      const task = this.queue.shift();
      if (task) {
        await task();
        await new Promise(r => setTimeout(r, this.delayMs));
      }
    }

    this.isProcessing = false;
  }
}

const requestQueue = new RequestQueue();

// --- API INSTANCE HELPER ---
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

// Use Standard Flash Model
const MODEL_ID = 'gemini-2.5-flash';

// --- TIME SLOTTING HELPER (FOR SYNC) ---
// Rounds time to nearest 10 minutes using UTC to ensure strict consistency across devices/timezones
const getNowStr = () => {
  const date = new Date();
  const minutes = date.getUTCMinutes();
  const roundedMinutes = Math.floor(minutes / 10) * 10;
  date.setUTCMinutes(roundedMinutes);
  date.setUTCSeconds(0);
  // Return strict ISO string (e.g., 2023-10-27T10:20:00.000Z)
  return date.toISOString(); 
};

// Helper to clean symbol names (remove .CA suffix)
const cleanTicker = (symbol: string) => {
  if (!symbol) return symbol;
  // Aggressively strip suffixes and trim
  return symbol.toUpperCase().replace('.CA', '').replace('.EGS', '').trim();
};

// --- INDIVIDUAL SERVICES ---

export const predictIndexForecast = async (): Promise<AnalysisResultData> => {
  const CACHE_KEY = 'EGX_FORECAST_V16_INVESTING'; 
  const cached = getCachedData(CACHE_KEY, CACHE_DURATIONS.FORECAST);
  if (cached) return cached;

  return requestQueue.add(async () => {
    try {
       const ai = getAI();
       const response = await ai.models.generateContent({
         model: MODEL_ID,
         contents: `Date: ${getNowStr()}. Analyze EGX30 index sentiment. Search for "EGX30 price investing.com". Provide brief summary & key levels.`,
         config: { tools: [{ googleSearch: {} }], temperature: 0.0 } // Low temp for consistency
       });
       const result = {
         text: response.text || "Forecast unavailable.",
         sentimentScore: 50,
         timestamp: Date.now()
       };
       setCachedData(CACHE_KEY, result);
       return result;
    } catch (e) {
       return { text: "Market Forecast unavailable.", sentimentScore: 50, timestamp: Date.now() };
    }
  });
};

export const getHotStockPick = async (): Promise<HotPick | null> => {
  const CACHE_KEY = 'EGX_HOTPICK_V16_INVESTING';
  const cached = getCachedData(CACHE_KEY, CACHE_DURATIONS.HOT_PICK);
  if (cached) return cached;

  return requestQueue.add(async () => {
      try {
        const ai = getAI();
        const response = await ai.models.generateContent({
            model: MODEL_ID,
            contents: `Date: ${getNowStr()}. USE GOOGLE SEARCH (Source: Investing.com Egypt) to find the single MOST ACTIVE stock on EGX30.
            JSON format: { "symbol": "XYZ", "currentPrice": "10.0", "entry": "9.8", "target": "10.5", "stopLoss": "9.5", "reason": "brief" }
            CRITICAL: Prices MUST be numbers. Remove ".CA" from symbol.
            CALCULATION RULE: Entry = Price * 0.99. Target = Price * 1.02. Stop = Price * 0.97.`,
            config: { tools: [{ googleSearch: {} }], temperature: 0.0 }
        });
        const text = response.text || "{}";
        const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const data = JSON.parse(jsonStr);
        
        if (data.symbol && data.currentPrice && data.currentPrice !== "---") {
            data.symbol = cleanTicker(data.symbol);
            setCachedData(CACHE_KEY, data);
            return data;
        }
        return null;
      } catch (e) {
        return {
            symbol: "MARKET",
            currentPrice: "---",
            entry: "---",
            target: "---",
            stopLoss: "---",
            reason: "Market data currently unavailable."
        };
      }
  });
};

export const scanMarket = async (): Promise<AnalysisResultData> => {
  const CACHE_KEY = 'EGX_PICKS_V16_INVESTING';
  const cached = getCachedData(CACHE_KEY, CACHE_DURATIONS.PICKS);
  if (cached) return cached;

  return requestQueue.add(async () => {
    try {
        const ai = getAI();
        const response = await ai.models.generateContent({
            model: MODEL_ID,
            contents: `Date: ${getNowStr()}. Scan EGX30 for 4 active stocks. Search specifically on 'Investing.com Egypt' for prices.
            JSON Array: [{ 
                "symbol": "Ticker", 
                "price": "10.00 (Numeric)", 
                "signal": "BUY", 
                "entry": "9.95 (Numeric)", 
                "exit": "10.15 (Numeric)", 
                "stopLoss": "9.85 (Numeric)", 
                "reason": "Short text" 
            }]
            MATH RULE: Entry = Price - 0.5%. Exit = Price + 1.5%. Stop = Price - 1%.
            CRITICAL: Prices MUST be numbers. Remove .CA extension. Use Investing.com price.`,
            config: { tools: [{ googleSearch: {} }], temperature: 0.0 }
        });
        
        let cleanText = response.text || "[]";
        
        try {
            const jsonMatch = cleanText.match(/\[[\s\S]*\]/)?.[0];
            if (jsonMatch) {
                const data = JSON.parse(jsonMatch);
                const cleanedData = data.map((item: any) => ({
                    ...item,
                    symbol: cleanTicker(item.symbol)
                }));
                cleanText = JSON.stringify(cleanedData);
            }
        } catch (e) {
            // If parsing fails, just return original text
        }

        const result = {
            text: cleanText,
            timestamp: Date.now(),
            sentimentScore: 50
        };
        
        if (result.text.includes('[')) {
            setCachedData(CACHE_KEY, result);
        }
        return result;
    } catch (e) {
        return { text: "[]", timestamp: Date.now(), sentimentScore: 50 };
    }
  });
};

export const suggestScalpingStocks = async (): Promise<AnalysisResultData> => {
  const CACHE_KEY = 'EGX_SCALPS_V16_INVESTING';
  const cached = getCachedData(CACHE_KEY, CACHE_DURATIONS.SCALPS);
  if (cached) return cached;

  return requestQueue.add(async () => {
    try {
        const ai = getAI();
        // We force a formulaic approach here to ensure consistency across devices
        const response = await ai.models.generateContent({
            model: MODEL_ID,
            contents: `Date: ${getNowStr()}. Find 3 high-volume EGX30 stocks. Search on 'Investing.com Egypt' for accurate last price.
            Get Current Price (P).
            Calculate: Entry = P * 0.995 (0.5% below).
            Calculate: Target = Entry * 1.01 (1% gain).
            Calculate: StopLoss = Entry * 0.99 (1% loss).
            JSON Array: [{ 
                "symbol": "Ticker", 
                "price": "10.00", 
                "analysis": "High Volume Volatility", 
                "entry": "9.95", 
                "target": "10.05", 
                "stopLoss": "9.85" 
            }]
            CRITICAL: Return ONLY NUMBERS for prices. Remove .CA extension. Use Investing.com price.`,
            config: { tools: [{ googleSearch: {} }], temperature: 0.0 }
        });

        let cleanText = response.text || "[]";

        try {
            const jsonMatch = cleanText.match(/\[[\s\S]*\]/)?.[0];
            if (jsonMatch) {
                const data = JSON.parse(jsonMatch);
                const cleanedData = data.map((item: any) => ({
                    ...item,
                    symbol: cleanTicker(item.symbol),
                    // Ensure 2 decimal places for consistency
                    price: parseFloat(item.price).toFixed(2),
                    entry: parseFloat(item.entry).toFixed(2),
                    target: parseFloat(item.target).toFixed(2),
                    stopLoss: parseFloat(item.stopLoss).toFixed(2)
                }));
                cleanText = JSON.stringify(cleanedData);
            }
        } catch (e) {
            // Fallback
        }

        const result = {
            text: cleanText,
            timestamp: Date.now(),
            sentimentScore: 50
        };
        if (result.text.includes('[')) {
             setCachedData(CACHE_KEY, result);
        }
        return result;
    } catch (e) {
        return { text: "[]", timestamp: Date.now(), sentimentScore: 50 };
    }
  });
};

export const analyzeChartImage = async (
  base64Image: string, 
  buyPrice?: string, 
  quantity?: string
): Promise<AnalysisResultData> => {
  const positionContext = (buyPrice && quantity) ? `MY POSITION: ${quantity} shares @ ${buyPrice}.` : "";
  const prompt = `Technical analysis of this EGX chart. ${positionContext} Trend, Levels, Verdict (BUY/SELL/WAIT).`;

  return requestQueue.add(async () => {
      try {
        const ai = getAI();
        const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');
        const response = await ai.models.generateContent({
          model: MODEL_ID,
          contents: {
            parts: [
              { inlineData: { mimeType: 'image/png', data: cleanBase64 } },
              { text: prompt },
            ],
          },
        });
        return {
          text: response.text || "Analysis failed.",
          timestamp: Date.now(),
          sentimentScore: 50
        };
      } catch (e) {
        return {
          text: "Analysis failed. Please try again later.",
          timestamp: Date.now(),
          sentimentScore: 50
        };
      }
  });
};

export const replyToChartAnalysis = async (
  base64Image: string,
  originalAnalysis: string,
  history: ChatMessage[],
  userQuestion: string
): Promise<string> => {
  const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');
  const prompt = `Context: ${originalAnalysis}. Question: ${userQuestion}`;

  return requestQueue.add(async () => {
      try {
        const ai = getAI();
        const response = await ai.models.generateContent({
          model: MODEL_ID,
          contents: {
            parts: [
              { inlineData: { mimeType: 'image/png', data: cleanBase64 } },
              { text: prompt },
            ],
          },
        });
        return response.text || "Error.";
      } catch (e) {
        return "Unable to reply right now.";
      }
  });
};

export const analyzeStockSymbol = async (symbol: string, includeHistory: boolean = false): Promise<AnalysisResultData> => {
  const prompt = `Date: ${getNowStr()}. Analyze "${symbol}" on EGX30. Search for LATEST price on 'Investing.com Egypt'. Verdict (BUY/SELL/WAIT), Levels.`;
  
  return requestQueue.add(async () => {
      try {
        const ai = getAI();
        const response = await ai.models.generateContent({
          model: MODEL_ID,
          contents: prompt,
          config: { tools: [{ googleSearch: {} }], temperature: 0.0 },
        });
        return {
          text: response.text || "Analysis unavailable.",
          groundingMetadata: response.candidates?.[0]?.groundingMetadata as any,
          timestamp: Date.now(),
          sentimentScore: 50
        };
      } catch (e) {
        return { text: "Analysis unavailable.", timestamp: Date.now(), sentimentScore: 50 };
      }
  });
};

export const predictNextOpen = async (symbol: string): Promise<AnalysisResultData> => {
  const prompt = `Date: ${getNowStr()}. Find last OFFICIAL CLOSE price for ${symbol} EGX30 on Investing.com Egypt and predict next open.`;
  return requestQueue.add(async () => {
      try {
        const ai = getAI();
        const response = await ai.models.generateContent({
          model: MODEL_ID,
          contents: prompt,
          config: { tools: [{ googleSearch: {} }], temperature: 0.0 },
        });
        return {
          text: response.text || "Prediction unavailable.",
          timestamp: Date.now(),
          sentimentScore: 50
        };
      } catch (e) {
        return { text: "Prediction unavailable.", timestamp: Date.now(), sentimentScore: 50 };
      }
  });
};

export const updateWatchlistPrices = async (symbols: string[]): Promise<WatchlistItem[]> => {
  if (symbols.length === 0) return [];
  // We specifically ask for Investing.com to get consistent Close data across devices
  const prompt = `Date: ${getNowStr()}. Get LATEST LIVE price for: ${symbols.join(', ')} on EGX.
  Search specifically on 'Investing.com Egypt'. Look for the bold Live price. Ignore Previous Close.
  Format: SYM|PRICE|CHANGE.
  Example: COMI|80.50|+1.2%
  If market closed, return LAST price. Do not return N/A.`;

  return requestQueue.add(async () => {
      try {
          const ai = getAI();
          const response = await ai.models.generateContent({
            model: MODEL_ID,
            contents: prompt,
            config: { tools: [{ googleSearch: {} }], temperature: 0.0 },
          });
          const lines = (response.text || "").split('\n');
          const updates: WatchlistItem[] = [];
          lines.forEach(line => {
            const parts = line.split('|').map(s => s.trim());
            if (parts.length >= 3) {
                 // Simple validation to ensure price is somewhat numeric
                 if (!isNaN(parseFloat(parts[1]))) {
                    const cleanSym = cleanTicker(parts[0]);
                    updates.push({ symbol: cleanSym, price: parts[1], change: parts[2], lastUpdated: Date.now() });
                 }
            }
          });
          return symbols.map(sym => updates.find(u => u.symbol === sym || u.symbol.includes(sym)) || { symbol: sym, price: "...", change: "...", lastUpdated: Date.now() });
      } catch (e) {
          // Fallback so watchlist doesn't break
          return symbols.map(sym => ({ symbol: sym, price: "...", change: "...", lastUpdated: Date.now() }));
      }
  });
};

export const fetchIntradayData = async (symbol: string, timeframe: string = '1h'): Promise<CandleData[]> => {
  const CACHE_KEY = `CHART_${symbol}_${timeframe}_V16_INVESTING`;
  const cached = getCachedData(CACHE_KEY, CACHE_DURATIONS.CHART);
  if (cached) return cached;
  
  const prompt = `Date: ${getNowStr()}. Search for the last 10 trading candles (Open, High, Low, Close) for ${symbol} on Egyptian Exchange (Investing.com).
  JSON Array: [{time: "YYYY-MM-DD" or "HH:MM", open, high, low, close, volume}].
  Ensure data is REAL, not made up. If closed, show last session data.`;

  return requestQueue.add(async () => {
    try {
        const ai = getAI();
        const response = await ai.models.generateContent({
            model: MODEL_ID,
            contents: prompt,
            config: { tools: [{ googleSearch: {} }], temperature: 0.0 },
        });
        const jsonStr = response.text?.match(/\[[\s\S]*\]/)?.[0] || "[]";
        const data = JSON.parse(jsonStr);
        if (data.length > 0) setCachedData(CACHE_KEY, data);
        return data;
    } catch (e) {
        return [];
    }
  });
};

export const fetchMarketNews = async (): Promise<NewsItem[]> => { return []; };

export const sendChatMessage = async (history: ChatMessage[], newMessage: string): Promise<string> => {
  return requestQueue.add(async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const chat = ai.chats.create({
          model: MODEL_ID,
          history: history.map(h => ({ role: h.role, parts: [{ text: h.text }] })),
        });
        const response = await chat.sendMessage({ message: newMessage });
        return response.text || "No response.";
      } catch (e) {
        return "I cannot reply right now. Please try again later.";
      }
  });
};
