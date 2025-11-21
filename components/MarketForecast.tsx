
import React, { useState, useEffect } from 'react';
import { Activity, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { predictIndexForecast } from '../services/geminiService';
import AnalysisResult from './AnalysisResult';
import { AnalysisResultData } from '../types';
import clsx from 'clsx';

interface MarketForecastProps {
  onRefresh?: boolean; // Trigger to re-fetch
}

const MarketForecast: React.FC<MarketForecastProps> = ({ onRefresh }) => {
  const [data, setData] = useState<AnalysisResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false); // Default collapsed

  const fetchData = async () => {
    setLoading(true);
    try {
      const result = await predictIndexForecast();
      setData(result);
    } catch (e) {
      console.error("Forecast error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [onRefresh]);

  return (
    <div className="bg-gradient-to-br from-slate-800/80 to-slate-900/80 border border-slate-700/50 rounded-2xl shadow-lg backdrop-blur-sm overflow-hidden transition-all">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-4 flex items-center justify-between hover:bg-slate-700/30 transition-colors text-left"
      >
        <div className="flex items-center gap-2 text-amber-400 font-bold uppercase tracking-wider text-sm">
           <Activity className="w-4 h-4" /> 
           Market Forecast
           {loading && !isOpen && (
              <span className="ml-2 text-[10px] flex items-center gap-1 text-slate-500 font-normal">
                 <Loader2 className="w-3 h-3 animate-spin" />
              </span>
           )}
        </div>
        <div className="text-slate-400 bg-slate-800/50 p-1 rounded-lg border border-slate-700/50">
           {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {isOpen && (
        <div className="px-4 pb-4 border-t border-slate-700/50 animate-in slide-in-from-top-2">
           {loading ? (
             <div className="py-8 flex flex-col items-center justify-center text-slate-500 gap-2">
               <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
               <span className="text-xs">Analyzing Market Sentiment...</span>
             </div>
           ) : data ? (
             <div className="mt-4">
                <AnalysisResult result={data} />
             </div>
           ) : (
             <div className="text-center text-slate-500 py-6 text-sm">
                Forecast data unavailable.
             </div>
           )}
        </div>
      )}
    </div>
  );
};

export default MarketForecast;
