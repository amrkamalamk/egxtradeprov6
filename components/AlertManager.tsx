
import React, { useState } from 'react';
import { PriceAlert, AlertType } from '../types';
import { Bell, BellRing, Plus, Trash2, X } from 'lucide-react';
import clsx from 'clsx';

interface AlertManagerProps {
  alerts: PriceAlert[];
  onAddAlert: (symbol: string, price: number, condition: 'above' | 'below', type: AlertType) => void;
  onRemoveAlert: (id: string) => void;
  availableSymbols: string[];
}

const AlertManager: React.FC<AlertManagerProps> = ({ alerts, onAddAlert, onRemoveAlert, availableSymbols }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [symbol, setSymbol] = useState(availableSymbols[0] || '');
  const [price, setPrice] = useState('');
  const [condition, setCondition] = useState<'above' | 'below'>('above');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (symbol && price) {
      onAddAlert(symbol, parseFloat(price), condition, 'CUSTOM');
      setPrice('');
      // Don't close, allow adding more
    }
  };

  return (
    <div className="mb-6">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-blue-400 transition-colors mb-4"
      >
        {alerts.length > 0 ? <BellRing className="w-4 h-4 text-blue-400" /> : <Bell className="w-4 h-4" />}
        Manage Price Alerts ({alerts.length})
      </button>

      {isOpen && (
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-white font-semibold">Set New Alert</h3>
            <button onClick={() => setIsOpen(false)} className="text-slate-500 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Symbol</label>
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
              >
                <option value="" disabled>Select Stock</option>
                {availableSymbols.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as 'above' | 'below')}
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
              >
                <option value="above">Goes Above (≥)</option>
                <option value="below">Goes Below (≤)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Target Price</label>
              <input
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 55.50"
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={!symbol || !price}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> Set Alert
              </button>
            </div>
          </form>

          {alerts.length > 0 && (
            <div className="border-t border-slate-700 pt-4">
              <h4 className="text-xs uppercase tracking-wider text-slate-500 mb-3">Active Alerts</h4>
              <div className="space-y-2">
                {alerts.map((alert) => (
                  <div 
                    key={alert.id} 
                    className="flex items-center justify-between bg-slate-900 p-3 rounded-lg border border-slate-700/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className={clsx(
                        "w-2 h-2 rounded-full",
                        alert.condition === 'above' ? "bg-emerald-500" : "bg-rose-500"
                      )} />
                      <span className="font-bold text-white">{alert.symbol}</span>
                      <span className="text-slate-400 text-sm">
                        {alert.condition === 'above' ? 'above' : 'below'}
                      </span>
                      <span className="font-mono text-blue-300">{alert.targetPrice.toFixed(2)}</span>
                    </div>
                    <button 
                      onClick={() => onRemoveAlert(alert.id)}
                      className="text-slate-600 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AlertManager;
