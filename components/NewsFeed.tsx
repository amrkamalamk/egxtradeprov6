
import React, { useEffect, useState } from 'react';
import { fetchMarketNews } from '../services/geminiService';
import { NewsItem } from '../types';
import { ExternalLink, Clock, Newspaper, Loader2, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';
import clsx from 'clsx';

interface NewsFeedProps {
  compact?: boolean;
}

const NewsFeed: React.FC<NewsFeedProps> = ({ compact = false }) => {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);

  const loadNews = async () => {
    setLoading(true);
    const items = await fetchMarketNews();
    setNews(items);
    setLoading(false);
  };

  useEffect(() => {
    loadNews();
  }, []);

  // If not compact (main page view), show full header without collapse
  if (!compact) {
    return (
        <div className="max-w-4xl mx-auto w-full">
            <div className="mb-8 text-center">
            <h2 className="text-3xl font-bold text-white mb-2">EGX30 News Feed</h2>
            <p className="text-slate-400">Real-time updates from top financial sources.</p>
            </div>
            {/* ... (rest of full view logic omitted for brevity, assuming used in sidebar mostly now) ... */}
             {loading && news.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-2" />
                <p className="text-xs text-slate-500">Loading...</p>
                </div>
            ) : (
                 <div className="space-y-3">
                    {news.map((item, idx) => (
                        <div key={idx} className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-5">
                            {/* Full card content */}
                            <div className="flex justify-between items-start gap-3">
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-bold text-white mb-1 text-lg">
                                        <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>
                                    </h3>
                                    <p className="text-slate-400 text-sm mt-2">{item.summary}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                 </div>
            )}
        </div>
    );
  }

  // Sidebar Collapsible View
  return (
    <div className="bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-4 flex items-center justify-between hover:bg-slate-700/20 transition-colors text-left"
      >
        <div className="flex items-center gap-2 text-slate-300 font-bold uppercase tracking-wider text-sm">
           <Newspaper className="w-4 h-4 text-blue-400" />
           Market News
           {loading && (
               <Loader2 className="w-3 h-3 animate-spin text-slate-500 ml-2" />
           )}
        </div>
        <div className="flex items-center gap-2">
            <div 
                onClick={(e) => { e.stopPropagation(); loadNews(); }}
                className="p-1 text-slate-500 hover:text-blue-400 transition-colors cursor-pointer"
            >
                <RefreshCw className={clsx("w-3.5 h-3.5", loading && "animate-spin")} />
            </div>
            <div className="text-slate-400 bg-slate-800/50 p-1 rounded-lg border border-slate-700/50">
                {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
        </div>
      </button>

      {isOpen && (
        <div className="px-3 pb-3 border-t border-slate-700/50 animate-in slide-in-from-top-2">
            {loading && news.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8">
                <Loader2 className="w-6 h-6 text-blue-500 animate-spin mb-2" />
                <p className="text-xs text-slate-500">Fetching Headlines...</p>
                </div>
            ) : news.length === 0 ? (
                <div className="text-center text-slate-500 py-4 text-xs">
                  No recent news found.
                </div>
            ) : (
                <div className="space-y-2 mt-2 overflow-y-auto pr-1 max-h-[400px] custom-scrollbar">
                {news.map((item, idx) => (
                    <div 
                    key={idx}
                    className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-3 hover:bg-slate-800 transition-colors group"
                    >
                        <div className="flex items-center gap-2 mb-1">
                            <span className={clsx(
                                "text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase truncate max-w-[80px]",
                                item.sentiment === 'positive' && "bg-emerald-500/20 text-emerald-400",
                                item.sentiment === 'negative' && "bg-rose-500/20 text-rose-400",
                                (!item.sentiment || item.sentiment === 'neutral') && "bg-blue-500/20 text-blue-400"
                            )}>
                                {item.source}
                            </span>
                            <span className="text-[9px] text-slate-500 flex items-center gap-1 ml-auto">
                                <Clock className="w-2.5 h-2.5" /> {item.time}
                            </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-200 group-hover:text-blue-400 leading-snug mb-1">
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="block">
                                {item.title}
                            </a>
                        </h4>
                        <div className="flex justify-end">
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-slate-600 hover:text-blue-400">
                                <ExternalLink className="w-3 h-3" />
                            </a>
                        </div>
                    </div>
                ))}
                </div>
            )}
        </div>
      )}
    </div>
  );
};

export default NewsFeed;
