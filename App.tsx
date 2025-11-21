
import React, { useState, useEffect, useRef } from 'react';
import Header from './components/Header';
import HotPickBanner from './components/HotPickBanner';
import ImageAnalyzer from './components/ImageAnalyzer';
import SymbolAnalyzer from './components/SymbolAnalyzer';
import MarketScanner from './components/MarketScanner';
import ChatBot from './components/ChatBot';
import Watchlist from './components/Watchlist';
import AlertManager from './components/AlertManager';
import MarketForecast from './components/MarketForecast';
import ScalpChartViewer from './components/ScalpChartViewer';
import { WatchlistItem, PriceAlert, AlertType } from './types';
import { updateWatchlistPrices } from './services/geminiService';
import { Bell, X, Zap, PauseCircle, PlayCircle } from 'lucide-react';
import clsx from 'clsx';

const App: React.FC = () => {
  // --- STATE ---
  const [isScreenshotOpen, setIsScreenshotOpen] = useState(false);
  
  // Scalp Chart View State
  const [selectedScalpSymbol, setSelectedScalpSymbol] = useState<string | null>(null);

  // Watchlist State
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() => {
    try {
      const saved = localStorage.getItem('egx30-watchlist');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });

  // Alert State
  const [alerts, setAlerts] = useState<PriceAlert[]>(() => {
    try {
      const saved = localStorage.getItem('egx30-alerts');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });

  // Refresh State
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const autoRefreshInterval = useRef<any>(null);

  // Toast State
  const [activeToast, setActiveToast] = useState<{ title: string; message: string } | null>(null);

  // --- EFFECTS ---

  // Persist Data
  useEffect(() => {
    localStorage.setItem('egx30-watchlist', JSON.stringify(watchlist));
  }, [watchlist]);

  useEffect(() => {
    localStorage.setItem('egx30-alerts', JSON.stringify(alerts));
  }, [alerts]);

  // Request Permissions
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Auto Refresh Loop
  useEffect(() => {
    if (autoRefresh) {
      handleGlobalRefresh(); // Initial call
      autoRefreshInterval.current = setInterval(handleGlobalRefresh, 60000); // Every 60s
    } else {
      if (autoRefreshInterval.current) clearInterval(autoRefreshInterval.current);
    }
    return () => {
      if (autoRefreshInterval.current) clearInterval(autoRefreshInterval.current);
    };
  }, [autoRefresh]);

  // --- HANDLERS ---

  const handleGlobalRefresh = async () => {
    if (watchlist.length === 0 && alerts.length === 0) return;
    setRefreshing(true);
    
    try {
      const watchlistSymbols = watchlist.map(w => w.symbol);
      const alertSymbols = alerts.filter(a => a.isActive).map(a => a.symbol);
      
      const uniqueSymbols = Array.from(new Set([...watchlistSymbols, ...alertSymbols]));

      if (uniqueSymbols.length === 0) {
        setRefreshing(false);
        return;
      }

      const updates = await updateWatchlistPrices(uniqueSymbols);
      
      // Update Watchlist
      setWatchlist(prev => prev.map(item => {
        const update = updates.find(u => u.symbol === item.symbol);
        return update ? update : item;
      }));

      checkAlerts(updates);

    } catch (err) {
      console.error("Global refresh failed", err);
    } finally {
      setRefreshing(false);
    }
  };

  const checkAlerts = (currentPrices: WatchlistItem[]) => {
    if (alerts.length === 0) return;

    const triggeredAlerts: { alert: PriceAlert; currentPrice: number }[] = [];
    
    const remainingAlerts = alerts.filter(alert => {
      if (!alert.isActive) return true;
      const item = currentPrices.find(p => p.symbol === alert.symbol);
      if (!item) return true;
      const currentPrice = parseFloat(item.price);
      if (isNaN(currentPrice)) return true;

      let triggered = false;
      if (alert.condition === 'above' && currentPrice >= alert.targetPrice) triggered = true;
      if (alert.condition === 'below' && currentPrice <= alert.targetPrice) triggered = true;

      if (triggered) {
        triggeredAlerts.push({ alert, currentPrice });
        return false;
      }
      return true;
    });

    if (triggeredAlerts.length > 0) {
      setAlerts(remainingAlerts);
      triggeredAlerts.forEach(({ alert, currentPrice }) => {
        // Construct Message
        let title = `EGX Alert: ${alert.symbol}`;
        let body = `${alert.symbol} reached ${currentPrice}`;
        
        if (alert.type === 'ENTRY') {
            title = `BUY SIGNAL: ${alert.symbol}`;
            body = `Price dropped to entry target: ${currentPrice}`;
        } else if (alert.type === 'EXIT') {
            title = `SELL SIGNAL: ${alert.symbol}`;
            body = `Price hit target: ${currentPrice}. Take profit!`;
        } else if (alert.type === 'STOP_LOSS') {
             title = `STOP LOSS: ${alert.symbol}`;
             body = `Price fell to stop level: ${currentPrice}`;
        }

        if (Notification.permission === 'granted') {
          new Notification(title, {
            body: body,
            icon: '/icon-192x192.png'
          });
        }
        setActiveToast({
          title: title,
          message: body
        });
        setTimeout(() => setActiveToast(null), 6000);
      });
    }
  };

  // Watchlist Actions
  const addToWatchlist = async (symbol: string) => {
    const upper = symbol.toUpperCase();
    if (watchlist.some(w => w.symbol === upper)) return;

    const newItem: WatchlistItem = {
      symbol: upper,
      price: '...',
      change: '...',
      lastUpdated: Date.now()
    };
    
    setWatchlist(prev => [newItem, ...prev]);
    const updates = await updateWatchlistPrices([upper]);
    if (updates.length > 0) {
      setWatchlist(prev => prev.map(item => 
        item.symbol === upper ? updates[0] : item
      ));
    }
  };

  const removeFromWatchlist = (symbol: string) => {
    setWatchlist(prev => prev.filter(w => w.symbol !== symbol));
  };

  // Alert Actions
  const addAlert = (symbol: string, price: number, condition: 'above' | 'below', type: AlertType = 'CUSTOM') => {
    const newAlert: PriceAlert = {
      id: Date.now().toString() + Math.random().toString(),
      symbol: symbol.toUpperCase(),
      targetPrice: price,
      condition,
      isActive: true,
      type
    };
    setAlerts(prev => [...prev, newAlert]);
    if (autoRefresh && !autoRefreshInterval.current) handleGlobalRefresh();
    
    // Small toast confirmation for adding
    setActiveToast({
        title: "Alert Set",
        message: `Tracking ${symbol} ${condition} ${price}`
    });
    setTimeout(() => setActiveToast(null), 2000);
  };

  const removeAlert = (id: string) => {
    setAlerts(prev => prev.filter(a => a.id !== id));
  };

  const handleViewScalpChart = (symbol: string) => {
    setSelectedScalpSymbol(symbol);
    // Scroll to top smoothly
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 font-sans selection:bg-blue-500/30 relative flex flex-col">
      <Header onOpenScreenshot={() => setIsScreenshotOpen(true)} />
      <HotPickBanner />

      {/* Toast */}
      {activeToast && (
        <div className="fixed top-24 right-4 z-[100] max-w-sm w-full bg-slate-800/90 backdrop-blur-md border border-blue-500/50 rounded-xl shadow-2xl p-4 flex items-start gap-4 animate-in slide-in-from-right fade-in duration-300">
          <div className="p-2 bg-blue-500/20 rounded-full shrink-0"><Bell className="w-5 h-5 text-blue-400" /></div>
          <div className="flex-1">
            <h4 className="font-bold text-white text-sm">{activeToast.title}</h4>
            <p className="text-slate-300 text-sm mt-1">{activeToast.message}</p>
          </div>
          <button onClick={() => setActiveToast(null)} className="text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Screenshot Modal Overlay */}
      {isScreenshotOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-900/95 backdrop-blur-sm overflow-y-auto">
          <div className="min-h-screen px-4 py-8 flex items-center justify-center">
             <div className="w-full max-w-5xl relative">
                <button 
                  onClick={() => setIsScreenshotOpen(false)} 
                  className="absolute -top-12 right-0 text-slate-400 hover:text-white flex items-center gap-2 transition-colors"
                >
                  Close Scanner <X className="w-6 h-6" />
                </button>
                <ImageAnalyzer />
             </div>
          </div>
        </div>
      )}
      
      {/* MAIN DASHBOARD LAYOUT */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 h-full">
          
          {/* LEFT COLUMN: ACTION CENTER (75%) */}
          <div className="xl:col-span-3 space-y-8">
            
            {/* TOP ROW: Analyzer + Optional Scalp Chart */}
            <section className="flex flex-col lg:flex-row gap-6 transition-all duration-500">
              {/* Symbol Analyzer - Shrinks if scalp chart is open */}
              <div className={clsx(
                "transition-all duration-500 ease-in-out",
                selectedScalpSymbol ? "w-full lg:w-1/2" : "w-full"
              )}>
                <SymbolAnalyzer 
                  watchlist={watchlist}
                  onAddToWatchlist={addToWatchlist}
                  alerts={alerts}
                  onAddAlert={addAlert}
                />
              </div>

              {/* Scalp Chart Viewer - Appears when selected */}
              {selectedScalpSymbol && (
                <div className="w-full lg:w-1/2 h-full min-h-[500px]">
                   <ScalpChartViewer 
                      symbol={selectedScalpSymbol} 
                      onClose={() => setSelectedScalpSymbol(null)} 
                   />
                </div>
              )}
            </section>

            {/* Section 2: Market Scanner */}
            <section className="bg-slate-800/30 border border-slate-700/50 rounded-2xl p-6">
              <MarketScanner 
                alerts={alerts}
                onAddAlert={addAlert} 
                onRemoveAlert={removeAlert}
                onRefresh={handleGlobalRefresh}
                isRefreshing={refreshing}
                onViewChart={handleViewScalpChart}
              />
            </section>
          </div>

          {/* RIGHT COLUMN: MONITORING STATION (25%) */}
          <aside className="xl:col-span-1 space-y-6 flex flex-col">
            
            {/* 1. Market Forecast */}
            <MarketForecast onRefresh={refreshing} />

            {/* 2. Watchlist & Alerts */}
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-4 backdrop-blur-sm sticky top-24">
               <div className="flex justify-between items-center mb-4">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setAutoRefresh(!autoRefresh)}
                      className={clsx(
                        "flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg transition-all border",
                        autoRefresh 
                            ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/50" 
                            : "bg-slate-800 text-slate-400 border-slate-700 hover:border-slate-600"
                      )}
                    >
                      {autoRefresh ? <PauseCircle className="w-3 h-3" /> : <PlayCircle className="w-3 h-3" />}
                      {autoRefresh ? "60s" : "Off"}
                    </button>
                    <button
                      onClick={handleGlobalRefresh}
                      disabled={refreshing}
                      className="text-slate-400 hover:text-blue-400 transition-colors"
                    >
                      <Zap className={clsx("w-4 h-4", refreshing && "animate-spin text-yellow-400")} />
                    </button>
                  </div>
               </div>

               <Watchlist 
                  items={watchlist} 
                  onRemove={removeFromWatchlist} 
                  onSelect={() => {}} 
                  onRefresh={handleGlobalRefresh} 
                  loading={refreshing}
               />

               <div className="border-t border-slate-700/50 my-4 pt-4">
                  <AlertManager 
                      alerts={alerts}
                      onAddAlert={addAlert}
                      onRemoveAlert={removeAlert}
                      availableSymbols={watchlist.map(w => w.symbol)}
                   />
               </div>
            </div>

          </aside>
        </div>
      </main>
      
      <ChatBot />

      <footer className="border-t border-slate-800 bg-slate-900 py-6 mt-auto">
         <div className="max-w-7xl mx-auto px-4 text-center text-slate-600 text-xs">
           <p>EGX Tr@dePro • Market data provided by Gemini 2.5 Flash & Google Search • Trading involves risk.</p>
           <p className="mt-2 text-slate-700 font-medium">Created and Developed by Amr Kamal</p>
         </div>
      </footer>
    </div>
  );
};

export default App;
