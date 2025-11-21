
import React, { useState, useEffect } from 'react';
import { Search, Loader2, History, Plus, Star, Sunrise, Clock } from 'lucide-react';
import { analyzeStockSymbol, predictNextOpen, fetchIntradayData, updateWatchlistPrices } from '../services/geminiService';
import AnalysisResult from './AnalysisResult';
import StockChart from './StockChart';
import { AnalysisResultData, CandleData, WatchlistItem, PriceAlert, AlertType } from '../types';
import clsx from 'clsx';

interface SymbolAnalyzerProps {
  watchlist: WatchlistItem[];
  onAddToWatchlist: (symbol: string) => void;
  alerts?: PriceAlert[];
  onAddAlert?: (symbol: string, price: number, condition: 'above' | 'below', type: AlertType) => void;
}

const SymbolAnalyzer: React.FC<SymbolAnalyzerProps> = ({
  watchlist,
  onAddToWatchlist,
  alerts,
  onAddAlert,
}) => {
  const [symbol, setSymbol] = useState('');
  const [includeHistory, setIncludeHistory] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResultData | null>(null);
  const [chartData, setChartData] = useState<CandleData[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  // Timeframe state
  const [timeframe, setTimeframe] = useState<'1m' | '5m' | '1h' | '1d'>('1h');

  // Live Ticker State
  const [analyzedSymbol, setAnalyzedSymbol] = useState<string | null>(null);
  const [tickerData, setTickerData] = useState<{ price: string; change: string } | null>(null);

  // Poll for live price when a symbol is analyzed
  useEffect(() => {
    if (!analyzedSymbol) return;
    
    let intervalId: ReturnType<typeof setInterval>;

    const fetchTicker = async () => {
      try {
        const data = await updateWatchlistPrices([analyzedSymbol]);
        if (data && data.length > 0) {
           setTickerData({
             price: data[0].price,
             change: data[0].change
           });
        }
      } catch (e) {
        console.error("Ticker update failed", e);
      }
    };

    // Initial fetch
    fetchTicker();
    // Poll every 5 seconds
    intervalId = setInterval(fetchTicker, 5000);

    return () => clearInterval(intervalId);
  }, [analyzedSymbol]);

  // Re-fetch chart when timeframe changes
  useEffect(() => {
    if (analyzedSymbol && !loading) {
      fetchChartForTimeframe();
    }
  }, [timeframe]);

  const fetchChartForTimeframe = async () => {
    if (!analyzedSymbol) return;
    setChartData([]); 
    try {
      const cData = await fetchIntradayData(analyzedSymbol, timeframe);
      setChartData(cData);
    } catch (e) {
      console.error("Failed to update timeframe", e);
    }
  }

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!symbol.trim()) return;
    
    const cleanSymbol = symbol.trim().toUpperCase();
    setAnalyzedSymbol(cleanSymbol);
    setTickerData(null); // Reset ticker temporarily
    
    setLoading(true);
    setError(null);
    setResult(null);
    setChartData([]);
    
    try {
      const [analysisData, cData] = await Promise.all([
        analyzeStockSymbol(cleanSymbol, includeHistory),
        fetchIntradayData(cleanSymbol, timeframe)
      ]);
      
      setResult(analysisData);
      setChartData(cData);

    } catch (err: any) {
      setError(err.message || "Analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const handlePredictOpen = async () => {
    if (!symbol.trim()) return;
    const cleanSymbol = symbol.trim().toUpperCase();
    setAnalyzedSymbol(cleanSymbol);
    
    setLoading(true);
    setError(null);
    setResult(null);
    setChartData([]);

    try {
      const data = await predictNextOpen(cleanSymbol);
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Prediction failed.");
    } finally {
      setLoading(false);
    }
  };

  const isInWatchlist = watchlist.some(w => w.symbol.toUpperCase() === symbol.toUpperCase());

  return (
    <div className="w-full space-y-6">
      
      {/* Search Bar Area */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6 shadow-sm backdrop-blur-sm">
        <form onSubmit={handleAnalyze} className="relative z-10">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-grow">
              <Search className="absolute left-4 top-3.5 z-20 text-slate-400 w-5 h-5" />
              <input
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                placeholder="Search Symbol (e.g. COMI)..."
                className="w-full bg-slate-900 border border-slate-700 text-white pl-12 pr-16 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-slate-500 transition-all"
              />
              {symbol.trim() && (
                 <button
                   type="button"
                   onClick={() => onAddToWatchlist(symbol)}
                   disabled={isInWatchlist}
                   className={clsx(
                     "absolute right-2 top-2 p-1.5 rounded-lg transition-colors",
                     isInWatchlist 
                       ? "text-emerald-400 cursor-default" 
                       : "text-slate-400 hover:text-yellow-400 hover:bg-slate-800"
                   )}
                   title={isInWatchlist ? "Saved to Watchlist" : "Add to Watchlist"}
                 >
                   {isInWatchlist ? <Star className="w-5 h-5 fill-current" /> : <Plus className="w-5 h-5" />}
                 </button>
               )}
            </div>
            
            <button
              type="submit"
              disabled={loading || !symbol}
              className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Analyze"}
            </button>
          </div>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer group select-none">
            <div className="relative">
              <input 
                type="checkbox" 
                className="peer sr-only"
                checked={includeHistory}
                onChange={(e) => setIncludeHistory(e.target.checked)}
              />
              <div className="w-9 h-5 bg-slate-700 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            </div>
            <span className="text-slate-400 text-sm group-hover:text-slate-300">Include History</span>
          </label>

          {symbol.trim() && (
            <button
              onClick={handlePredictOpen}
              disabled={loading}
              className="flex items-center gap-2 text-xs font-medium text-amber-400 bg-amber-400/10 hover:bg-amber-400/20 px-3 py-1.5 rounded-lg transition-colors border border-amber-400/20 ml-auto"
            >
              <Sunrise className="w-3.5 h-3.5" />
              Predict Open
            </button>
          )}
        </div>
      </div>

      {error && (
         <div className="p-4 bg-rose-900/20 border border-rose-900/50 rounded-xl text-rose-200 text-center text-sm">
           {error}
         </div>
      )}

      {/* Results Area */}
      {(analyzedSymbol || chartData.length > 0 || result) && (
         <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
            
            {/* Live Ticker Header */}
            {analyzedSymbol && tickerData && (
              <div className="bg-gradient-to-r from-slate-800 to-slate-900 border border-slate-700 rounded-2xl p-6 flex items-center justify-between shadow-lg">
                <div>
                  <h2 className="text-4xl font-bold text-white tracking-tight">{analyzedSymbol}</h2>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400 mt-2">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    Live Market Data
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-4xl font-mono font-bold text-white">{tickerData.price}</div>
                  <div className={clsx("text-sm font-bold px-3 py-1 rounded-full inline-block mt-2", 
                      tickerData.change.includes('+') ? "text-emerald-400 bg-emerald-400/10 border border-emerald-400/20" : 
                      tickerData.change.includes('-') ? "text-rose-400 bg-rose-400/10 border border-rose-400/20" : "text-slate-400"
                  )}>
                    {tickerData.change}
                  </div>
                </div>
              </div>
            )}

            {/* Chart */}
            {chartData.length > 0 && (
              <div className="space-y-3">
                <div className="flex justify-between items-center px-1">
                   <h3 className="text-slate-400 text-sm font-medium">Technical Chart</h3>
                   <div className="flex bg-slate-800 p-0.5 rounded-lg border border-slate-700">
                      {(['1m', '5m', '1h', '1d'] as const).map((tf) => (
                        <button
                          key={tf}
                          onClick={() => setTimeframe(tf)}
                          className={clsx(
                            "px-3 py-1 text-xs font-medium rounded transition-colors",
                            timeframe === tf 
                              ? "bg-slate-700 text-white shadow-sm" 
                              : "text-slate-400 hover:text-slate-200"
                          )}
                        >
                          {tf}
                        </button>
                      ))}
                   </div>
                </div>
                <StockChart data={chartData} />
              </div>
            )}

            {/* AI Text Analysis */}
            {result && <AnalysisResult result={result} />}
         </div>
      )}
    </div>
  );
};

export default SymbolAnalyzer;
