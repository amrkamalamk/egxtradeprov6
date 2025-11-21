
import React, { useState, useRef } from 'react';
import { Upload, Image as ImageIcon, X, Loader2, Wallet, MessageCircle, Send, User, Bot } from 'lucide-react';
import { analyzeChartImage, replyToChartAnalysis } from '../services/geminiService';
import AnalysisResult from './AnalysisResult';
import { AnalysisResultData, ChatMessage } from '../types';
import clsx from 'clsx';

const ImageAnalyzer: React.FC = () => {
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResultData | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Portfolio Context State
  const [buyPrice, setBuyPrice] = useState('');
  const [quantity, setQuantity] = useState('');

  // Local Chat State for Image
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
        setResult(null);
        setError(null);
        setChatMessages([]); // Reset chat on new image
      };
      reader.readAsDataURL(file);
    } else {
      setError("Please upload a valid image file.");
    }
  };

  const handleAnalyze = async () => {
    if (!image) return;
    setLoading(true);
    setError(null);
    setChatMessages([]); // Reset chat

    try {
      const data = await analyzeChartImage(image, buyPrice, quantity);
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !image || !result) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: chatInput,
      timestamp: Date.now()
    };

    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);
    
    // Scroll slightly to show input
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);

    try {
      const responseText = await replyToChartAnalysis(
        image,
        result.text,
        chatMessages, 
        userMsg.text
      );

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: responseText,
        timestamp: Date.now()
      };
      setChatMessages(prev => [...prev, botMsg]);
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: Date.now().toString(),
        role: 'model',
        text: "Sorry, I couldn't process that follow-up question.",
        timestamp: Date.now()
      };
      setChatMessages(prev => [...prev, errorMsg]);
    } finally {
      setChatLoading(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  };

  const handleClear = () => {
    setImage(null);
    setResult(null);
    setError(null);
    setBuyPrice('');
    setQuantity('');
    setChatMessages([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-bold text-white mb-2">Chart Analysis</h2>
        <p className="text-slate-400">Upload a screenshot of an EGX30 stock chart for instant AI technical analysis.</p>
      </div>

      {!image ? (
        <div 
          className="border-2 border-dashed border-slate-700 rounded-2xl p-12 flex flex-col items-center justify-center bg-slate-800/30 hover:bg-slate-800/50 transition-all cursor-pointer group"
          onClick={() => fileInputRef.current?.click()}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept="image/*"
            onChange={handleFileChange}
          />
          <div className="w-16 h-16 bg-slate-700 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
            <Upload className="w-8 h-8 text-blue-400" />
          </div>
          <h3 className="text-xl font-medium text-white mb-2">Drop your screenshot here</h3>
          <p className="text-slate-400 text-sm">or click to browse</p>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700 relative">
            <button 
              onClick={handleClear}
              className="absolute top-4 right-4 p-2 bg-slate-900/80 hover:bg-rose-500 text-white rounded-full transition-colors z-10"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="relative h-64 md:h-96 w-full rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center">
               <img src={image} alt="Chart Analysis" className="max-w-full max-h-full object-contain" />
            </div>
            
            {/* Portfolio Context Section */}
            <div className="mt-6 p-4 bg-slate-900/50 rounded-xl border border-slate-700/50">
              <div className="flex items-center gap-2 mb-3 text-slate-300 text-sm font-semibold uppercase tracking-wider">
                <Wallet className="w-4 h-4 text-blue-400" />
                My Position Details (Optional)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Avg Buy Price</label>
                  <input
                    type="number"
                    value={buyPrice}
                    onChange={(e) => setBuyPrice(e.target.value)}
                    placeholder="e.g. 52.50"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Quantity</label>
                  <input
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="e.g. 1000"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Enter your details to get specific advice on whether to hold, sell, or buy more based on this chart.
              </p>
            </div>

            <div className="mt-6 flex justify-center">
              <button
                onClick={handleAnalyze}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-lg font-semibold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-600/20 w-full md:w-auto justify-center"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImageIcon className="w-5 h-5" />}
                {loading ? "Analyzing Chart & Position..." : "Analyze Chart"}
              </button>
            </div>
          </div>

          {error && (
             <div className="p-4 bg-rose-900/20 border border-rose-900/50 rounded-lg text-rose-200 text-center">
               {error}
             </div>
          )}

          {result && (
            <>
              <AnalysisResult result={result} />
              
              {/* Chart Chat Section */}
              <div className="mt-8 bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden animate-in fade-in slide-in-from-bottom-4">
                <div className="p-4 border-b border-slate-700/50 bg-slate-800 flex items-center gap-2">
                   <MessageCircle className="w-5 h-5 text-blue-400" />
                   <h3 className="font-semibold text-white">Ask about this Chart</h3>
                </div>
                
                <div className="p-4 space-y-4 max-h-[400px] overflow-y-auto bg-slate-900/50 min-h-[200px]">
                   {chatMessages.length === 0 && (
                      <div className="text-center text-slate-500 py-8 text-sm">
                         Have specific questions? Ask the AI to verify a pattern, check support levels, or clarify the verdict.
                      </div>
                   )}
                   
                   {chatMessages.map((msg) => (
                      <div 
                        key={msg.id} 
                        className={clsx(
                          "flex gap-3 max-w-[90%]",
                          msg.role === 'user' ? "ml-auto flex-row-reverse" : ""
                        )}
                      >
                        <div className={clsx(
                          "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0",
                          msg.role === 'user' ? "bg-slate-700" : "bg-blue-600/20"
                        )}>
                          {msg.role === 'user' ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-blue-400" />}
                        </div>
                        <div className={clsx(
                          "p-3 rounded-2xl text-sm leading-relaxed",
                          msg.role === 'user' 
                            ? "bg-blue-600 text-white rounded-tr-none" 
                            : "bg-slate-800 text-slate-200 rounded-tl-none border border-slate-700"
                        )}>
                          {msg.text}
                        </div>
                      </div>
                   ))}

                   {chatLoading && (
                      <div className="flex gap-3">
                        <div className="w-8 h-8 bg-blue-600/20 rounded-full flex items-center justify-center">
                          <Bot className="w-4 h-4 text-blue-400" />
                        </div>
                        <div className="bg-slate-800 p-3 rounded-2xl rounded-tl-none border border-slate-700 flex items-center gap-1">
                          <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                          <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                          <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                        </div>
                      </div>
                   )}
                   <div ref={chatEndRef} />
                </div>

                <form onSubmit={handleSendChat} className="p-4 bg-slate-800 border-t border-slate-700">
                  <div className="relative">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="e.g., Is that a double top pattern?"
                      className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl pl-4 pr-12 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-slate-500"
                    />
                    <button 
                      type="submit"
                      disabled={!chatInput.trim() || chatLoading}
                      className="absolute right-2 top-2 p-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-500 disabled:opacity-50 disabled:hover:bg-blue-600 transition-colors"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default ImageAnalyzer;
