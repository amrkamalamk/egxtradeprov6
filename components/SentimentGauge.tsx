import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

interface SentimentGaugeProps {
  score: number; // 0 to 100
}

const SentimentGauge: React.FC<SentimentGaugeProps> = ({ score }) => {
  const data = [
    { name: 'Score', value: score },
    { name: 'Remaining', value: 100 - score },
  ];

  // Interpolate color from Red (0) to Green (100)
  const getColor = (value: number) => {
    if (value < 30) return '#f43f5e'; // Rose 500
    if (value < 70) return '#eab308'; // Yellow 500
    return '#10b981'; // Emerald 500
  };

  const activeColor = getColor(score);
  const emptyColor = '#334155'; // Slate 700

  let label = "Neutral";
  if (score >= 70) label = "Bullish";
  if (score <= 30) label = "Bearish";

  return (
    <div className="flex flex-col items-center justify-center h-48 w-full">
      <h3 className="text-slate-400 text-xs uppercase tracking-wider mb-2">AI Sentiment</h3>
      <div className="relative w-full h-full flex justify-center items-center">
        <ResponsiveContainer width="100%" height={160}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="80%"
              startAngle={180}
              endAngle={0}
              innerRadius={60}
              outerRadius={80}
              paddingAngle={0}
              dataKey="value"
              stroke="none"
            >
              <Cell key="cell-0" fill={activeColor} />
              <Cell key="cell-1" fill={emptyColor} />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute bottom-4 text-center">
            <div className="text-3xl font-bold text-white">{score}</div>
            <div className="text-sm font-medium" style={{ color: activeColor }}>{label}</div>
        </div>
      </div>
    </div>
  );
};

export default SentimentGauge;
