
import React, { useState, useEffect } from 'react';
import { X, Loader2, Activity, RefreshCw } from 'lucide-react';
import StockChart from './StockChart';
import { fetchIntradayData } from '../services/geminiService';
import { CandleData } from '../types';

interface ScalpChartViewerProps {
  symbol: string;
  onClose: () => void;
}

const ScalpChartViewer: React.FC<ScalpChartViewerProps> = ({ symbol, onClose }) => {
  const [data, setData] = useState<CandleData[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState<'5m' | '15m' | '1h'>('5m');

  const loadData = async () => {
    setLoading(true);
    try {
      const candleData = await fetchIntradayData(symbol, timeframe);
      setData(candleData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [symbol, timeframe]);

  return (
    <div className="bg-slate-800/50 border border-blue-500/30 rounded-2xl p-4 h-full flex flex-col shadow-xl relative overflow-hidden animate-in fade-in slide-in-from-right-4">
      {/* Header */}
      <div className="flex justify-between items-center mb-4">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-400" />
            {symbol} <span className="text-xs font-normal text-slate-400 bg-slate-800 px-2 py-1 rounded-full border border-slate-700">Scalp View</span>
          </h3>
        </div>
        
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700">
            {(['5m', '15m', '1h'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2 py-1 text-xs font-medium rounded transition-colors ${
                  timeframe === tf ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
          <button 
            onClick={loadData}
            className="p-1.5 text-slate-400 hover:text-blue-400 transition-colors"
            title="Refresh Chart"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button 
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-rose-500 bg-slate-900 hover:bg-slate-800 rounded-lg border border-slate-700 transition-colors"
            title="Close View"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-grow relative min-h-[350px] bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        {loading ? (
          <div className="absolute inset-0 flex items-center justify-center flex-col gap-2 text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
            <span className="text-xs">Loading Scalp Data...</span>
          </div>
        ) : data.length > 0 ? (
          <div className="h-full w-full p-2">
            <StockChart data={data} />
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-sm">
            No chart data available for {symbol}
          </div>
        )}
      </div>
      
      <div className="mt-3 text-xs text-slate-500 flex items-center gap-2">
         <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
         <span>Analyzing <strong>{timeframe}</strong> candles for entry/exit precision.</span>
      </div>
    </div>
  );
};

export default ScalpChartViewer;
