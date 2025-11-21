
import React, { useState, useEffect, useRef } from 'react';
import { Loader2, Target, Crosshair, Bell, RefreshCw, Clock, LineChart, AlertTriangle } from 'lucide-react';
import { scanMarket, suggestScalpingStocks } from '../services/geminiService';
import { AnalysisResultData, PriceAlert, AlertType } from '../types';
import clsx from 'clsx';

interface MarketScannerProps {
  alerts: PriceAlert[];
  onAddAlert: (symbol: string, price: number, condition: 'above' | 'below', type: AlertType) => void;
  onRemoveAlert: (id: string) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onViewChart?: (symbol: string) => void;
}

const MarketScanner: React.FC<MarketScannerProps> = ({ alerts, onAddAlert, onRemoveAlert, onRefresh, isRefreshing = false, onViewChart }) => {
  // State for distinct sections
  const [picksData, setPicksData] = useState<AnalysisResultData | null>(null);
  const [scalpsData, setScalpsData] = useState<AnalysisResultData | null>(null);

  // Loading states
  const [loadingPicks, setLoadingPicks] = useState(true);
  const [loadingScalps, setLoadingScalps] = useState(true);

  const refreshInterval = useRef<any>(null);

  const fetchPicks = async () => {
    setLoadingPicks(true);
    try {
      const data = await scanMarket();
      setPicksData(data);
    } catch (e) {
      console.error("Picks error", e);
    } finally {
      setLoadingPicks(false);
    }
  };

  const fetchScalps = async () => {
    setLoadingScalps(true);
    try {
      const data = await suggestScalpingStocks();
      setScalpsData(data);
    } catch (e) {
      console.error("Scalps error", e);
    } finally {
      setLoadingScalps(false);
    }
  };

  const refreshAll = () => {
    // Stagger calls to help rate limiter
    fetchPicks();
    setTimeout(() => {
        fetchScalps();
    }, 2000);
    if (onRefresh) onRefresh();
  };

  // --- Effects ---

  useEffect(() => {
    // Initial Load
    refreshAll();

    // Auto Refresh every 5 minutes (300000ms)
    refreshInterval.current = setInterval(() => {
      refreshAll();
    }, 300000);

    return () => {
      if (refreshInterval.current) clearInterval(refreshInterval.current);
    };
  }, []);

  // --- Helper Functions ---

  const handleToggleAlert = (symbol: string, targetPriceStr: string, currentPriceStr: string, type: AlertType) => {
    const targetPrice = parseFloat(targetPriceStr);
    const currentPrice = parseFloat(currentPriceStr);

    if (isNaN(targetPrice)) return;

    // Determine Logic
    let condition: 'above' | 'below' = 'above';
    
    if (type === 'ENTRY') {
      if (!isNaN(currentPrice)) {
         condition = targetPrice < currentPrice ? 'below' : 'above';
      } else {
         condition = 'below'; // Default for entry
      }
    } else if (type === 'EXIT') {
      condition = 'above';
    } else if (type === 'STOP_LOSS') {
      condition = 'below';
    }

    // Check if alert exists
    const existingAlert = alerts.find(a => 
       a.symbol === symbol && 
       Math.abs(a.targetPrice - targetPrice) < 0.01 && // float match
       a.condition === condition
    );

    if (existingAlert) {
       onRemoveAlert(existingAlert.id);
    } else {
       onAddAlert(symbol, targetPrice, condition, type);
    }
  };

  const isAlertActive = (symbol: string, priceStr: string) => {
      const targetPrice = parseFloat(priceStr);
      if (isNaN(targetPrice)) return false;
      return alerts.some(a => a.symbol === symbol && Math.abs(a.targetPrice - targetPrice) < 0.01);
  };

  const parseJsonData = (result: AnalysisResultData | null) => {
    if (!result) return [];
    const jsonMatch = result.text.match(/\[[\s\S]*\]/)?.[0];
    if (jsonMatch) {
       try {
         return JSON.parse(jsonMatch);
       } catch (e) { return []; }
    }
    return [];
  };

  // --- Render Sections ---

  const renderPicks = () => {
    if (loadingPicks) {
      return (
        <div className="h-64 bg-slate-800/30 rounded-xl animate-pulse flex items-center justify-center mb-8">
          <div className="flex items-center gap-2 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin" />
            Scanning for Intraday Setups...
          </div>
        </div>
      );
    }

    const data = parseJsonData(picksData);
    
    if (data.length === 0) {
        return (
            <div className="mb-8">
                <div className="flex items-center gap-2 mb-4 text-emerald-400 font-bold uppercase tracking-wider text-sm">
                    <Crosshair className="w-4 h-4" /> Intraday Picks
                </div>
                <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-8 flex flex-col items-center justify-center text-slate-500 text-sm gap-3">
                    <AlertTriangle className="w-8 h-8 opacity-20" />
                    <span>No clear intraday setups found or API busy.</span>
                    <button onClick={fetchPicks} className="text-blue-400 text-xs hover:underline flex items-center gap-1">
                       <RefreshCw className="w-3 h-3" /> Retry Scan
                    </button>
                </div>
            </div>
        )
    }

    return (
      <div className="mb-8 animate-in fade-in slide-in-from-bottom-4">
        <div className="flex items-center gap-2 mb-4 text-emerald-400 font-bold uppercase tracking-wider text-sm">
           <Crosshair className="w-4 h-4" /> Intraday Picks
        </div>
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden shadow-xl backdrop-blur-sm">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="bg-slate-900/50 border-b border-slate-700 text-xs uppercase tracking-wider text-slate-400">
                    <th className="p-4 font-semibold">Stock</th>
                    <th className="p-4 font-semibold">Price</th>
                    <th className="p-4 font-semibold">Signal</th>
                    <th className="p-4 font-semibold text-right">Entry</th>
                    <th className="p-4 font-semibold text-right">Exit</th>
                    <th className="p-4 font-semibold text-right">Stop Loss</th>
                    <th className="p-4 font-semibold hidden md:table-cell">Analysis</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                    {data.map((item: any, idx: number) => {
                    const signal = item.signal || "";
                    const isBuy = signal.toUpperCase().includes('BUY');
                    const isSell = signal.toUpperCase().includes('SELL');
                    
                    return (
                        <tr key={idx} className="hover:bg-slate-700/30 transition-colors">
                        <td className="p-4 font-bold text-white">{item.symbol}</td>
                        <td className="p-4 font-mono text-slate-300">{item.price}</td>
                        <td className="p-4">
                            <span className={clsx(
                            "px-2 py-1 rounded text-xs font-bold",
                            isBuy && "bg-emerald-500/20 text-emerald-400",
                            isSell && "bg-rose-500/20 text-rose-400",
                            !isBuy && !isSell && "bg-slate-600/20 text-slate-300"
                            )}>
                            {item.signal || "N/A"}
                            </span>
                        </td>
                        <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-2 group/cell">
                            <span className="font-mono text-emerald-300">{item.entry}</span>
                            {item.entry && (
                                <button 
                                onClick={() => handleToggleAlert(item.symbol, item.entry, item.price, 'ENTRY')}
                                className={clsx(
                                    "p-1 rounded-full transition-all",
                                    isAlertActive(item.symbol, item.entry)
                                    ? "text-emerald-500 bg-emerald-500/20" 
                                    : "text-slate-600 hover:text-emerald-400 hover:bg-emerald-400/10"
                                )}
                                >
                                {isAlertActive(item.symbol, item.entry) ? <Bell className="w-3 h-3 fill-current" /> : <Bell className="w-3 h-3" />}
                                </button>
                            )}
                            </div>
                        </td>
                        <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-2 group/cell">
                            <span className="font-mono text-blue-300">{item.exit}</span>
                            {item.exit && (
                                <button 
                                onClick={() => handleToggleAlert(item.symbol, item.exit, item.price, 'EXIT')}
                                className={clsx(
                                    "p-1 rounded-full transition-all",
                                    isAlertActive(item.symbol, item.exit)
                                    ? "text-blue-500 bg-blue-500/20" 
                                    : "text-slate-600 hover:text-blue-400 hover:bg-blue-400/10"
                                )}
                                >
                                {isAlertActive(item.symbol, item.exit) ? <Bell className="w-3 h-3 fill-current" /> : <Bell className="w-3 h-3" />}
                                </button>
                            )}
                            </div>
                        </td>
                        <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-2 group/cell">
                            <span className="font-mono text-rose-300">{item.stopLoss}</span>
                            {item.stopLoss && (
                                <button 
                                onClick={() => handleToggleAlert(item.symbol, item.stopLoss, item.price, 'STOP_LOSS')}
                                className={clsx(
                                    "p-1 rounded-full transition-all",
                                    isAlertActive(item.symbol, item.stopLoss)
                                    ? "text-rose-500 bg-rose-500/20" 
                                    : "text-slate-600 hover:text-rose-400 hover:bg-rose-400/10"
                                )}
                                >
                                {isAlertActive(item.symbol, item.stopLoss) ? <Bell className="w-3 h-3 fill-current" /> : <Bell className="w-3 h-3" />}
                                </button>
                            )}
                            </div>
                        </td>
                        <td className="p-4 text-sm text-slate-400 hidden md:table-cell max-w-xs truncate" title={item.reason}>
                            {item.reason}
                        </td>
                        </tr>
                    );
                    })}
                </tbody>
                </table>
            </div>
        </div>
      </div>
    );
  };

  const renderScalps = () => {
    if (loadingScalps) {
      return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-48 bg-slate-800/30 rounded-xl animate-pulse"></div>
          ))}
        </div>
      );
    }

    const data = parseJsonData(scalpsData);
    if (data.length === 0) {
        return (
             <div className="mb-8">
                <div className="flex items-center gap-2 mb-4 text-blue-400 font-bold uppercase tracking-wider text-sm">
                    <Target className="w-4 h-4" /> Scalping Opportunities (1% Target)
                </div>
                <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-8 flex flex-col items-center justify-center text-slate-500 text-sm gap-3">
                    <AlertTriangle className="w-8 h-8 opacity-20" />
                    <span>No scalps found or API busy.</span>
                    <button onClick={fetchScalps} className="text-blue-400 text-xs hover:underline flex items-center gap-1">
                       <RefreshCw className="w-3 h-3" /> Retry Scan
                    </button>
                </div>
            </div>
        );
    }

    return (
      <div className="mb-8 animate-in fade-in slide-in-from-bottom-4">
         <div className="flex items-center gap-2 mb-4 text-blue-400 font-bold uppercase tracking-wider text-sm">
            <Target className="w-4 h-4" /> Scalping Opportunities (1% Target)
         </div>
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.map((item: any, idx: number) => (
                <div key={idx} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 flex flex-col hover:bg-slate-800 transition-all group shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <Target className="w-20 h-20 text-blue-500" />
                    </div>
                    
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <div>
                            <h3 className="text-2xl font-bold text-white group-hover:text-blue-400 transition-colors">{item.symbol}</h3>
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-500 uppercase tracking-wider">Price:</span>
                                <span className="text-sm font-mono text-slate-300">{item.price || "N/A"}</span>
                            </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                            {onViewChart && (
                                <button 
                                    onClick={() => onViewChart(item.symbol)}
                                    className="bg-blue-600 hover:bg-blue-500 text-white p-1.5 rounded-lg shadow-lg shadow-blue-600/20 transition-all"
                                    title="View Scalp Chart"
                                >
                                    <LineChart className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>
                    
                    <div className="flex-grow space-y-4 mb-6 relative z-10">
                        <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700/30 min-h-[100px]">
                            <p className="text-sm text-slate-300 leading-relaxed">{item.analysis || item.strategy}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 relative z-10">
                        {/* ENTRY */}
                        <div className="bg-slate-900/80 p-3 rounded-lg border border-slate-700/50 text-center relative">
                            <div className="text-[10px] uppercase text-slate-500 font-bold mb-1">Entry Zone</div>
                            <div className="text-emerald-400 font-mono font-bold">{item.entry}</div>
                            <button 
                                onClick={() => handleToggleAlert(item.symbol, item.entry, item.price, 'ENTRY')}
                                className={clsx(
                                    "mt-2 mx-auto p-1.5 rounded-full transition-all flex items-center justify-center",
                                    isAlertActive(item.symbol, item.entry) 
                                    ? "text-emerald-500 bg-emerald-500/20" 
                                    : "text-slate-500 hover:text-emerald-400 hover:bg-emerald-400/10"
                                )}
                            >
                                {isAlertActive(item.symbol, item.entry) ? <Bell className="w-3.5 h-3.5 fill-current" /> : <Bell className="w-3.5 h-3.5" />}
                            </button>
                        </div>

                        {/* EXIT */}
                        <div className="bg-slate-900/80 p-3 rounded-lg border border-slate-700/50 text-center relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-full h-1 bg-blue-500"></div>
                            <div className="text-[10px] uppercase text-slate-500 font-bold mb-1">Target (+1%)</div>
                            <div className="text-blue-400 font-mono font-bold">{item.target}</div>
                            <button 
                                onClick={() => handleToggleAlert(item.symbol, item.target, item.price, 'EXIT')}
                                className={clsx(
                                    "mt-2 mx-auto p-1.5 rounded-full transition-all flex items-center justify-center",
                                    isAlertActive(item.symbol, item.target) 
                                    ? "text-blue-500 bg-blue-500/20" 
                                    : "text-slate-500 hover:text-blue-400 hover:bg-blue-400/10"
                                )}
                            >
                                {isAlertActive(item.symbol, item.target) ? <Bell className="w-3.5 h-3.5 fill-current" /> : <Bell className="w-3.5 h-3.5" />}
                            </button>
                        </div>

                        {/* STOP LOSS */}
                        <div className="bg-slate-900/80 p-3 rounded-lg border border-slate-700/50 text-center relative">
                            <div className="text-[10px] uppercase text-slate-500 font-bold mb-1">Stop Loss</div>
                            <div className="text-rose-400 font-mono font-bold">{item.stopLoss}</div>
                            <button 
                                onClick={() => handleToggleAlert(item.symbol, item.stopLoss, item.price, 'STOP_LOSS')}
                                className={clsx(
                                    "mt-2 mx-auto p-1.5 rounded-full transition-all flex items-center justify-center",
                                    isAlertActive(item.symbol, item.stopLoss) 
                                    ? "text-rose-500 bg-rose-500/20" 
                                    : "text-slate-500 hover:text-rose-400 hover:bg-rose-400/10"
                                )}
                            >
                                {isAlertActive(item.symbol, item.stopLoss) ? <Bell className="w-3.5 h-3.5 fill-current" /> : <Bell className="w-3.5 h-3.5" />}
                            </button>
                        </div>
                    </div>
                </div>
            ))}
         </div>
      </div>
    );
  };

  const isAnyLoading = loadingPicks || loadingScalps || isRefreshing;

  return (
    <div className="w-full">
       <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-white">Live Market Pulse</h2>
            <p className="text-sm text-slate-400 flex items-center gap-2">
               <Clock className="w-3 h-3" /> 
               Auto-refreshes every 5 mins
            </p>
          </div>
          <button 
            onClick={refreshAll} 
            disabled={isAnyLoading}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-3 py-2 rounded-lg text-sm transition-colors border border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={clsx("w-4 h-4", isAnyLoading && "animate-spin")} />
            Refresh Now
          </button>
      </div>

      {renderPicks()}
      {renderScalps()}

    </div>
  );
};

export default MarketScanner;
