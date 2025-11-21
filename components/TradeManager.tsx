
import React, { useState } from 'react';
import { Trade } from '../types';
import { Briefcase, Plus, X, ChevronDown, ChevronUp } from 'lucide-react';
import clsx from 'clsx';

interface TradeManagerProps {
  trades: Trade[];
  onAddTrade: (trade: Omit<Trade, 'id' | 'status' | 'timestamp' | 'currentPrice'>) => void;
  onCloseTrade: (id: string) => void;
}

const TradeManager: React.FC<TradeManagerProps> = ({ trades, onAddTrade, onCloseTrade }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isAddMode, setIsAddMode] = useState(false);

  // Form State
  const [symbol, setSymbol] = useState('');
  const [type, setType] = useState<'BUY' | 'SELL'>('BUY');
  const [quantity, setQuantity] = useState('');
  const [entryPrice, setEntryPrice] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!symbol || !quantity || !entryPrice) return;

    onAddTrade({
      symbol: symbol.toUpperCase(),
      type,
      quantity: parseFloat(quantity),
      entryPrice: parseFloat(entryPrice)
    });

    // Reset form
    setSymbol('');
    setQuantity('');
    setEntryPrice('');
    setIsAddMode(false);
  };

  const calculatePL = (trade: Trade) => {
    if (!trade.currentPrice) return null;
    const diff = trade.currentPrice - trade.entryPrice;
    const totalPL = diff * trade.quantity;
    return trade.type === 'SELL' ? -totalPL : totalPL;
  };

  const totalPL = trades.reduce((acc, trade) => acc + (calculatePL(trade) || 0), 0);

  return (
    <div className="bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden mb-4">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-4 flex items-center justify-between hover:bg-slate-700/20 transition-colors text-left"
      >
        <div className="flex items-center gap-2 text-slate-300 font-bold uppercase tracking-wider text-sm">
           <Briefcase className="w-4 h-4 text-purple-400" />
           My Trades
           {trades.length > 0 && (
             <span className={clsx(
               "ml-2 text-[10px] font-mono font-bold px-2 py-0.5 rounded",
               totalPL >= 0 ? "text-emerald-400 bg-emerald-400/10" : "text-rose-400 bg-rose-400/10"
             )}>
               {totalPL >= 0 ? '+' : ''}{totalPL.toFixed(2)}
             </span>
           )}
        </div>
        <div className="text-slate-400 bg-slate-800/50 p-1 rounded-lg border border-slate-700/50">
           {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {isOpen && (
        <div className="px-4 pb-4 border-t border-slate-700/50 animate-in slide-in-from-top-2">
            
            {/* Add Trade Toggle */}
            <div className="flex justify-end mb-3 pt-2">
                <button 
                    onClick={() => setIsAddMode(!isAddMode)}
                    className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors"
                >
                    {isAddMode ? <><X className="w-3 h-3"/> Cancel</> : <><Plus className="w-3 h-3"/> Log Trade</>}
                </button>
            </div>

            {isAddMode && (
                <form onSubmit={handleSubmit} className="bg-slate-800 p-3 rounded-lg mb-4 border border-slate-700">
                <div className="grid grid-cols-2 gap-2 mb-2">
                    <input
                    type="text"
                    placeholder="Symbol"
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value)}
                    className="bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-xs text-white focus:border-blue-500 outline-none"
                    />
                    <select
                    value={type}
                    onChange={(e) => setType(e.target.value as 'BUY' | 'SELL')}
                    className="bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-xs text-white focus:border-blue-500 outline-none"
                    >
                    <option value="BUY">Long (Buy)</option>
                    <option value="SELL">Short (Sell)</option>
                    </select>
                </div>
                <div className="grid grid-cols-2 gap-2 mb-3">
                    <input
                    type="number"
                    placeholder="Qty"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-xs text-white focus:border-blue-500 outline-none"
                    />
                    <input
                    type="number"
                    step="0.01"
                    placeholder="Entry Price"
                    value={entryPrice}
                    onChange={(e) => setEntryPrice(e.target.value)}
                    className="bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-xs text-white focus:border-blue-500 outline-none"
                    />
                </div>
                <button 
                    type="submit" 
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-1.5 rounded text-xs font-bold transition-colors"
                >
                    Add Position
                </button>
                </form>
            )}

            {trades.length === 0 && !isAddMode ? (
                <div className="text-center py-6 text-slate-500 text-xs border border-dashed border-slate-700 rounded-lg">
                No active trades logged.
                </div>
            ) : (
                <div className="space-y-2">
                {trades.map((trade) => {
                    const pl = calculatePL(trade);
                    const isProfit = pl !== null && pl >= 0;
                    
                    return (
                    <div key={trade.id} className="bg-slate-800 border border-slate-700 rounded-lg p-3 relative group">
                        <div className="flex justify-between items-start mb-1">
                            <div className="flex items-center gap-2">
                            <span className={clsx(
                                "text-[10px] font-bold px-1.5 py-0.5 rounded uppercase",
                                trade.type === 'BUY' ? "bg-blue-500/20 text-blue-400" : "bg-purple-500/20 text-purple-400"
                            )}>
                                {trade.type}
                            </span>
                            <span className="font-bold text-white">{trade.symbol}</span>
                            </div>
                            <div className="text-right">
                            {pl !== null ? (
                                <div className={clsx("font-mono font-bold text-xs", isProfit ? "text-emerald-400" : "text-rose-400")}>
                                    {pl > 0 ? '+' : ''}{pl.toFixed(1)}
                                </div>
                            ) : (
                                <div className="text-slate-500 text-xs">...</div>
                            )}
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1 text-[10px] text-slate-400 mt-1.5 border-t border-slate-700/50 pt-1.5">
                            <div>
                                <span className="block text-slate-500">Entry</span>
                                <span className="font-mono text-slate-300">{trade.entryPrice.toFixed(2)}</span>
                            </div>
                            <div className="text-center">
                                <span className="block text-slate-500">Qty</span>
                                <span className="font-mono text-slate-300">{trade.quantity}</span>
                            </div>
                            <div className="text-right">
                                <span className="block text-slate-500">Current</span>
                                <span className="font-mono text-white">{trade.currentPrice ? trade.currentPrice.toFixed(2) : 'N/A'}</span>
                            </div>
                        </div>

                        <button 
                        onClick={() => onCloseTrade(trade.id)}
                        className="absolute -top-2 -right-2 bg-slate-700 text-slate-400 hover:bg-rose-500 hover:text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-all shadow-lg scale-75 hover:scale-100"
                        title="Close Trade"
                        >
                            <X className="w-3 h-3" />
                        </button>
                    </div>
                    );
                })}
                </div>
            )}
        </div>
      )}
    </div>
  );
};

export default TradeManager;
