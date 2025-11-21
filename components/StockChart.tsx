
import React, { useEffect, useRef, useState } from 'react';
import { createChart, ColorType, CrosshairMode, LineStyle, IChartApi, MouseEventParams } from 'lightweight-charts';
import { CandleData } from '../types';
import clsx from 'clsx';
import { Activity, Maximize2 } from 'lucide-react';

interface StockChartProps {
  data: CandleData[];
}

const StockChart: React.FC<StockChartProps> = ({ data }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  
  const [showMA9, setShowMA9] = useState(true);
  const [showMA20, setShowMA20] = useState(false);
  const [showMA200, setShowMA200] = useState(false);
  const [showVWAP, setShowVWAP] = useState(false);
  const [showSignals, setShowSignals] = useState(false);
  const [showMACD, setShowMACD] = useState(false);

  // Helper to parse AI time string to timestamp
  const processData = (rawData: CandleData[]) => {
    if (!rawData || rawData.length === 0) return [];
    
    // Helper to convert "HH:MM" to unix timestamp for today
    const getTodayTimestamp = (timeStr: string) => {
      const today = new Date();
      const [hours, minutes] = timeStr.split(':').map(Number);
      today.setHours(hours, minutes, 0, 0);
      return Math.floor(today.getTime() / 1000) as any; // Lightweight charts likes seconds
    };

    return rawData.map(d => {
      let time: any = d.time;
      // Check if simple time string "10:30"
      if (typeof d.time === 'string' && d.time.includes(':') && !d.time.includes('-')) {
         time = getTodayTimestamp(d.time);
      } 
      // Check if date string "2023-10-25"
      else if (typeof d.time === 'string' && d.time.includes('-')) {
         // Lightweight charts accepts 'yyyy-mm-dd' string directly for Daily bars
         time = d.time; 
      }

      return {
        time: time,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
        volume: d.volume
      };
    }).sort((a, b) => {
       // Sort just in case, mostly for intraday timestamps
       if (typeof a.time === 'number' && typeof b.time === 'number') return a.time - b.time;
       return 0;
    });
  };

  // Calculate EMA
  const calculateEMA = (data: any[], period: number) => {
    const k = 2 / (period + 1);
    let emaArray = [];
    
    if (data.length > 0) {
        let ema = data[0].close;
        for (let i = 0; i < data.length; i++) {
            if (i === 0) {
                emaArray.push({ time: data[i].time, value: data[i].close });
            } else {
                ema = (data[i].close * k) + (ema * (1 - k));
                emaArray.push({ time: data[i].time, value: ema });
            }
        }
    }
    return emaArray;
  };

  // Calculate MACD (12, 26, 9)
  const calculateMACD = (data: any[]) => {
    const ema12 = calculateEMA(data, 12);
    const ema26 = calculateEMA(data, 26);
    const macdLine = [];
    
    // EMA arrays are aligned with data index
    for (let i = 0; i < data.length; i++) {
      const val12 = ema12[i]?.value || 0;
      const val26 = ema26[i]?.value || 0;
      macdLine.push({ time: data[i].time, value: val12 - val26 });
    }

    // Signal Line is EMA(9) of MACD Line
    const k = 2 / (9 + 1);
    const signalLine = [];
    const histogram = [];
    
    if (macdLine.length > 0) {
        let signal = macdLine[0].value;

        for (let i = 0; i < macdLine.length; i++) {
            if (i === 0) {
                signalLine.push({ time: macdLine[i].time, value: signal });
            } else {
                signal = (macdLine[i].value * k) + (signal * (1 - k));
                signalLine.push({ time: macdLine[i].time, value: signal });
            }
            
            const histValue = macdLine[i].value - signal;
            histogram.push({ 
                time: macdLine[i].time, 
                value: histValue,
                color: histValue >= 0 ? '#22c55e' : '#ef4444'
            });
        }
    }

    return { macdLine, signalLine, histogram };
  };

  // Indicator Calculation Logic (Adapted for simple arrays)
  const calculateLineData = (processedData: any[], type: 'ma9' | 'ma20' | 'ma200' | 'vwap') => {
    let cumTPV = 0;
    let cumVol = 0;
    const result: { time: any, value: number }[] = [];

    for (let i = 0; i < processedData.length; i++) {
      const item = processedData[i];
      
      if (type === 'vwap') {
        if (item.volume) {
          const tp = (item.high + item.low + item.close) / 3;
          cumTPV += tp * item.volume;
          cumVol += item.volume;
          result.push({ time: item.time, value: cumTPV / cumVol });
        }
      } else {
        // SMA
        const period = type === 'ma9' ? 9 : type === 'ma20' ? 20 : 200;
        if (i >= period - 1) {
           const slice = processedData.slice(i - period + 1, i + 1);
           const sum = slice.reduce((acc, curr) => acc + curr.close, 0);
           result.push({ time: item.time, value: sum / period });
        }
      }
    }
    return result;
  };

  // Calculate Signals (MA Crossovers)
  const calculateSignals = (processedData: any[], ma9: any[], ma20: any[]) => {
     const signals: { time: any, position: 'aboveBar' | 'belowBar', color: string, shape: 'arrowUp' | 'arrowDown', text: string }[] = [];
     
     for (let i = 1; i < ma9.length; i++) {
        const currMA9 = ma9[i];
        const prevMA9 = ma9[i-1];
        
        // Find corresponding MA20
        const currMA20 = ma20.find(d => d.time === currMA9.time);
        const prevMA20 = ma20.find(d => d.time === prevMA9.time);
        
        if (currMA20 && prevMA20) {
           // Golden Cross (MA9 crosses above MA20)
           if (prevMA9.value <= prevMA20.value && currMA9.value > currMA20.value) {
              signals.push({
                 time: currMA9.time,
                 position: 'belowBar',
                 color: '#10b981',
                 shape: 'arrowUp',
                 text: 'BUY'
              });
           }
           // Death Cross (MA9 crosses below MA20)
           else if (prevMA9.value >= prevMA20.value && currMA9.value < currMA20.value) {
              signals.push({
                 time: currMA9.time,
                 position: 'aboveBar',
                 color: '#f43f5e',
                 shape: 'arrowDown',
                 text: 'SELL'
              });
           }
        }
     }
     return signals;
  }

  useEffect(() => {
    if (!chartContainerRef.current || data.length === 0) return;

    const processed = processData(data);
    const ma9Data = calculateLineData(processed, 'ma9');
    const ma20Data = calculateLineData(processed, 'ma20');
    const ma200Data = calculateLineData(processed, 'ma200');
    const vwapData = calculateLineData(processed, 'vwap');
    const signalData = calculateSignals(processed, ma9Data, ma20Data);
    const macdData = calculateMACD(processed);

    // Initialize Chart
    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#0f172a' }, // Slate 900
        textColor: '#94a3b8', // Slate 400
      },
      grid: {
        vertLines: { color: '#1e293b' }, // Slate 800
        horzLines: { color: '#1e293b' },
      },
      width: chartContainerRef.current.clientWidth,
      height: 400,
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderColor: '#334155',
      },
      rightPriceScale: {
        borderColor: '#334155',
        visible: true,
      },
      leftPriceScale: {
        borderColor: '#334155',
        visible: showMACD, // Only show left axis if MACD is on
        scaleMargins: {
            top: 0.8,
            bottom: 0,
        },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          width: 1,
          color: '#475569',
          style: LineStyle.Dashed,
        },
        horzLine: {
          width: 1,
          color: '#475569',
          style: LineStyle.Dashed,
        },
      },
    });

    // Add Candlestick Series
    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#10b981', // Emerald 500
      downColor: '#f43f5e', // Rose 500
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#f43f5e',
    });
    candlestickSeries.setData(processed);

    // Add Volume Series (Histogram)
    const volumeSeries = chart.addHistogramSeries({
      color: '#3b82f6', // Blue 500
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: '', // Overlay mode
    });
    volumeSeries.priceScale().applyOptions({
        scaleMargins: {
            top: 0.8, 
            bottom: 0,
        },
    });
    
    const volumeData = processed.map(d => ({
        time: d.time,
        value: d.volume || 0,
        color: (d.close >= d.open) ? 'rgba(16, 185, 129, 0.3)' : 'rgba(244, 63, 94, 0.3)'
    }));
    volumeSeries.setData(volumeData);

    // Add Indicators
    if (showMA9) {
      const lineSeries = chart.addLineSeries({ color: '#3b82f6', lineWidth: 2, title: 'MA 9' });
      lineSeries.setData(ma9Data);
    }
    if (showMA20) {
      const lineSeries = chart.addLineSeries({ color: '#f59e0b', lineWidth: 2, title: 'MA 20' });
      lineSeries.setData(ma20Data);
    }
    if (showMA200) {
      const lineSeries = chart.addLineSeries({ color: '#8b5cf6', lineWidth: 2, title: 'MA 200' });
      lineSeries.setData(ma200Data);
    }
    if (showVWAP) {
      const lineSeries = chart.addLineSeries({ color: '#ec4899', lineWidth: 2, lineStyle: LineStyle.Dashed, title: 'VWAP' });
      lineSeries.setData(vwapData);
    }

    // Add MACD
    if (showMACD) {
       // Plot MACD on Left Axis to avoid squashing price
       const macdSeries = chart.addLineSeries({ 
           color: '#3b82f6', 
           lineWidth: 1, 
           priceScaleId: 'left',
           title: 'MACD'
       });
       macdSeries.setData(macdData.macdLine);

       const signalSeries = chart.addLineSeries({ 
           color: '#f97316', 
           lineWidth: 1, 
           priceScaleId: 'left',
           title: 'Signal'
       });
       signalSeries.setData(macdData.signalLine);
       
       const histogramSeries = chart.addHistogramSeries({
           priceScaleId: 'left',
           title: 'Hist'
       });
       histogramSeries.setData(macdData.histogram);
    }

    // Add Signals
    if (showSignals) {
        candlestickSeries.setMarkers(signalData as any);
    }

    // --- REFINED TOOLTIP LOGIC ---
    chart.subscribeCrosshairMove((param: MouseEventParams) => {
        if (
            param.point === undefined ||
            !param.time ||
            param.point.x < 0 ||
            param.point.x > chartContainerRef.current!.clientWidth ||
            param.point.y < 0 ||
            param.point.y > chartContainerRef.current!.clientHeight
        ) {
            if (tooltipRef.current) {
                tooltipRef.current.style.display = 'none';
            }
        } else {
            if (tooltipRef.current && chartContainerRef.current) {
                tooltipRef.current.style.display = 'block';
                
                const data = param.seriesData.get(candlestickSeries) as any;
                const volData = param.seriesData.get(volumeSeries) as any;
                
                if (data) {
                    const containerWidth = chartContainerRef.current.clientWidth;
                    const containerHeight = chartContainerRef.current.clientHeight;
                    const tooltipWidth = 180; // Estimated width
                    const tooltipHeight = 140; // Estimated height
                    const margin = 16;

                    let left = param.point.x + margin;
                    let top = param.point.y + margin;
                    
                    // Smart Flipping Logic
                    if (left + tooltipWidth > containerWidth) {
                        left = param.point.x - tooltipWidth - margin;
                    }
                    if (top + tooltipHeight > containerHeight) {
                        top = param.point.y - tooltipHeight - margin;
                    }

                    left = Math.max(margin, left);
                    top = Math.max(margin, top);

                    tooltipRef.current.style.left = `${left}px`;
                    tooltipRef.current.style.top = `${top}px`;
                    
                    const volumeVal = volData ? (volData.value >= 1000000 ? (volData.value/1000000).toFixed(2) + 'M' : (volData.value >= 1000 ? (volData.value/1000).toFixed(2) + 'K' : volData.value)) : 'N/A';
                    const isGreen = data.close >= data.open;
                    const color = isGreen ? '#34d399' : '#f43f5e'; // Emerald-400 or Rose-500
                    const percentChange = ((data.close - data.open) / data.open) * 100;
                    
                    // Format Date
                    let dateStr = '';
                    if (typeof data.time === 'number') {
                        const d = new Date(data.time * 1000);
                        dateStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    } else {
                        dateStr = String(data.time);
                    }

                    tooltipRef.current.innerHTML = `
                        <div class="flex flex-col gap-2">
                            <div class="flex items-center justify-between border-b border-slate-700 pb-1 mb-1">
                                <span class="text-slate-300 font-bold text-sm">${dateStr}</span>
                                <span class="text-xs font-mono font-bold" style="color: ${color}">
                                    ${percentChange > 0 ? '+' : ''}${percentChange.toFixed(2)}%
                                </span>
                            </div>
                            <div class="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono">
                                <span class="text-slate-500">Open</span>
                                <span class="text-slate-200 text-right">${data.open.toFixed(2)}</span>
                                
                                <span class="text-slate-500">High</span>
                                <span class="text-emerald-400 text-right">${data.high.toFixed(2)}</span>
                                
                                <span class="text-slate-500">Low</span>
                                <span class="text-rose-400 text-right">${data.low.toFixed(2)}</span>
                                
                                <span class="text-slate-500">Close</span>
                                <span class="text-right font-bold" style="color: ${color}">${data.close.toFixed(2)}</span>
                            </div>
                            <div class="flex items-center justify-between pt-1 border-t border-slate-700/50">
                                <span class="text-[10px] text-slate-500 uppercase tracking-wider">Vol</span>
                                <span class="text-blue-400 font-mono text-xs font-bold">${volumeVal}</span>
                            </div>
                        </div>
                    `;
                }
            }
        }
    });

    chart.timeScale().fitContent();
    chartRef.current = chart;

    const handleResize = () => {
      if (chartContainerRef.current) {
        chart.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [data, showMA9, showMA20, showMA200, showVWAP, showSignals, showMACD]);

  const ToggleButton = ({ label, color, active, onClick }: any) => (
    <button
      onClick={onClick}
      className={clsx(
        "text-[10px] px-2 py-1 rounded-md border transition-all flex items-center gap-1.5",
        active 
          ? "bg-slate-800 text-white border-slate-600" 
          : "bg-transparent text-slate-500 border-transparent hover:bg-slate-800/50"
      )}
    >
      <div className={clsx("w-2 h-2 rounded-full", active ? "opacity-100" : "opacity-30")} style={{ backgroundColor: color }}></div>
      {label}
    </button>
  );

  return (
    <div className="w-full bg-slate-900/50 rounded-xl p-4 border border-slate-700/50 relative">
      <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
        <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <Activity className="w-4 h-4" />
          Pro Chart
        </h3>
        
        <div className="flex flex-wrap items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
          <ToggleButton label="MA 9" color="#3b82f6" active={showMA9} onClick={() => setShowMA9(!showMA9)} />
          <ToggleButton label="MA 20" color="#f59e0b" active={showMA20} onClick={() => setShowMA20(!showMA20)} />
          <ToggleButton label="MA 200" color="#8b5cf6" active={showMA200} onClick={() => setShowMA200(!showMA200)} />
          <ToggleButton label="VWAP" color="#ec4899" active={showVWAP} onClick={() => setShowVWAP(!showVWAP)} />
          <ToggleButton label="MACD" color="#22c55e" active={showMACD} onClick={() => setShowMACD(!showMACD)} />
          <button
             onClick={() => setShowSignals(!showSignals)}
             className={clsx(
               "text-[10px] px-2 py-1 rounded-md border transition-all ml-1",
               showSignals ? "bg-blue-600/20 text-blue-400 border-blue-600/50" : "text-slate-500 border-transparent hover:bg-slate-800"
             )}
          >
             Signals
          </button>
        </div>
      </div>

      <div ref={chartContainerRef} className="w-full h-[400px] relative group cursor-crosshair" />
      
      {/* Tooltip Element */}
      <div 
        ref={tooltipRef}
        className="absolute hidden bg-slate-800/95 border border-slate-600/50 rounded-lg p-3 shadow-2xl z-50 pointer-events-none backdrop-blur-md min-w-[180px] select-none transition-opacity duration-75"
        style={{ top: 0, left: 0 }}
      >
        {/* Content injected by JS */}
      </div>

      <div className="mt-2 flex justify-between items-center text-[10px] text-slate-500">
         <span>TradingView Lightweight Charts™</span>
         <span className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
           <Maximize2 className="w-3 h-3" /> Double-tap to fit
         </span>
      </div>
    </div>
  );
};

export default StockChart;
