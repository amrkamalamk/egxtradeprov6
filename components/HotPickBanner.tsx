
import React, { useState, useEffect } from 'react';
import { Flame, ArrowRight, X, TrendingUp, Loader2 } from 'lucide-react';
import { getHotStockPick } from '../services/geminiService';
import { HotPick } from '../types';

const HotPickBanner: React.FC = () => {
  const [pick, setPick] = useState<HotPick | null>(null);
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const fetchPick = async () => {
      try {
        const data = await getHotStockPick();
        setPick(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchPick();
  }, []);

  if (!visible || (!pick && !loading)) return null;

  return (
    <div className="bg-gradient-to-r from-emerald-800 to-teal-900 border-b border-emerald-600/50 shadow-lg relative overflow-hidden">
      {/* Animated sheen effect */}
      <div className="absolute top-0 -inset-full h-full w-1/2 z-5 block transform -skew-x-12 bg-gradient-to-r from-transparent to-white opacity-10 animate-shine" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        {loading ? (
           <div className="flex items-center justify-center gap-2 text-emerald-100 text-sm">
             <Loader2 className="w-4 h-4 animate-spin" />
             <span>AI is scanning EGX30 for a Hot Pick...</span>
           </div>
        ) : pick ? (
          <div className="flex flex-col md:flex-row items-center justify-between gap-3 md:gap-8 text-sm">
             <div className="flex items-center gap-3">
                <div className="p-1.5 bg-emerald-500 text-white rounded-full animate-pulse">
                   <Flame className="w-4 h-4" />
                </div>
                <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-3">
                   <span className="font-bold text-white text-lg tracking-wide">{pick.symbol}</span>
                   <span className="text-emerald-200 font-medium">Buy Recommendation</span>
                </div>
             </div>

             <div className="flex flex-wrap justify-center items-center gap-4 md:gap-8">
                <div className="flex flex-col items-center md:items-start">
                   <span className="text-[10px] uppercase text-emerald-300 font-semibold">Entry Zone</span>
                   <span className="text-white font-mono font-bold">{pick.entry}</span>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-400 hidden md:block" />
                <div className="flex flex-col items-center md:items-start">
                   <span className="text-[10px] uppercase text-blue-300 font-semibold">Target</span>
                   <span className="text-white font-mono font-bold">{pick.target}</span>
                </div>
                
                <div className="hidden lg:block w-px h-8 bg-emerald-600/50 mx-2"></div>
                <span className="text-emerald-100 italic hidden lg:block max-w-xs truncate">
                   "{pick.reason}"
                </span>
             </div>

             <button 
               onClick={() => setVisible(false)}
               className="absolute top-2 right-2 md:relative md:top-auto md:right-auto p-1 text-emerald-300 hover:text-white transition-colors"
             >
               <X className="w-4 h-4" />
             </button>
          </div>
        ) : null}
      </div>
      <style>{`
        @keyframes shine {
            100% {
                left: 125%;
            }
        }
        .animate-shine {
            animation: shine 3s infinite;
        }
      `}</style>
    </div>
  );
};

export default HotPickBanner;
