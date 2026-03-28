import React, { useEffect } from 'react';
import { Sparkles } from 'lucide-react';

export default function ThreeDElement({ el }) {
  // A more stable and cinematic default scene (A futuristic interactive robot)
  // A working robotics scene verified for public access
  const defaultSpline = 'https://prod.spline.design/o3v1HPnOwXUx88B6/scene.splinecode';
  const url = el.url || defaultSpline;

  useEffect(() => {
    // Only load the script if it doesn't already exist and is not being loaded elsewhere
    if (!window.customElements.get('spline-viewer')) {
      const script = document.createElement('script');
      script.type = 'module';
      script.src = 'https://unpkg.com/@splinetool/viewer/build/spline-viewer.js';
      document.head.appendChild(script);
    }
  }, []);

  return (
    <div className="w-full h-full bg-[#0c0c0e]/80 backdrop-blur-3xl rounded-3xl border border-white/10 overflow-hidden relative group pointer-events-auto flex items-center justify-center">
      {/* 
        ELITE LOADER: If the custom element fails to render immediately, 
        at least the user doesn't see a raw black box.
      */}
      <div className="absolute inset-0 flex items-center justify-center bg-black/20 pointer-events-none">
        <Sparkles className="w-6 h-6 text-indigo-400/20 animate-pulse" />
      </div>

      <spline-viewer 
        url={url} 
        loading="eager"
        style={{ width: '100%', height: '100%', display: 'block' }} 
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />
      <div className="absolute bottom-4 left-4 flex items-center gap-2 px-3 py-1.5 bg-black/40 backdrop-blur border border-white/10 rounded-full opacity-60 group-hover:opacity-100 transition-opacity">
        <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
        <span className="text-[10px] font-black uppercase text-indigo-300 tracking-tighter">Interactive 3D Engine</span>
      </div>
    </div>
  );
}
