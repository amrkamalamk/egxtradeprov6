
import React, { useState, useEffect } from 'react';
import { TrendingUp, Download, Camera, Menu } from 'lucide-react';

interface HeaderProps {
  onOpenScreenshot: () => void;
}

const Header: React.FC<HeaderProps> = ({ onOpenScreenshot }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsInstallable(false);
    }
  };

  return (
    <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md sticky top-0 z-50 shadow-sm">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20">
              <TrendingUp className="text-white w-6 h-6" />
            </div>
            <div className="hidden md:block">
              <h1 className="text-xl font-bold text-white tracking-tight">EGX <span className="text-blue-500">Tr@dePro</span></h1>
              <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider -mt-1">AI Trading Assistant</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
             <button 
               onClick={onOpenScreenshot}
               className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-lg shadow-blue-600/20 transition-all hover:scale-105 active:scale-95"
             >
               <Camera className="w-4 h-4" />
               <span className="hidden sm:inline">Analyze Screenshot</span>
               <span className="sm:hidden">Scan</span>
             </button>

             {isInstallable && (
               <button 
                 onClick={handleInstallClick}
                 className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-blue-400 px-3 py-2 rounded-lg text-xs font-medium border border-slate-700 transition-colors"
               >
                 <Download className="w-4 h-4" />
                 <span className="hidden sm:inline">Install</span>
               </button>
             )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
