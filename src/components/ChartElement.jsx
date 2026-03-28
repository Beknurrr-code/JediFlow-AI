import React, { useEffect, useRef } from 'react';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

export default function ChartElement({ el, simValue }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const factor = (simValue || 100) / 100;

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) chartRef.current.destroy();

    const ctx = canvasRef.current.getContext('2d');
    chartRef.current = new Chart(ctx, {
      type: el.chartType || 'bar',
      data: {
        labels: el.labels || ['Jan', 'Feb', 'Mar'],
        datasets: [{
          label: el.title || 'Data',
          data: (el.data || [12, 19, 3]).map(v => v * factor),
          backgroundColor: [
            'rgba(99, 102, 241, 0.7)',
            'rgba(168, 85, 247, 0.7)',
            'rgba(236, 72, 153, 0.7)',
            'rgba(245, 158, 11, 0.7)',
            'rgba(16, 185, 129, 0.7)',
          ],
          borderColor: 'rgba(255, 255, 255, 0.2)',
          borderWidth: 1,
          hoverOffset: 12,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { 
            display: el.chartType !== 'bar',
            position: el.chartType === 'pie' ? 'right' : 'top',
            labels: { color: 'rgba(255,255,255,0.7)', font: { size: 10 } } 
          }
        },
        scales: el.chartType === 'bar' || el.chartType === 'line' ? {
          y: { 
            beginAtZero: true, 
            grid: { color: 'rgba(255,255,255,0.05)' },
            ticks: { color: 'rgba(255,255,255,0.4)', font: { size: 9 } }
          },
          x: { 
            grid: { display: false },
            ticks: { color: 'rgba(255,255,255,0.4)', font: { size: 9 } }
          }
        } : {}
      }
    });

    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [el, factor]);

  return (
    <div className="w-full h-full p-4 bg-white/[0.03] backdrop-blur-sm rounded-2xl border border-white/10 flex flex-col">
      {el.title && <h4 className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2 truncate">{el.title}</h4>}
      <div className="flex-1 min-h-0 relative">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}
