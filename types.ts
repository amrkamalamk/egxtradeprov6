
export enum AnalysisType {
  SCREENSHOT = 'SCREENSHOT',
  SYMBOL = 'SYMBOL',
  MARKET_SCAN = 'MARKET_SCAN',
  NEWS = 'NEWS'
}

export interface GroundingChunk {
  web?: {
    uri: string;
    title: string;
  };
}

export interface GroundingMetadata {
  groundingChunks: GroundingChunk[];
}

export interface AnalysisResultData {
  text: string;
  groundingMetadata?: GroundingMetadata;
  sentimentScore?: number; // 0-100
  timestamp: number;
}

export enum TradeVerdict {
  BUY = 'BUY',
  SELL = 'SELL',
  HOLD = 'HOLD',
  NEUTRAL = 'NEUTRAL'
}

export interface WatchlistItem {
  symbol: string;
  price: string;
  change: string;
  lastUpdated: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface CandleData {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export type AlertType = 'ENTRY' | 'EXIT' | 'STOP_LOSS' | 'CUSTOM';

export interface PriceAlert {
  id: string;
  symbol: string;
  targetPrice: number;
  condition: 'above' | 'below';
  isActive: boolean;
  type?: AlertType;
}

export interface HotPick {
  symbol: string;
  currentPrice: string;
  entry: string;
  target: string;
  stopLoss: string;
  reason: string;
}

export interface NewsItem {
  title: string;
  url: string;
  source: string;
  time: string;
  summary: string;
  sentiment?: 'positive' | 'negative' | 'neutral';
}

export interface Trade {
  id: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  quantity: number;
  entryPrice: number;
  currentPrice?: number;
  status?: 'OPEN' | 'CLOSED';
  timestamp?: number;
}
