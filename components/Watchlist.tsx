
import React from 'react';
import { WatchlistItem } from '../types';
import { Trash2, TrendingUp, TrendingDown, RefreshCw, ExternalLink } from 'lucide-react';
import clsx from 'clsx';

interface WatchlistProps {
  items: WatchlistItem[];
  onRemove: (symbol: string) => void;
  onSelect: (symbol: string) => void;
  onRefresh: () => void;
  loading: boolean;
}

const Watchlist: React.FC<WatchlistProps> = ({ items, onRemove, onSelect, onRefresh, loading }) => {
  if (items.length === 0) return null;

  return (
    <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-4 mb-8 animate-in fade-in slide-in-from-top-2 duration-300">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-blue-400" />
          Your Watchlist
        </h3>
        <button 
          onClick={onRefresh}
          disabled={loading}
          className="text-xs flex items-center gap-1.5 text-blue-400 hover:text-blue-300 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={clsx("w-3.5 h-3.5", loading && "animate-spin")} />
          Refresh Prices
        </button>
      </div>
      
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {items.map((item) => {
          const isPositive = item.change.startsWith('+');
          const isNegative = item.change.startsWith('-');
          const isNeutral = !isPositive && !isNegative;

          return (
            <div 
              key={item.symbol}
              className="bg-slate-800 border border-slate-700 rounded-lg p-3 relative group hover:border-slate-600 transition-all"
            >
              <div 
                className="cursor-pointer"
                onClick={() => onSelect(item.symbol)}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="font-bold text-white text-lg">{item.symbol}</span>
                  <ExternalLink className="w-3 h-3 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="flex items-baseline gap-2">
                   <span className="text-slate-300 font-medium text-sm">{item.price}</span>
                   <span className={clsx(
                     "text-xs font-bold px-1.5 py-0.5 rounded",
                     isPositive && "text-emerald-400 bg-emerald-400/10",
                     isNegative && "text-rose-400 bg-rose-400/10",
                     isNeutral && "text-slate-400 bg-slate-400/10"
                   )}>
                     {item.change}
                   </span>
                </div>
              </div>
              
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(item.symbol);
                }}
                className="absolute top-2 right-2 p-1 text-slate-600 hover:text-rose-400 rounded-full hover:bg-slate-700/50 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                title="Remove from watchlist"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Watchlist;
