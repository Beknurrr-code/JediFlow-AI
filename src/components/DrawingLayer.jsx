import React, { useRef, useEffect, useState } from 'react';

export default function DrawingLayer({ active, color = '#6366f1', onSave, initialData, mode = 'draw' }) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const ctxRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    canvas.width = canvas.offsetWidth * 2;
    canvas.height = canvas.offsetHeight * 2;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = mode === 'erase' ? 20 : 3;
    ctx.strokeStyle = color;
    ctxRef.current = ctx;

    if (initialData) {
      const img = new Image();
      img.src = initialData;
      img.onload = () => ctx.drawImage(img, 0, 0, canvas.offsetWidth, canvas.offsetHeight);
    }
  }, [initialData]);

  useEffect(() => {
    if (ctxRef.current) {
      ctxRef.current.strokeStyle = color;
      ctxRef.current.lineWidth = mode === 'erase' ? 20 : 3;
    }
  }, [color, mode]);

  const startDrawing = ({ nativeEvent }) => {
    if (!active) return;
    const { offsetX, offsetY } = nativeEvent;
    
    if (mode === 'erase') {
      ctxRef.current.globalCompositeOperation = 'destination-out';
    } else {
      ctxRef.current.globalCompositeOperation = 'source-over';
    }

    ctxRef.current.beginPath();
    ctxRef.current.moveTo(offsetX, offsetY);
    setIsDrawing(true);
  };

  const draw = ({ nativeEvent }) => {
    if (!isDrawing || !active) return;
    const { offsetX, offsetY } = nativeEvent;
    ctxRef.current.lineTo(offsetX, offsetY);
    ctxRef.current.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    ctxRef.current.closePath();
    if (onSave) onSave(canvasRef.current.toDataURL());
  };

  const clear = () => {
    const canvas = canvasRef.current;
    ctxRef.current.clearRect(0, 0, canvas.width, canvas.height);
    if (onSave) onSave(null);
  };

  return (
    <div className={`absolute inset-0 z-40 ${active ? 'cursor-crosshair pointer-events-auto' : 'pointer-events-none'}`}>
      <canvas
        ref={canvasRef}
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseOut={stopDrawing}
        className="w-full h-full"
      />
      {active && (
        <button 
          onClick={clear}
          className="absolute bottom-4 left-4 glass-panel px-3 py-1 rounded-full text-[10px] font-bold uppercase text-white/50 hover:text-white"
        >
          Clear Sketch
        </button>
      )}
    </div>
  );
}
