import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence, useDragControls, useMotionValue, useSpring } from 'framer-motion';
import {
  Sparkles, Play, Type, AlignLeft, Download, Trash2, Upload,
  Square, Circle, Printer, Link as LinkIcon, Copy, Square as SquareIcon,
  MessageSquare, Subtitles, Languages, Loader2, X, Send, Hand, Volume2, Check,
  LayoutDashboard, ChevronLeft, ChevronRight, Palette, ArrowLeft, Bot, Mic,
  Undo2, Redo2, Layout, Image as ImageIcon, Columns2, Settings, Camera, CameraOff, MicOff,
  Eye, EyeOff, FileText, BarChart, Pencil, Layers, BarChart3, PieChart
} from 'lucide-react';
import { FilesetResolver, GestureRecognizer, DrawingUtils } from '@mediapipe/tasks-vision';
import { useJarvis, speak, getVoiceSettings, listVoices } from '../hooks/useJarvis';
import ChartElement from '../components/ChartElement';
import ThreeDElement from '../components/ThreeDElement';
import DrawingLayer from '../components/DrawingLayer';
import * as pdfjs from 'pdfjs-dist';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

// Configure pdfjs worker
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`;

const THEMES = [
  { id: 'dark-cyber',    label: 'Cyberpunk', dot: '#6366f1' },
  { id: 'matrix',        label: 'Matrix',    dot: '#22c55e' },
  { id: 'minimal-light', label: 'Light',     dot: '#94a3b8' },
  { id: 'synthwave',     label: 'Synthwave', dot: '#e6007e' },
  { id: 'glassmorphism', label: 'Glass',     dot: '#818cf8' },
  { id: 'corporate',     label: 'Corporate', dot: '#475569' },
  { id: 'plasma',        label: 'Plasma',    dot: '#f472b6' },
  { id: 'midnight',      label: 'Midnight',  dot: '#3b82f6' },
  { id: 'ember',         label: 'Ember',     dot: '#f59e0b' },
  { id: 'aurora',        label: 'Aurora',    dot: '#10b981' },
];

const getThemeClass = (t, vfx) => {
  const base = {
    'dark-cyber':    'bg-[#0a0a0f] border-indigo-500/20 text-white',
    'matrix':        'bg-black border-green-500/30 text-green-400 font-mono',
    'minimal-light': 'bg-slate-50 border-gray-200 text-slate-800',
    'light':         'bg-slate-50 border-gray-200 text-slate-800',
    'synthwave':     'bg-gradient-to-br from-[#1a0230] via-[#2a0845] to-[#0d0d2b] border-[#e6007e]/40 text-[#00f3ff]',
    'glassmorphism': 'bg-white/10 backdrop-blur-2xl border-white/25 text-white',
    'corporate':     'bg-slate-900 border-slate-700 text-slate-100',
    'plasma':        'bg-black border-pink-500/20 text-white theme-plasma',
    'midnight':      'bg-[#020617] border-blue-500/20 text-blue-100 theme-midnight',
    'ember':         'bg-[#0c0a09] border-orange-500/20 text-orange-100 theme-ember',
    'aurora':        'bg-[#06141c] border-emerald-500/20 text-emerald-100 theme-aurora',
  }[t] || 'bg-[#0a0a0f] text-white';
  if (!vfx) return base;
  return `${base} vfx-layer ${t === 'matrix' ? 'vfx-glitch' : 'vfx-bloom'}`;
};

// Fixed Image component with loading/error states
function SlideImage({ url, className, style }) {
  const [state, setState] = useState('loading');
  const [retry, setRetry] = useState(0);
  
  useEffect(() => { 
    setState('loading'); 
    // Small timeout to prevent flicker if image is cached
    const t = setTimeout(() => {
      const img = new Image();
      img.src = url;
      img.onload = () => setState('ok');
      img.onerror = () => setState('error');
    }, 100);
    return () => clearTimeout(t);
  }, [url, retry]);

  return (
    <div className={`relative ${className} overflow-hidden rounded-xl border border-white/10`} style={style}>
      {state === 'loading' && (
        <div className="absolute inset-0 bg-white/5 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          <span className="text-[10px] font-black text-indigo-300/50 uppercase tracking-widest">Generating...</span>
        </div>
      )}
      {state === 'error' && (
        <div className="absolute inset-0 bg-rose-500/5 backdrop-blur-md flex flex-col items-center justify-center gap-3 text-center p-4">
          <Sparkles className="w-6 h-6 text-rose-400/50" />
          <span className="text-[10px] font-bold text-rose-300/40 uppercase tracking-tight">AI Image unavailable</span>
          <button onClick={() => setRetry(r => r + 1)} className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[9px] text-white/60 hover:bg-white/10 transition-all">Retry</button>
        </div>
      )}
      <img
        src={url} alt=""
        crossOrigin="anonymous"
        className={`w-full h-full object-cover transition-all duration-700 ${state === 'ok' ? 'opacity-100 scale-100 blur-0' : 'opacity-0 scale-110 blur-xl'}`}
      />
    </div>
  );
}

function ResizableEl({ el, isPresenting, onResize, onDelete, onAlignChange, children, onStyleChange, dragControls, onConfig }) {
  const ref = useRef(null);
  const [showSettings, setShowSettings] = useState(false);
  
  return (
    <div ref={ref} className="group relative" style={{ 
      width: el.size?.width || 'auto', 
      height: el.size?.height || 'auto',
      minWidth: 100, minHeight: 40
    }}>
      {!isPresenting && (
        <>
          {/* Resize handles */}
          <div className="absolute -bottom-1 -right-1 w-5 h-5 cursor-nwse-resize z-50 opacity-0 group-hover:opacity-100 transition-opacity bg-indigo-500 rounded-full border-2 border-white shadow-lg pointer-events-auto"
            onPointerDown={e => {
              e.stopPropagation();
              const startX = e.clientX, startY = e.clientY, startW = ref.current.offsetWidth, startH = ref.current.offsetHeight;
              const move = ee => { onResize({ width: startW + (ee.clientX - startX), height: startH + (ee.clientY - startY) }); };
              const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
              window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
            }} />

          {/* Controls */}
          <div className="absolute -top-11 left-1/2 -translate-x-1/2 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-all z-[100] scale-90 hover:scale-100 origin-bottom">
            <div className="flex bg-[#0c0c0e]/95 backdrop-blur-2xl border border-white/10 rounded-full p-1 shadow-2xl items-center gap-1">
              {/* Drag Handle */}
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-indigo-400 bg-indigo-500/10 cursor-grab active:cursor-grabbing mr-1" 
                onPointerDown={e => dragControls.start(e)}>
                <Hand className="w-3.5 h-3.5" />
              </div>

              {['left','center','right'].map(a => (
                <button key={a} onClick={e => { e.stopPropagation(); onAlignChange(a); }}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${el.align === a ? 'bg-indigo-500 text-white shadow-lg' : 'text-white/40 hover:bg-white/5'}`}>
                  {a[0].toUpperCase()}
                </button>
              ))}
              <div className="w-px h-4 bg-white/10 mx-0.5" />
              {(el.type === 'chart' || el.type === '3d') && (
                <button onClick={() => onConfig()} className="w-7 h-7 rounded-full flex items-center justify-center text-amber-400 hover:bg-amber-500/10 transition-all"><Settings className="w-3.5 h-3.5" /></button>
              )}
              <button onClick={() => setShowSettings(!showSettings)} className="w-7 h-7 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 transition-all"><Palette className="w-3.5 h-3.5" /></button>
              <button className="w-7 h-7 rounded-full flex items-center justify-center text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition-all" onClick={e => { e.stopPropagation(); onDelete(); }}><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>

          <AnimatePresence>
            {showSettings && (
              <motion.div initial={{ opacity: 0, scale: 0.9, y: -10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: -10 }}
                className="absolute -top-[104px] left-1/2 -translate-x-1/2 z-[110] bg-[#111114] border border-white/10 rounded-2xl p-2.5 shadow-2xl flex gap-1.5 min-w-[140px]">
                {['text-white', 'text-indigo-400', 'text-emerald-400', 'text-amber-400', 'text-rose-400'].map(c => (
                  <button key={c} onClick={() => { onStyleChange({ color: c }); setShowSettings(false); }}
                    className={`w-6 h-6 rounded-full border-2 ${el.color === c ? 'border-white scale-110' : 'border-transparent'} ${c.replace('text-', 'bg-')}`} />
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="absolute inset-0 border-2 border-indigo-500/0 group-hover:border-indigo-500/40 rounded-xl transition-colors pointer-events-none -m-2" />
        </>
      )}
      {children}
    </div>
  );
}

function SidebarCard({ slide, index, isActive, onSelect, onDuplicate, onDelete }) {
  const theme = THEMES.find(t => t.id === slide.theme) || THEMES[0];
  const excerpt = slide.elements?.find(e => e.type === 'heading')?.content?.split('\n')[0] || `Slide ${index + 1}`;
  return (
    <motion.div layout initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, scale: 0.9 }}
      onClick={onSelect}
      className={`p-4 mx-1 my-1 rounded-2xl cursor-pointer elite-module relative group ${isActive ? 'elite-module-active active-glow' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: theme.dot, boxShadow: `0 0 10px ${theme.dot}` }} />
          <span className="hud-label opacity-60">MODULE {String(index + 1).padStart(2, '0')}</span>
        </div>
        <span className="text-[8px] font-black text-white/20 uppercase tracking-widest">{theme.label}</span>
      </div>
      <p className="text-sm text-white/90 truncate font-black tracking-tight">{excerpt}</p>
      
      <div className="absolute top-2.5 right-2.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-all scale-75 origin-right">
        <button onClick={onDuplicate} className="w-7 h-7 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center transition-colors"><Copy className="w-3.5 h-3.5 text-white/50" /></button>
        <button onClick={onDelete} className="w-7 h-7 rounded-xl bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 flex items-center justify-center transition-colors"><Trash2 className="w-3.5 h-3.5 text-rose-400" /></button>
      </div>
    </motion.div>
  );
}

function ElementWrapper({ el, i, presenting, updateEl, delEl, onConfig, gazeTarget, simValue }) {
  const dragControls = useDragControls();
  const isGazeTarget = el.id === gazeTarget;
  
  // Professional Drag Sync: Use MotionValues to eliminate the "jump" when state updates
  const x = useMotionValue(el.offset?.x || 0);
  const y = useMotionValue(el.offset?.y || 0);
  const springX = useSpring(x, { stiffness: 1000, damping: 50 }); // Optional: adds tiny micro-smoothing
  const springY = useSpring(y, { stiffness: 1000, damping: 50 });

  // Keep MotionValues in sync with external state (e.g., Magic button, Auto-stylist)
  useEffect(() => {
    x.set(el.offset?.x || 0);
    y.set(el.offset?.y || 0);
  }, [el.offset?.x, el.offset?.y, x, y]);

  return (
    <motion.div 
      className={`absolute touch-none select-none element-wrapper-outer draggable-el gaze-focus-glow ${isGazeTarget ? 'gaze-focus-glow-active' : ''}`}
      data-id={el.id}
      data-idx={i}
      animate={{ scale: isGazeTarget ? 1.05 : 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      style={{ 
        left: '50%', 
        top: '50%',
        x: springX, 
        y: springY,
        translateX: '-50%',
        translateY: '-50%',
        zIndex: 10 + i
      }}
      drag={!presenting} 
      dragControls={dragControls}
      dragListener={false}
      dragMomentum={false} 
      dragElastic={0}
      onDragEnd={() => {
        // Only update state once at the end. MotionValues handled the visual part already.
        updateEl(i, { offset: { x: x.get(), y: y.get() } });
      }}>
      
      <ResizableEl el={el} isPresenting={presenting}
        onResize={ns => updateEl(i, { size: ns })}
        onDelete={() => delEl(i)}
        onAlignChange={a => updateEl(i, { align: a })}
        onStyleChange={patch => updateEl(i, patch)}
        dragControls={dragControls}
        onConfig={() => onConfig(i)}>
        {el.type === 'heading' && (
          <h2 className={`font-black tracking-tight outline-none w-full h-full flex items-center leading-tight ${el.color || 'text-white'} print:text-black ${el.animation ? `anim-${el.animation.split(' ')[0]}` : ''}`}
            style={{ 
              fontSize: 'clamp(1.8rem,4.5vw,3.5rem)', 
              whiteSpace: 'pre-wrap', 
              cursor: presenting ? 'default' : 'text', 
              animation: el.animation,
              textAlign: el.align || 'center',
              pointerEvents: presenting ? 'none' : 'auto'
            }}
            contentEditable={!presenting} suppressContentEditableWarning
            onPointerDown={e => e.stopPropagation()}
            onBlur={e => updateEl(i, { content: e.target.innerText })}>{el.content}</h2>
        )}
        {el.type === 'text' && (
          <div className={`outline-none w-full h-full leading-relaxed ${el.color || 'text-white/80'} print:text-black ${el.animation ? `anim-${el.animation.split(' ')[0]}` : ''}`}
            style={{ 
              fontSize: 'clamp(0.9rem,2vw,1.4rem)', 
              cursor: presenting ? 'default' : 'text', 
              animation: el.animation,
              textAlign: el.align || 'center',
              pointerEvents: presenting ? 'none' : 'auto'
            }}
            contentEditable={!presenting} suppressContentEditableWarning
            onPointerDown={e => e.stopPropagation()}
            onBlur={e => updateEl(i, { content: e.target.innerText })}>{el.content}</div>
        )}
        {el.type === 'image' && <SlideImage url={el.url} className={`w-full h-full ${el.animation ? `anim-${el.animation.split(' ')[0]}` : ''}`} style={{ animation: el.animation }} />}
        {el.type === 'chart' && <ChartElement el={el} simValue={simValue} />}
        {el.type === '3d' && <ThreeDElement el={el} />}
        {el.type === 'shape' && <div className={`${el.className} w-full h-full pointer-events-none`} />}
        {el.type === 'slider' && (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-white/5 backdrop-blur-md rounded-2xl p-4 border border-white/10 group/slider">
            <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest leading-none mb-1">{el.content || 'Simulation'}</span>
            <div className="flex items-center gap-4 w-full px-2">
              <input type="range" min="0" max="200" value={el.value || 100}
                onChange={e => updateEl(i, { value: parseInt(e.target.value) })}
                className="flex-1 accent-indigo-500 h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer" />
              <span className="text-xl font-mono font-bold text-white w-10">{el.value || 100}%</span>
            </div>
          </div>
        )}
      </ResizableEl>
    </motion.div>
  );
}

// Slide Templates
const SLIDE_TEMPLATES = [
  { id: 'empty', label: 'Empty', icon: Layout, elements: [] },
  { id: 'title', label: 'Title Slide', icon: Type, elements: [
    { id: `t-h-${Date.now()}`, type: 'heading', content: 'Slide Title', align: 'center', color: 'text-white', offset: { x: 0, y: -40 }, size: { width: 520, height: 120 } },
    { id: `t-t-${Date.now()}`, type: 'text', content: 'Subtitle or description here', align: 'center', color: 'text-white/60', offset: { x: 0, y: 80 }, size: { width: 440, height: 70 } },
  ]},
  { id: 'image-content', label: 'Image + Text', icon: ImageIcon, elements: [
    { id: `ic-h-${Date.now()}`, type: 'heading', content: 'Title', align: 'left', color: 'text-white', offset: { x: -200, y: -100 }, size: { width: 300, height: 80 } },
    { id: `ic-t-${Date.now()}`, type: 'text', content: 'Description goes here...', align: 'left', color: 'text-white/70', offset: { x: -200, y: 0 }, size: { width: 300, height: 80 } },
    { id: `ic-i-${Date.now()}`, type: 'image', url: `https://image.pollinations.ai/prompt/abstract+tech+art?width=600&height=400&nologo=true&seed=${Date.now()}`, offset: { x: 200, y: 0 }, size: { width: 350, height: 250 } },
  ]},
  { id: 'two-col', label: 'Two Columns', icon: Columns2, elements: [
    { id: `tc-h-${Date.now()}`, type: 'heading', content: 'Section Title', align: 'center', color: 'text-white', offset: { x: 0, y: -120 }, size: { width: 500, height: 80 } },
    { id: `tc-l-${Date.now()}`, type: 'text', content: 'Left column content here.', align: 'left', color: 'text-white/70', offset: { x: -200, y: 20 }, size: { width: 280, height: 120 } },
    { id: `tc-r-${Date.now()}`, type: 'text', content: 'Right column content here.', align: 'left', color: 'text-white/70', offset: { x: 200, y: 20 }, size: { width: 280, height: 120 } },
  ]},
];

export default function Editor({ user, presentation, onSave, onBack }) {
  const [slides, setSlides] = useState(() => presentation?.slides || []);
  const [active, setActive] = useState(0);
  const [presenting, setPresenting] = useState(false);
  const presentingRef = useRef(false);
  useEffect(() => { presentingRef.current = presenting; }, [presenting]);
  const [visionOk, setVisionOk] = useState(false);
  const [voiceOk, setVoiceOk] = useState(false);
  const [gesture, setGesture] = useState(null);
  const [voiceCmd, setVoiceCmd] = useState(null);
  const [captions, setCaptions] = useState('');
  const [showCaptions, setShowCaptions] = useState(true);
  const [showNotes, setShowNotes] = useState(true);
  const [scale, setScale] = useState(1);
  const [recording, setRecording] = useState(false);
  const [aiModal, setAiModal] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [slideCount, setSlideCount] = useState(4);
  const [selTheme, setSelTheme] = useState('dark-cyber');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [vfxMode, setVfxMode] = useState(false); // ⭐4 feature: Cinematic Mode
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [jarvisOn, setJarvisOn] = useState(false);
  const [aiEditing, setAiEditing] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [sideTab, setSideTab] = useState('slides');
  const [showQR, setShowQR] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [pencilMode, setPencilMode] = useState('off');
  const [activeElConfig, setActiveElConfig] = useState(null);
  const [camEnabled, setCamEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [voiceSettings, setVoiceSettings] = useState(getVoiceSettings);
  const [availVoices, setAvailVoices] = useState([]);
  const [persona, setPersona] = useState('General'); // #7 Persona
  const [vibe, setVibe] = useState('None'); // #12 Vibe
  const [verifiedSlide, setVerifiedSlide] = useState(null); // #2 Fact-Checker
  const [eyeTracking, setEyeTracking] = useState(false); // Eye Tracking
  const [pollinationsKey, setPollinationsKey] = useState(localStorage.getItem('pollinations_key') || ''); // #401 Fix
  const [activeColor, setActiveColor] = useState('#818cf8'); // Elite Color Palette
  const gazePosRef = useRef({ x: 0, y: 0 });
  const [gazeTarget, setGazeTarget] = useState(null);
  const audioRef = useRef(null);
  const webgazerRef = useRef(null);
  const gazeTimerRef = useRef(null);

  // Load voices (they load async in browsers)
  useEffect(() => {
    const load = () => setAvailVoices(listVoices());
    load();
    window.speechSynthesis.onvoiceschanged = load;
  }, []);

  const saveVoiceSetting = (key, val) => {
    localStorage.setItem(`jf_voice_${key}`, val);
    setVoiceSettings(getVoiceSettings());
  };

  const VIBES = {
    'None': null,
    'Cyberpunk': 'https://assets.mixkit.co/music/preview/mixkit-tech-house-vibes-130.mp3',
    'Ambient': 'https://assets.mixkit.co/music/preview/mixkit-dreaming-big-31.mp3',
    'Focus': 'https://assets.mixkit.co/music/preview/mixkit-slow-trail-121.mp3',
    'Nature': 'https://cdn.pixabay.com/download/audio/2022/01/18/audio_d0a13f69d2.mp3?filename=forest-lullaby-1106.mp3'
  };

  useEffect(() => {
    if (audioRef.current) {
      if (vibe === 'None') {
        audioRef.current.pause();
      } else {
        audioRef.current.src = VIBES[vibe];
        audioRef.current.play().catch(() => console.log("User interaction required for audio"));
      }
    }
  }, [vibe]);

  // Undo/Redo
  const historyRef = useRef([]);
  const futureRef = useRef([]);
  const skipHistoryRef = useRef(false);

  const videoRef  = useRef(null);
  const canvasRef = useRef(null);
  const recRef    = useRef(null);
  const chunksRef = useRef([]);
  const speechRef = useRef(null);
  const rafRef    = useRef(null);
  const mpRef     = useRef(null);

  const safeActive = Math.min(active, Math.max(0, slides.length - 1));
  const slide = slides[safeActive];
  const apiKey = import.meta.env.VITE_FEATHERLESS_API_KEY;
  const model = import.meta.env.VITE_AI_MODEL || 'deepseek-v3.2';

  // ⭐4 AI Emotional Context: Auto-theme based on speaker notes sentiment
  useEffect(() => {
    if (!slide?.speakerNotes || presenting) return;
    const notes = slide.speakerNotes.toLowerCase();
    const timer = setTimeout(() => {
      let targetTheme = null;
      if (notes.includes('dark') || notes.includes('night') || notes.includes('space') || notes.includes('stars')) targetTheme = 'midnight';
      if (notes.includes('nature') || notes.includes('green') || notes.includes('growth') || notes.includes('forest')) targetTheme = 'aurora';
      if (notes.includes('fire') || notes.includes('danger') || notes.includes('hot') || notes.includes('flame') || notes.includes('lava')) targetTheme = 'ember';
      if (notes.includes('matrix') || notes.includes('code') || notes.includes('hacker') || notes.includes('binary')) targetTheme = 'matrix';
      if (notes.includes('neon') || notes.includes('cyber') || notes.includes('pink') || notes.includes('purple')) targetTheme = 'dark-cyber';

      if (targetTheme && targetTheme !== slide.theme) {
        changeTheme(targetTheme);
        setVoiceCmd(`🎭 Sensing "${targetTheme}" vibe...`);
        setTimeout(() => setVoiceCmd(null), 3000);
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [slide?.speakerNotes, slide?.id, presenting]);

  // Undo/Redo - track history
  const setTrackedSlides = useCallback((updater) => {
    setSlides(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (!skipHistoryRef.current) {
        historyRef.current = [...historyRef.current.slice(-30), prev];
        futureRef.current = [];
      }
      skipHistoryRef.current = false;
      return next;
    });
  }, []);

  const undo = useCallback(() => {
    if (historyRef.current.length === 0) return;
    const prev = historyRef.current.pop();
    futureRef.current.push(slides);
    skipHistoryRef.current = true;
    setSlides(prev);
  }, [slides]);

  const redo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const next = futureRef.current.pop();
    historyRef.current.push(slides);
    skipHistoryRef.current = true;
    setSlides(next);
  }, [slides]);

  // Auto-save on slide change
  useEffect(() => { onSave(slides); }, [slides]);

  const lastSpokenRef = useRef(-1);
  useEffect(() => {
    if (presentation?.id === 'tutorial' && safeActive !== lastSpokenRef.current) {
      const slide = slides[safeActive];
      if (slide?.speakerNotes) {
        setTimeout(() => speak(slide.speakerNotes), 800);
        lastSpokenRef.current = safeActive;
      }
    }
  }, [safeActive, presentation?.id, slides, speak]);

  const next = useCallback(() => setActive(p => Math.min(p + 1, slides.length - 1)), [slides.length]);
  const prev = useCallback(() => setActive(p => Math.max(p - 1, 0)), []);

  // Eye Tracking Logic
  useEffect(() => {
    if (!eyeTracking) {
      if (window.webgazer) window.webgazer.end();
      return;
    }
    const loadGazer = async () => {
      if (!window.webgazer) {
        const script = document.createElement('script');
        script.src = 'https://webgazer.cs.brown.edu/webgazer.js';
        script.async = true;
        script.onload = () => initGazer();
        document.body.appendChild(script);
      } else {
        initGazer();
      }
    };
    const initGazer = () => {
      window.webgazer.setGazeListener((data) => {
        if (!data) return;
        gazePosRef.current = { x: data.x, y: data.y };
        
        // Gaze-to-Zoom logic (Only re-render if target changes)
        const elementUnderGaze = document.elementFromPoint(data.x, data.y);
        const elWrap = elementUnderGaze?.closest('.element-wrapper-outer');
        
        if (elWrap) {
          const id = elWrap.getAttribute('data-id');
          if (id !== gazeTarget) {
            clearTimeout(gazeTimerRef.current);
            gazeTimerRef.current = setTimeout(() => {
              setGazeTarget(id);
              // Auto-clear after 3s to prevent sticking
              setTimeout(() => setGazeTarget(null), 3000);
            }, 1000);
          }
        } else {
          if (gazeTarget) {
            clearTimeout(gazeTimerRef.current);
            setGazeTarget(null);
          }
        }

        // Auto-navigate (Throttle check)
        if (presentingRef.current) {
          if (data.x < 50) prev();
          if (data.x > window.innerWidth - 50) next();
        }
      }).begin();
      window.webgazer.showVideoPreview(false).showPredictionPoints(false); // Hide prediction for perf
    };
    loadGazer();
    return () => { if (window.webgazer) window.webgazer.end(); };
  }, [eyeTracking, next, prev]);

  // JARVIS
  const jarvis = useJarvis({ slides, activeSlide: safeActive, setActiveSlide: setActive, setSlides, persona, vibe, setVerifiedSlide });

  // Voice Stability Ref
  const voiceStateRef = useRef({ slides, safeActive, next, prev, jarvisOn, jarvis, apiKey, model });
  useEffect(() => {
    voiceStateRef.current = { slides, safeActive, next, prev, jarvisOn, jarvis, apiKey, model };
  });

  const toggleJarvis = () => {
    if (jarvisOn) {
      jarvis.stop();
      setJarvisOn(false);
      speak('JARVIS deactivated.');
    } else {
      setJarvisOn(true);
      speak('JARVIS online. Awaiting your command, sir.');
    }
  };

  // Fullscreen
  const toggleFS = async () => {
    if (!document.fullscreenElement) { setScale(1); await document.documentElement.requestFullscreen?.(); }
    else await document.exitFullscreen?.();
  };
  useEffect(() => {
    const h = () => setPresenting(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKey = (e) => {
      // Don't intercept when typing in inputs
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prev(); }
      else if (e.key === 'Escape' && presenting) { e.preventDefault(); document.exitFullscreen?.(); }
      else if (e.key === 'n' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setShowTemplates(true); }
      else if (e.key === 'Delete' && !presenting) { if (slides.length > 1 && confirm('Delete current slide?')) { delSlide(safeActive); } }
      else if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey) || (e.key === 'y' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); redo(); }
      else if (e.key === 'f' && !e.ctrlKey && !e.metaKey && !presenting) { toggleFS(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [next, prev, presenting, slides, safeActive, slide, undo, redo]);

  // Recorder
  const toggleRecord = async () => {
    if (recording) { recRef.current?.stop(); return; }
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: 'always' }, audio: true });
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      const merged = new MediaStream([...screen.getVideoTracks(), ...mic.getAudioTracks()]);
      const mr = new MediaRecorder(merged, { mimeType: 'video/webm;codecs=vp9' });
      recRef.current = mr; chunksRef.current = [];
      mr.ondataavailable = e => e.data.size > 0 && chunksRef.current.push(e.data);
      mr.onstop = () => {
        const url = URL.createObjectURL(new Blob(chunksRef.current, { type: 'video/webm' }));
        Object.assign(document.createElement('a'), { href: url, download: 'jedi_pitch.webm' }).click();
        URL.revokeObjectURL(url); merged.getTracks().forEach(t => t.stop()); setRecording(false);
      };
      screen.getVideoTracks()[0].onended = () => recRef.current?.state === 'recording' && recRef.current.stop();
      mr.start(); setRecording(true);
    } catch { alert('Screen + mic permission required.'); }
  };

  // Smart Spacing Utility (#4 & #7)
  const distributeElements = (els) => {
    return els.map((el, i) => {
      // If AI dumps everything at (0,0), auto-distribute it
      let finalOffset = { ...el.offset };
      if (els.length > 1 && els.every(e => Math.abs(e.offset.y) < 20)) {
        if (el.type === 'heading') finalOffset.y = -150;
        else if (el.type === 'image' || el.type === 'chart' || el.type === 'threeD') finalOffset.y = 20;
        else finalOffset.y = 160 + (i * 20); // Stack text slightly
      }
      return { ...el, offset: finalOffset };
    });
  };

  // Smart AI edit
  const smartEdit = useCallback(async (transcript) => {
    if (aiEditing) return; setAiEditing(true); setVoiceCmd('✨ AI Copilot...');
    try {
      const cur = slides[safeActive];
      const res = await fetch('https://api.featherless.ai/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ 
          model, 
          messages: [{ 
            role: 'system', 
            content: `Edit slide JSON. 
            Canvas center is at {x:0, y:0}. Total height is 600.
            Rules: Use distinct Y-offsets for all elements to prevent overlap.
            - Heading: y -120
            - Image/Chart: y 20
            - Body Text: y 160
            Command: "${transcript}". 
            Slide: ${JSON.stringify({ theme: cur.theme, elements: cur.elements })}. 
            Return ONLY JSON: {"theme":"...","elements":[...]}` 
          }], 
          temperature: 0.15 
        })
      });
      let text = (await res.json()).choices[0].message.content.trim().replace(/```json|```/g, '').trim();
      const data = JSON.parse(text);
      const els = distributeElements(data.elements.map((el, i) => ({
        ...el, id: el.id || `ai-${i}`, offset: el.offset || { x: 0, y: 0 }, size: el.size || { width: 400, height: 100 },
        ...(el.type === 'image' && el.imagePrompt ? { url: `https://image.pollinations.ai/prompt/${encodeURIComponent(el.imagePrompt)}?width=800&height=400&nologo=true` } : {})
      })));
      setSlides(p => { const n = [...p]; n[safeActive] = { ...n[safeActive], theme: data.theme || cur.theme, elements: els }; return n; });
      setVoiceCmd('✅ Done!');
    } catch { setVoiceCmd('❌ Error'); }
    finally { setAiEditing(false); setTimeout(() => setVoiceCmd(null), 3000); }
  }, [aiEditing, slides, safeActive, apiKey, model]);

  // Voice Recognition
  useEffect(() => {
    if (!micEnabled) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    let timer;
    rec.onstart = () => setVoiceOk(true);
    rec.onend = () => { if (speechRef.current) try { rec.start(); } catch {} };
    rec.onresult = ev => {
      let interim = '', final = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++)
        ev.results[i].isFinal ? (final = ev.results[i][0].transcript) : (interim += ev.results[i][0].transcript);
      const txt = final || interim;
      setCaptions(txt);
      clearTimeout(timer); timer = setTimeout(() => setCaptions(''), 5000);
      if (!final) return;
      const t = final.toLowerCase();

      // JARVIS active — route all commands to handler
      if (voiceStateRef.current.jarvisOn) {
        // Explicit narration command
        if (t.match(/^narrate$|^read all$|^read slides$/)) {
          voiceStateRef.current.jarvis.startNarration(voiceStateRef.current.safeActive, voiceStateRef.current.slides);
          setVoiceCmd('🎙 Narrating...');
          return;
        }
        // Stop command
        if (t.match(/stop|hold|deactivate|shutdown/)) {
          voiceStateRef.current.jarvis.stop(); setJarvisOn(false); setVoiceCmd('⏹ JARVIS off');
          setTimeout(() => setVoiceCmd(null), 2000); return;
        }
        voiceStateRef.current.jarvis.handleJarvisCommand(final, voiceStateRef.current.apiKey, voiceStateRef.current.model, (cmd) => {
          if (cmd.type === 'auto-stylist') autoStylist();
        });
        setVoiceCmd(`🤖 ${final.slice(0, 30)}`);
        setTimeout(() => setVoiceCmd(null), 3000);
        return;
      }

      // Wake word — activate JARVIS (no narration!)
      if (t.includes('jarvis') || t.includes('assistant')) {
        if (!voiceStateRef.current.jarvisOn) toggleJarvis();
        return;
      }
      // Basic navigation (always available)
      if (t.includes('next') || t.includes('forward')) { voiceStateRef.current.next(); setVoiceCmd('→ Next'); setTimeout(() => setVoiceCmd(null), 2000); return; }
      if (t.includes('back') || t.includes('previous')) { voiceStateRef.current.prev(); setVoiceCmd('← Back'); setTimeout(() => setVoiceCmd(null), 2000); return; }
      if (t.includes('record')) { toggleRecord(); return; }
      // Smart AI edit
      if (t.length > 8 && (t.includes('make') || t.includes('write') || t.includes('add') || t.includes('put') || t.includes('delete') || t.includes('remove')))
        smartEdit(final);
    };
    speechRef.current = rec; try { rec.start(); } catch {}
    return () => { 
      if (speechRef.current) { 
        speechRef.current.onend = null; 
        speechRef.current.onresult = null; 
        speechRef.current.stop(); 
        speechRef.current = null; 
      } 
      clearTimeout(timer); 
    };
  }, [micEnabled, smartEdit]); // Minimal dependencies to keep mic alive

  // Element helpers
  const addEl = type => {
    const base = { id: `el-${Date.now()}`, align: 'center', offset: { x: 0, y: 0 } };
    let el;
    if (type === 'heading') el = { ...base, type: 'heading', content: 'New Heading', color: 'text-white', size: { width: 440, height: 110 } };
    else if (type === 'text') el = { ...base, type: 'text', content: 'Add text here...', color: 'text-white/80', size: { width: 380, height: 90 } };
    else if (type === 'ai-image') {
      const p = window.prompt('Describe the image you want JARVIS to generate:');
      if (!p) return;
      if (pollinationsKey) {
        el = { ...base, type: 'image', url: `https://image.pollinations.ai/prompt/${encodeURIComponent(p)}?width=800&height=450&nologo=true&seed=${Math.floor(Math.random()*1000000)}&key=${pollinationsKey}`, size: { width: 480, height: 270 } };
      } else {
        el = { ...base, type: 'image', url: `https://loremflickr.com/800/450/${encodeURIComponent(p.split(' ')[0])}?lock=${Math.floor(Math.random()*1000)}`, size: { width: 480, height: 270 } };
      }
    }
    else if (type === 'url-image') { 
      const u = window.prompt('Paste image URL:'); 
      if (!u) return; 
      el = { ...base, type: 'image', url: u, size: { width: 480, height: 270 } }; 
    }
    else if (type === 'chart' || type === 'chart-bar') el = { ...base, type: 'chart', chartType: 'bar', labels: ['Jan', 'Feb', 'Mar'], data: [65, 59, 80], size: { width: 450, height: 300 } };
    else if (type === 'chart-pie') el = { ...base, type: 'chart', chartType: 'pie', labels: ['Alpha', 'Beta', 'Gamma'], data: [40, 30, 30], size: { width: 400, height: 300 } };
    else if (type === '3d') el = { ...base, type: '3d', url: 'https://prod.spline.design/o3v1HPnOwXUx88B6/scene.splinecode', size: { width: 500, height: 400 } };
    else if (type === 'square') el = { ...base, type: 'shape', className: `w-full h-full rounded-2xl border border-white/20`, style: { backgroundColor: `${activeColor}CC` }, size: { width: 160, height: 160 } };
    else if (type === 'circle') el = { ...base, type: 'shape', className: `w-full h-full rounded-full border border-white/20`, style: { backgroundColor: `${activeColor}CC` }, size: { width: 160, height: 160 } };
    else if (type === 'slider') el = { ...base, type: 'slider', content: 'Profit Margin', value: 100, size: { width: 340, height: 80 } };
    else return;
    setSlides(p => { const n = [...p]; n[safeActive] = { ...n[safeActive], elements: [...(n[safeActive].elements || []), el] }; return n; });
  };

  const addElDirect = el => {
    setSlides(p => { const n = [...p]; n[safeActive] = { ...n[safeActive], elements: [...(n[safeActive].elements || []), el] }; return n; });
  };

  useEffect(() => {
    const onDrop = e => {
      const { index, dx, dy } = e.detail;
      setTrackedSlides(prev => {
        const next = [...prev];
        const block = next[safeActive].elements[index];
        if (block) {
          next[safeActive].elements[index] = { ...block, offset: { x: (block.offset?.x || 0) + dx, y: (block.offset?.y || 0) + dy } };
        }
        return next;
      });
    };
    const onCreate = e => {
      const { type, x, y } = e.detail;
      const canvasEl = document.getElementById('slide-canvas');
      if (!canvasEl) return;
      const rect = canvasEl.getBoundingClientRect();
      // Convert screen points to canvas-relative units
      const offX = ((x - rect.left) / rect.width * 1000) - 500;
      const offY = ((y - rect.top) / rect.height * 600) - 300;
      addEl(type === 'ai-image' ? 'url-image' : type, { offset: { x: offX, y: offY } });
    };

    window.addEventListener('laserDrop', onDrop);
    window.addEventListener('laserCreate', onCreate);
    return () => {
      window.removeEventListener('laserDrop', onDrop);
      window.removeEventListener('laserCreate', onCreate);
    };
  }, [setTrackedSlides, safeActive, addEl]);

  // MediaPipe
  useEffect(() => {
    if (!camEnabled) return;
    let alive = true, lastTime = -1, lastNav = 0, xHist = [], zHist = [];
    let grabState = null;
    async function init() {
      try {
        const vis = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
        const gr = await GestureRecognizer.createFromOptions(vis, {
          baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task', delegate: 'GPU' },
          runningMode: 'VIDEO', numHands: 2
        });
        mpRef.current = gr;
      } catch (e) { console.error('MP:', e); }
    }
    async function cam() {
      try {
        if (videoRef.current?.srcObject?.active && !!rafRef.current) return;
        const tempStream = await navigator.mediaDevices.getUserMedia({ video: true });
        tempStream.getTracks().forEach(t => t.stop()); // stop immediately, we just needed permission

        // Now enumerate devices with labels
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(d => d.kind === 'videoinput');
        console.log('[JediFlow] Available cameras:', videoDevices.map(d => `${d.label} (${d.deviceId.slice(0,8)})`));

        // Priority order: Iriun > DroidCam > any virtual > first available
        const priority = ['iriun', 'droidcam', 'virtual', 'obs'];
        let chosen = null;
        for (const keyword of priority) {
          chosen = videoDevices.find(d => d.label.toLowerCase().includes(keyword));
          if (chosen) break;
        }
        if (!chosen) chosen = videoDevices[0]; // fallback to first camera

        if (!chosen) { console.warn('[JediFlow] No camera found'); setVisionOk(false); return; }
        console.log('[JediFlow] Selected camera:', chosen.label);

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: chosen.deviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.addEventListener('loadeddata', loop);
        }
        setVisionOk(true);
      } catch (err) { console.error('[JediFlow] Camera error:', err); setVisionOk(false); }
    }
    const loop = () => {
      if (!alive || !mpRef.current || !videoRef.current || !canvasRef.current) { rafRef.current = requestAnimationFrame(loop); return; }
      const v = videoRef.current, c = canvasRef.current, ctx = c.getContext('2d');
      if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
      const now = performance.now();
      if (v.currentTime !== lastTime) {
        lastTime = v.currentTime;
        const res = mpRef.current.recognizeForVideo(v, now);
        ctx.save(); ctx.clearRect(0, 0, c.width, c.height);
        const ts = Date.now();
        if (res.landmarks?.length > 0) {
          const tip = res.landmarks[0][8];
          const pxX = (1 - tip.x) * window.innerWidth;
          const pxY = tip.y * window.innerHeight;

          // Swipe gestures
          xHist.push(res.landmarks[0][9].x); if (xHist.length > 5) xHist.shift();
          if (xHist.length === 5 && ts - lastNav > 1400) {
            const d = xHist[4] - xHist[0];
            if (d > 0.14) { next(); lastNav = ts; xHist = []; setGesture('Swipe →'); setTimeout(() => setGesture(null), 2000); }
            else if (d < -0.14) { prev(); lastNav = ts; xHist = []; setGesture('← Swipe'); setTimeout(() => setGesture(null), 2000); }
          }
          
          // Laser grab logic
          let isFist = false;
          if (res.gestures?.length) {
            const cat = res.gestures[0][0].categoryName;
            if (cat === 'Closed_Fist' && res.gestures[0][0].score > 0.5) isFist = true;
          }

          // Update native laser DOM
          const laserDom = document.getElementById('native-laser');
          const laserHand = document.getElementById('native-laser-hand');
          const isGrabbingVisually = grabState || isFist;
          
          if (laserDom) {
            // Only show laser if NOT presenting
            laserDom.style.opacity = presentingRef.current ? '0' : '1';
            laserDom.style.left = `${(1 - tip.x) * 100}vw`;
            laserDom.style.top = `${tip.y * 100}vh`;
            if (isGrabbingVisually) {
              laserDom.className = "fixed rounded-full pointer-events-none z-[200] flex items-center justify-center opacity-100 w-6 h-6 bg-indigo-500 shadow-[0_0_30px_10px_rgba(99,102,241,0.9)] transition-none";
              if (laserHand) laserHand.style.display = 'block';
            } else {
              laserDom.className = "fixed rounded-full pointer-events-none z-[200] flex items-center justify-center opacity-100 w-3 h-3 bg-red-500 shadow-[0_0_24px_6px_rgba(239,68,68,0.8)] transition-none";
              if (laserHand) laserHand.style.display = 'none';
            }
          }

          if (isFist) {
            if (!grabState) {
              const el = document.elementFromPoint(pxX, pxY);
              const sidebarItem = el?.closest('.toolbar-btn');
              const wrap = el?.closest('.draggable-el');
              
              if (sidebarItem) {
                const type = sidebarItem.getAttribute('data-type');
                grabState = { type: 'create', tool: type, startX: pxX, startY: pxY };
                if (laserHand) laserHand.style.color = '#818cf8'; // Visual feedback for grab
              } else if (wrap) {
                const idx = parseInt(wrap.getAttribute('data-idx'), 10);
                grabState = { type: 'drag', dom: wrap, index: idx, startX: pxX, startY: pxY, baseT: wrap.style.transform };
                wrap.style.transition = 'none';
                wrap.style.filter = 'drop-shadow(0 0 20px rgba(99,102,241,0.8))';
              }
            } else {
              const dx = pxX - grabState.startX;
              const dy = pxY - grabState.startY;
              if (grabState.type === 'drag' && grabState.dom) {
                grabState.dom.style.transform = `${grabState.baseT} translate(${dx}px, ${dy}px)`;
              }
            }
          } else {
            if (grabState) {
              const dx = pxX - grabState.startX;
              const dy = pxY - grabState.startY;
              
              if (grabState.type === 'create') {
                window.dispatchEvent(new CustomEvent('laserCreate', { detail: { type: grabState.tool, x: pxX, y: pxY } }));
              } else if (grabState.type === 'drag') {
                window.dispatchEvent(new CustomEvent('laserDrop', { detail: { index: grabState.index, dx, dy } }));
                // Zero-jump coordinate hand-off: we leave the transform until React re-renders it away
                setTimeout(() => { if (grabState?.dom) { grabState.dom.style.transition = ''; grabState.dom.style.filter = ''; } }, 50);
              }
              if (laserHand) laserHand.style.color = '';
              grabState = null;
            }
          }
        } else {
          xHist = [];
          const laserDom = document.getElementById('native-laser');
          if (laserDom) laserDom.style.opacity = '0';
          if (grabState) { grabState.dom.style.transform = grabState.baseT; grabState.dom.style.transition = ''; grabState.dom.style.filter = ''; grabState=null; }
        }
        
        if (res.landmarks?.length === 2 && presenting) {
          const p1 = res.landmarks[0][8], p2 = res.landmarks[1][8];
          zHist.push(Math.hypot(p1.x - p2.x, p1.y - p2.y)); if (zHist.length > 6) zHist.shift();
          if (zHist.length === 6) {
            const dz = zHist[5] - zHist[0];
            if (Math.abs(dz) > 0.07) setScale(p => Math.max(0.5, Math.min(dz > 0 ? p + 0.05 : p - 0.05, 1.9)));
          }
        } else { zHist = []; }
        
        if (res.landmarks?.length && !presenting) {
          const du = new DrawingUtils(ctx);
          for (const lm of res.landmarks) {
            du.drawConnectors(lm, GestureRecognizer.HAND_CONNECTIONS, { color: '#818cf8', lineWidth: 2 });
            du.drawLandmarks(lm, { color: '#34d399', lineWidth: 1, radius: 2.5 });
          }
        }
        ctx.restore();
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    init().then(cam);
    return () => { alive = false; cancelAnimationFrame(rafRef.current); videoRef.current?.srcObject?.getTracks().forEach(t => t.stop()); };
  }, [next, prev, presenting, camEnabled]);

  // AI Generate
  const handleGenerate = async e => {
    e.preventDefault(); if (!prompt.trim()) return;
    setGenerating(true); setGenError('');
    try {
      const res = await fetch('https://api.featherless.ai/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages: [
          { role: 'system', content: `Create a ${slideCount}-slide presentation. 
          Canvas Size: 1000x600 units. Offset {x:0, y:0} is exactly the center.
          Rules for Elements:
          - Heading at top (y: -150 to -80).
          - Text below heading (y: 0 to 150).
          - Images/Charts offset to sides (x: -250 or 250) or center (x: 0, y: 100).
          - NEVER overlap elements. Use distinct Y offsets.
          Return JSON array: [{"theme":"${selTheme}","speakerNotes":"...","elements":[{"id":"..","type":"heading|text|image","content":"..","imagePrompt":"..","align":"center","offset":{"x":0,"y":-80},"size":{"width":600,"height":100}}]}]` },
          { role: 'user', content: prompt }
        ], temperature: 0.7 })
      });
      let text = (await res.json()).choices[0].message.content.trim().replace(/```json|```/g, '').trim();
      const gen = JSON.parse(text);
      setSlides(gen.map((s, i) => ({
        id: Date.now() + i, theme: s.theme || selTheme, speakerNotes: s.speakerNotes || '',
        elements: distributeElements((s.elements || []).map(el => {
          const processed = { ...el, offset: el.offset || { x: 0, y: 0 }, size: el.size || { width: el.type === 'image' ? 500 : 420, height: el.type === 'image' ? 280 : 100 } };
          if (processed.type === 'image') {
            // Force reset any AI-hallucinated URLs to use the stable public endpoint
            delete processed.url;
            if (processed.imagePrompt) {
               if (pollinationsKey) {
                 processed.url = `https://image.pollinations.ai/prompt/${encodeURIComponent(processed.imagePrompt)}?width=800&height=450&nologo=true&key=${pollinationsKey}`;
               } else {
                 processed.url = `https://loremflickr.com/800/450/${encodeURIComponent(processed.imagePrompt.split(' ')[0])}?lock=${Math.floor(Math.random()*1000)}`;
               }
            }
          }
          return processed;
        }))
      })));
      setActive(0); setAiModal(false); setPrompt('');
    } catch { setGenError('Generation failed. Try a simpler prompt.'); }
    finally { setGenerating(false); }
  };

  const delEl = i => setSlides(p => { const n = [...p]; n[safeActive].elements = n[safeActive].elements.filter((_, ii) => ii !== i); return n; });
  // #3 Auto-Stylist (Smart Design Algorithm) ✅
  const autoStylist = () => {
    const cur = slides[safeActive];
    if (!cur?.elements?.length) return;
    
    setSlides(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const els = next[safeActive].elements;
      
      const headers = els.filter(e => e.type === 'heading');
      const visuals = els.filter(e => e.type === 'image' || e.type === '3d' || e.type === 'chart');
      const texts = els.filter(e => e.type === 'text');

      let currentY = -180;

      headers.forEach(h => {
        h.offset = { x: 0, y: currentY };
        h.align = 'center';
        h.size = { ...h.size, width: 750, height: 100 };
        currentY += 120;
      });

      if (visuals.length === 1) {
        visuals[0].offset = { x: 0, y: 0 };
        visuals[0].size = { width: 500, height: 300 };
      } else if (visuals.length > 1) {
        visuals.forEach((v, idx) => {
          v.offset = { x: (idx % 2 === 0 ? -220 : 220), y: Math.floor(idx/2) * 50 };
          v.size = { width: 380, height: 240 };
        });
      }

      texts.forEach((t, idx) => {
        t.offset = { x: 0, y: 160 + (idx * 60) };
        t.size = { ...t.size, width: 650, height: 80 };
        t.align = 'center';
      });

      return next;
    });
    speak("Styling complete. Your slide is now perfectly balanced.");
  };

  const updateEl = (i, patch) => setSlides(p => { const n = [...p]; n[safeActive].elements[i] = { ...n[safeActive].elements[i], ...patch }; return n; });
  const dupSlide = (i, e) => { e?.stopPropagation(); setSlides(p => { const n = [...p]; const c = JSON.parse(JSON.stringify(n[i])); c.id = Date.now(); n.splice(i + 1, 0, c); return n; }); setActive(i + 1); };
  const delSlide = (i, e) => { e?.stopPropagation(); if (slides.length <= 1) return; setSlides(p => p.filter((_, ii) => ii !== i)); setActive(a => Math.min(a, slides.length - 2)); };
  const changeTheme = t => { setSlides(p => { const n = [...p]; n[safeActive] = { ...n[safeActive], theme: t }; return n; }); setShowThemePicker(false); };
  const translateSlide = async () => {
    if (translating) return; setTranslating(true);
    try {
      const res = await fetch('https://api.featherless.ai/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: `Translate all 'content' fields to English. Keep JSON structure. Return only JSON array: ${JSON.stringify(slide.elements)}` }], temperature: 0.1 })
      });
      let text = (await res.json()).choices[0].message.content.trim().replace(/```json|```/g, '').trim();
      setSlides(p => { const n = [...p]; n[safeActive].elements = JSON.parse(text); return n; });
      setVoiceCmd('✅ Translated'); setTimeout(() => setVoiceCmd(null), 2500);
    } catch { setVoiceCmd('❌ Failed'); setTimeout(() => setVoiceCmd(null), 2500); }
    finally { setTranslating(false); }
  };

  const progress = slides.length > 1 ? (safeActive / (slides.length - 1)) * 100 : 100;

  const handleExportPNG = async () => {
    const el = document.getElementById('slide-canvas');
    if (!el) return;
    setVoiceCmd('📸 Exporting PNG...');
    try {
      const dataUrl = await toPng(el, { pixelRatio: 2, backgroundColor: '#000' });
      const link = document.createElement('a');
      link.download = `slide-${safeActive + 1}.png`;
      link.href = dataUrl;
      link.click();
      setVoiceCmd('✅ PNG Ready');
    } catch (e) { console.error(e); setVoiceCmd('❌ Export Failed'); }
    finally { setTimeout(() => setVoiceCmd(null), 2500); setShowExport(false); }
  };

  const handleExportPDF = async () => {
    const el = document.getElementById('slide-canvas');
    if (!el) return;
    setVoiceCmd('📄 Building PDF...');
    try {
      const pdf = new jsPDF('landscape', 'px', [1000, 562]);
      for (let i = 0; i < slides.length; i++) {
        setActive(i);
        // Wait for slide transition/render
        await new Promise(r => setTimeout(r, 400));
        const dataUrl = await toPng(el, { pixelRatio: 1.5, backgroundColor: '#000' });
        if (i > 0) pdf.addPage([1000, 562], 'landscape');
        pdf.addImage(dataUrl, 'PNG', 0, 0, 1000, 562);
      }
      pdf.save('presentation.pdf');
      setVoiceCmd('✅ PDF Saved');
    } catch (e) { console.error(e); setVoiceCmd('❌ PDF Failed'); }
    finally { setTimeout(() => setVoiceCmd(null), 2500); setShowExport(false); }
  };

  const handleImportPDFToEditor = async e => {
    const file = e.target.files[0];
    if (!file) return;
    setVoiceCmd('⏳ Importing PDF...');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      const newSlides = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        newSlides.push({
          id: `imp-pdf-${Date.now()}-${i}`,
          theme: slide?.theme || 'dark-cyber',
          speakerNotes: `Page ${i}`,
          elements: [{ id: `bg-${i}`, type: 'image', url: canvas.toDataURL('image/jpeg', 0.8), offset: { x: 0, y: 0 }, size: { width: 1000, height: 562 } }]
        });
      }
      setSlides(p => [...p, ...newSlides]);
      setVoiceCmd('✅ PDF Imported');
    } catch (err) { 
      console.error("PDF Import Failed:", err);
      setVoiceCmd('❌ Error: Check Console'); 
    }
    finally { setTimeout(() => setVoiceCmd(null), 2500); }
    e.target.value = '';
  };

  return (
    <div className="flex flex-col h-screen w-full bg-[#050505] text-white overflow-hidden relative print:h-auto" onClick={() => setShowThemePicker(false)}>
      {!presenting && <><div className="absolute -top-1/4 -left-1/4 w-[55%] h-[55%] bg-indigo-700/10 blur-[130px] rounded-full pointer-events-none" /><div className="absolute -bottom-1/4 -right-1/4 w-[50%] h-[50%] bg-violet-700/10 blur-[130px] rounded-full pointer-events-none" /></>}

      {/* HEADER */}
      {!presenting && (
        <header className="h-16 shrink-0 glass-panel border-b border-white/5 flex items-center justify-between px-5 z-20 print:hidden relative">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/8 transition-all cursor-pointer"><ArrowLeft className="w-4 h-4" /></button>
            <div className="w-px h-5 bg-white/10" />
            
            <button onClick={() => setShowSettings(!showSettings)} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${showSettings ? 'bg-white/15' : 'hover:bg-white/10'}`}>
               <Settings className={`w-4 h-4 ${showSettings ? 'text-white' : 'text-white/70'}`} />
            </button>
            <AnimatePresence>
              {showSettings && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
                  className="absolute top-14 left-1 w-80 bg-[#0d0d14] border border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden">
                  
                  {/* Header */}
                  <div className="px-4 py-3 border-b border-white/8">
                    <h3 className="text-white text-xs font-bold uppercase tracking-widest">⚙️ JediFlow Settings</h3>
                  </div>

                  <div className="p-3 flex flex-col gap-1 max-h-[80vh] overflow-y-auto">
                    {/* Section: Hardware */}
                    <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 px-1 pt-1 pb-0.5">Input Devices</p>
                    <button onClick={() => setCamEnabled(!camEnabled)} className="flex items-center justify-between p-2.5 rounded-xl hover:bg-white/5 transition-colors cursor-pointer">
                      <div className="flex items-center gap-2.5 text-white/80 text-sm">
                        {camEnabled ? <Camera className="w-4 h-4 text-indigo-400" /> : <CameraOff className="w-4 h-4 text-red-400" />}
                        Hand Gestures
                      </div>
                      <div className={`w-8 h-4.5 rounded-full transition-colors flex items-center px-0.5 ${camEnabled ? 'bg-indigo-500' : 'bg-white/15'}`}>
                        <div className={`w-3.5 h-3.5 bg-white rounded-full shadow transition-transform ${camEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                      </div>
                    </button>
                    <button onClick={() => setMicEnabled(!micEnabled)} className="flex items-center justify-between p-2.5 rounded-xl hover:bg-white/5 transition-colors cursor-pointer">
                      <div className="flex items-center gap-2.5 text-white/80 text-sm">
                        {micEnabled ? <Mic className="w-4 h-4 text-indigo-400" /> : <MicOff className="w-4 h-4 text-red-400" />}
                        Voice Commands
                      </div>
                      <div className={`w-8 h-4.5 rounded-full transition-colors flex items-center px-0.5 ${micEnabled ? 'bg-indigo-500' : 'bg-white/15'}`}>
                        <div className={`w-3.5 h-3.5 bg-white rounded-full shadow transition-transform ${micEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                      </div>
                    </button>
                    <button onClick={() => setEyeTracking(!eyeTracking)} className="flex items-center justify-between p-2.5 rounded-xl hover:bg-white/5 transition-colors cursor-pointer">
                      <div className="flex items-center gap-2.5 text-white/80 text-sm">
                        {eyeTracking ? <Eye className="w-4 h-4 text-amber-400" /> : <EyeOff className="w-4 h-4 text-white/30" />}
                        Eye Tracking (Experimental)
                      </div>
                      <div className={`w-8 h-4.5 rounded-full transition-colors flex items-center px-0.5 ${eyeTracking ? 'bg-amber-500' : 'bg-white/15'}`}>
                        <div className={`w-3.5 h-3.5 bg-white rounded-full shadow transition-transform ${eyeTracking ? 'translate-x-4' : 'translate-x-0'}`} />
                      </div>
                    </button>

                    {/* Section: API Keys */}
                    <div className="border-t border-white/8 my-1" />
                    <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 px-1 pt-1 pb-0.5">External Protocol Keys</p>
                    <div className="px-1 py-1">
                      <input type="password" value={pollinationsKey} onChange={e => { setPollinationsKey(e.target.value); localStorage.setItem('pollinations_key', e.target.value); }}
                        placeholder="Pollinations AI Key..." className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-[10px] text-white hover:border-white/20 focus:border-indigo-500 outline-none transition-all" />
                      <p className="text-[8px] text-white/30 mt-1 italic">Avoids 401 errors on image generation.</p>
                    </div>

                    {/* Section: JARVIS Voice */}
                    <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 px-1 pt-3 pb-0.5">🎙️ JARVIS Voice Intelligence</p>

                    {/* Language toggle */}
                    <div className="flex items-center justify-between px-2.5 py-2">
                      <span className="text-white/70 text-sm">Language</span>
                      <div className="flex rounded-lg overflow-hidden border border-white/10">
                        {['en', 'ru'].map(l => (
                          <button key={l} onClick={() => saveVoiceSetting('lang', l)}
                            className={`px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                              voiceSettings.lang === l ? 'bg-indigo-500 text-white' : 'text-white/40 hover:text-white'
                            }`}>
                            {l === 'en' ? '🇬🇧 EN' : '🇷🇺 RU'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Pitch slider */}
                    <div className="px-2.5 py-1.5">
                      <div className="flex justify-between mb-1">
                        <span className="text-white/60 text-xs">Voice Tone (Pitch)</span>
                        <span className="text-indigo-300 text-xs font-mono">{voiceSettings.pitch.toFixed(2)}</span>
                      </div>
                      <input type="range" min="0.1" max="2" step="0.05" value={voiceSettings.pitch}
                        onChange={e => saveVoiceSetting('pitch', e.target.value)}
                        className="w-full h-1 accent-indigo-500 cursor-pointer" />
                      <div className="flex justify-between text-[9px] text-white/20 mt-0.5">
                        <span>Low</span><span>High</span>
                      </div>
                    </div>

                    {/* Rate slider */}
                    <div className="px-2.5 py-1.5">
                      <div className="flex justify-between mb-1">
                        <span className="text-white/60 text-xs">Speech Speed</span>
                        <span className="text-indigo-300 text-xs font-mono">{voiceSettings.rate.toFixed(2)}x</span>
                      </div>
                      <input type="range" min="0.5" max="1.8" step="0.05" value={voiceSettings.rate}
                        onChange={e => saveVoiceSetting('rate', e.target.value)}
                        className="w-full h-1 accent-indigo-500 cursor-pointer" />
                      <div className="flex justify-between text-[9px] text-white/20 mt-0.5">
                        <span>Slow</span><span>Fast</span>
                      </div>
                    </div>

                    {/* Volume slider */}
                    <div className="px-2.5 py-1.5">
                      <div className="flex justify-between mb-1">
                        <span className="text-white/60 text-xs">Volume</span>
                        <span className="text-indigo-300 text-xs font-mono">{Math.round(voiceSettings.volume * 100)}%</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.05" value={voiceSettings.volume}
                        onChange={e => saveVoiceSetting('volume', e.target.value)}
                        className="w-full h-1 accent-indigo-500 cursor-pointer" />
                    </div>

                    {/* Voice picker */}
                    {availVoices.length > 0 && (
                      <div className="px-2.5 py-1.5">
                        <span className="text-white/60 text-xs block mb-1">Voice Profile</span>
                        <select
                          value={localStorage.getItem('jf_voice_name') || ''}
                          onChange={e => { localStorage.setItem('jf_voice_name', e.target.value); setVoiceSettings(getVoiceSettings()); }}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white/80 cursor-pointer outline-none">
                          <option value="">🤖 Auto-Select (Optimal)</option>
                          {availVoices.map(v => (
                            <option key={v.name} value={v.name} style={{ background: '#0d0d14' }}>
                              {v.name} ({v.lang})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Test button */}
                    <button onClick={() => speak('Good evening. I am JARVIS, your AI presentation assistant. All systems are operational, sir.')}
                      className="mx-2.5 mt-1 mb-2 py-2 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-bold hover:bg-indigo-500/25 transition-colors cursor-pointer flex items-center justify-center gap-2">
                      <Volume2 className="w-3.5 h-3.5" /> Run Voice Diagnostic
                    </button>

                    <div className="h-px bg-white/5 my-1" />

                    {/* Section: Persona #7 */}
                    <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 px-1 pt-1 pb-0.5">🎭 Persona (Audience Context)</p>
                    <div className="grid grid-cols-2 gap-1.5 p-1">
                      {['General', 'Investors', 'Creative', 'Kids', 'Tech'].map(p => (
                        <button key={p} onClick={() => setPersona(p)}
                          className={`px-2 py-1.5 rounded-lg text-[10px] font-bold transition-all border ${
                            persona === p ? 'bg-indigo-500 border-indigo-400 text-white shadow-lg' : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'
                          }`}>
                          {p}
                        </button>
                      ))}
                    </div>

                    {/* Section: Music #12 */}
                    <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 px-1 pt-3 pb-0.5">🎵 Ambience Music</p>
                    <div className="flex flex-wrap gap-1.5 p-1">
                      {Object.keys(VIBES).map(v => (
                        <button key={v} onClick={() => setVibe(v)}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all border ${
                            vibe === v ? 'bg-violet-500 border-violet-400 text-white shadow-lg' : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'
                          }`}>
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center ml-2"><Sparkles className="w-4 h-4 text-white" /></div>
            <p className="font-bold text-sm truncate max-w-[180px]">{presentation?.title || 'Presentation'}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-0.5 mr-1">
              <button onClick={undo} title="Undo (Ctrl+Z)" className="w-7 h-7 rounded-lg flex items-center justify-center text-white/30 hover:text-white hover:bg-white/8 cursor-pointer transition-all disabled:opacity-20" disabled={historyRef.current.length === 0}><Undo2 className="w-3.5 h-3.5" /></button>
              <button onClick={redo} title="Redo (Ctrl+Shift+Z)" className="w-7 h-7 rounded-lg flex items-center justify-center text-white/30 hover:text-white hover:bg-white/8 cursor-pointer transition-all disabled:opacity-20" disabled={futureRef.current.length === 0}><Redo2 className="w-3.5 h-3.5" /></button>
            </div>
            <button onClick={toggleJarvis} className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${jarvisOn ? 'bg-violet-500/25 border border-violet-500/50 text-violet-200 animate-pulse-glow' : 'bg-white/5 border border-white/10 text-white/60 hover:text-white'}`}>
              <Bot className="w-3.5 h-3.5" /> {jarvisOn ? 'JARVIS ACTIVE' : 'DEPLOY JARVIS'}
            </button>
            <button onClick={translateSlide} disabled={translating} className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-emerald-500/18 disabled:opacity-50 transition-colors">
              <Languages className="w-3.5 h-3.5" /> {translating ? '...' : 'Globalize'}
            </button>
            <button onClick={toggleRecord} className={`${recording ? 'bg-red-500/20 border border-red-500/60 text-red-200 animate-record-pulse' : 'bg-red-500 text-white shadow-[0_0_14px_rgba(239,68,68,0.3)]'} px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all`}>
              {recording ? <Check className="w-3.5 h-3.5" /> : <div className="w-2.5 h-2.5 rounded-full bg-white" />}{recording ? 'SAVING...' : 'CAPTURE'}
            </button>
            <button onClick={() => setAiModal(true)} className="glass-primary px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <Sparkles className="w-3.5 h-3.5 text-indigo-300" /> AI MISSION
            </button>
            <div className="relative">
              <button onClick={() => setShowExport(!showExport)} className="bg-white/5 border border-white/10 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 hover:bg-white/12 text-indigo-300 cursor-pointer transition-all">
                <Download className="w-3.5 h-3.5" /> Export
              </button>
              <AnimatePresence>
                {showExport && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                    className="absolute top-full mt-2 right-0 bg-[#0c0c0e]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl p-2 z-[100] min-w-[180px]">
                    <button onClick={handleExportPNG} className="w-full flex items-center gap-2.5 px-4 py-3 rounded-xl hover:bg-white/5 text-xs font-semibold text-white/70 hover:text-white transition-all">
                      <ImageIcon className="w-4 h-4 text-indigo-400" /> Export Slide (PNG)
                    </button>
                    <button onClick={handleExportPDF} className="w-full flex items-center gap-2.5 px-4 py-3 rounded-xl hover:bg-white/5 text-xs font-semibold text-white/70 hover:text-white transition-all">
                      <FileText className="w-4 h-4 text-red-400" /> Export Full (PDF)
                    </button>
                    <button onClick={() => {
                      const a = document.createElement('a'); 
                      a.href = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify({ title: presentation?.title || 'JediFlow Export', slides }, null, 2))}`;
                      a.download = `project-${Date.now()}.json`; a.click(); setShowExport(false);
                    }} className="w-full flex items-center gap-2.5 px-4 py-3 rounded-xl hover:bg-white/5 text-xs font-semibold text-white/70 hover:text-white transition-all">
                      <Upload className="w-4 h-4 text-emerald-400" /> Export Project (JSON)
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <button onClick={toggleFS} className="bg-indigo-600 border border-indigo-400 text-white shadow-[0_0_20px_rgba(79,70,229,0.4)] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-indigo-500 hover:scale-105 cursor-pointer transition-all active:scale-95">
              <Play className="w-4 h-4 fill-current" /> DEPLOY PROTOCOL
            </button>
          </div>
        </header>
      )}

      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* Background ambience for workspace (always present) */}
        {!presenting && <div className="absolute inset-0 bg-editor-console pointer-events-none z-0" />}

        {/* CANVA-STYLE LEFT PANEL */}
        {!presenting && (
          <div className="flex shrink-0 print:hidden relative z-10 glass-sidebar">
            {/* Icon Strip */}
            <div className="w-[64px] border-r border-white/5 flex flex-col items-center pt-3 gap-1 shrink-0 bg-black/20">
              {[
                { id: 'slides',   icon: LayoutDashboard, label: 'Slides' },
                { id: 'elements', icon: Square,          label: 'Elements' },
                { id: 'text',     icon: Type,            label: 'Text' },
                { id: 'ai',       icon: Sparkles,        label: 'AI' },
                { id: 'upload',   icon: Upload,          label: 'Upload' },
              ].map(tab => (
                <button key={tab.id} onClick={() => setSideTab(sideTab === tab.id ? null : tab.id)}
                  className={`w-[52px] h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-all duration-300
                    ${sideTab === tab.id ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/40 translate-x-1' : 'text-white/25 hover:text-white/60 hover:bg-white/5'}`}>
                  <tab.icon className="w-4 h-4" />
                  <span className="text-[6px] font-black uppercase tracking-tighter leading-none">{tab.label}</span>
                </button>
              ))}
              <div className="mt-auto mb-4 flex flex-col items-center gap-1">
                <button onClick={() => { const a = document.createElement('a'); a.href = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify({ title: presentation?.title, slides }, null, 2))}`; a.download = `${presentation?.title || 'jediflow'}.json`; a.click(); }}
                  className="w-[52px] h-10 rounded-xl flex flex-col items-center justify-center text-white/20 hover:text-white/50 hover:bg-white/5 cursor-pointer transition-all" title="Export JSON">
                  <Download className="w-3.5 h-3.5" /><span className="text-[6px] font-black uppercase">JSON</span>
                </button>
                <button onClick={() => setShowSettings(true)}
                  className="w-[52px] h-10 rounded-xl flex flex-col items-center justify-center text-white/20 hover:text-white/50 hover:bg-white/5 cursor-pointer transition-all" title="Settings">
                  <Settings className="w-3.5 h-3.5" /><span className="text-[6px] font-black uppercase">CORE</span>
                </button>
              </div>
            </div>

            {/* Content Panel */}
            <AnimatePresence mode="wait">
              {sideTab && (
                <motion.div key={sideTab} initial={{ width: 0, opacity: 0 }} animate={{ width: 280, opacity: 1 }} exit={{ width: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden bg-black/40 animate-scanning">
                  <div className="w-[280px] h-full flex flex-col overflow-y-auto p-4 gap-2">

                    {/* SLIDES TAB */}
                    {sideTab === 'slides' && <>
                      <div className="flex items-center justify-between px-2 py-2 mb-2">
                        <span className="hud-label">ACTIVE PROTOCALS</span>
                        <span className="text-[9px] font-black text-white/30 bg-white/5 px-2 py-0.5 rounded-full border border-white/5">{slides.length}</span>
                      </div>
                      <AnimatePresence>
                        {slides.map((s, i) => (
                          <SidebarCard key={s.id} slide={s} index={i} isActive={safeActive === i}
                            onSelect={() => setActive(i)} onDuplicate={e => dupSlide(i, e)} onDelete={e => delSlide(i, e)} />
                        ))}
                      </AnimatePresence>
                      <button onClick={() => setShowTemplates(true)}
                        className="mx-1 mt-4 py-3 rounded-2xl border-2 border-dashed border-white/5 text-white/20 hover:bg-indigo-500/10 hover:text-indigo-300 hover:border-indigo-500/20 text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer transition-all">
                        <LayoutDashboard className="w-4 h-4" /> Initialize New Module
                      </button>
                    </>}

                    {/* ELEMENTS TAB */}
                    {sideTab === 'elements' && <>
                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-1 pt-1">Shapes</span>
                      <div className="grid grid-cols-2 gap-2 mt-1">
                        {[
                          { key: 'square', icon: Square, label: 'Rectangle', color: '#6366f1' },
                          { key: 'circle', icon: Circle, label: 'Circle', color: '#a855f7' },
                        ].map(sh => (
                          <button key={sh.key} onClick={() => addEl(sh.key)}
                            className="flex flex-col items-center gap-2 p-4 rounded-xl border border-white/8 hover:border-indigo-500/30 hover:bg-white/4 cursor-pointer transition-all group">
                            <sh.icon className="w-6 h-6 group-hover:scale-110 transition-transform" style={{ color: sh.color }} />
                            <span className="text-[10px] font-bold text-white/40 group-hover:text-white">{sh.label}</span>
                          </button>
                        ))}
                      </div>
                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-1 mt-3">Images</span>
                      <button onClick={() => addEl('ai-image')}
                        className="glass-primary py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] transition-transform">
                        <Sparkles className="w-4 h-4 text-indigo-300" /> Generate AI Image
                      </button>
                      <button onClick={() => addEl('url-image')}
                        className="py-2.5 rounded-xl border border-white/10 text-xs font-semibold flex items-center justify-center gap-2 text-white/50 hover:text-white hover:border-white/20 cursor-pointer transition-all">
                        <LinkIcon className="w-3.5 h-3.5" /> Paste Image URL
                      </button>
                      <label className="py-2.5 rounded-xl border border-white/10 text-xs font-semibold flex items-center justify-center gap-2 text-white/50 hover:text-white hover:border-white/20 cursor-pointer transition-all">
                        <Upload className="w-3.5 h-3.5" /> Upload Image
                        <input type="file" className="hidden" accept="image/*" onChange={e => {
                          const file = e.target.files[0]; if (!file) return;
                          const reader = new FileReader();
                          reader.onload = ev => addElDirect({ id: `up-${Date.now()}`, type: 'image', url: ev.target.result, align: 'center', offset: { x: 0, y: 0 }, size: { width: 480, height: 270 } });
                          reader.readAsDataURL(file); e.target.value = '';
                        }} />
                      </label>
                                            {/* COLOR PALETTE */}
                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-1 mt-3">Elite Palette</span>
                      <div className="flex items-center gap-2 px-1 mt-1 mb-3">
                        {['#818cf8', '#f43f5e', '#10b981', '#fbbf24', '#ffffff'].map(c => (
                          <button key={c} onClick={() => setActiveColor(c)}
                            className={`w-6 h-6 rounded-full border-2 transition-all ${activeColor === c ? 'border-white scale-110 shadow-[0_0_10px_rgba(255,255,255,0.3)]' : 'border-transparent opacity-50 hover:opacity-100'}`}
                            style={{ backgroundColor: c }} />
                        ))}
                      </div>

                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-1 mt-3">Advanced Charts</span>
                      <div className="grid grid-cols-2 gap-2 mt-1">
                        <button onClick={() => addEl('chart-bar')}
                          className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-white/8 hover:border-indigo-500/30 hover:bg-white/4 cursor-pointer transition-all group">
                          <BarChart3 className="w-5 h-5 text-indigo-400 group-hover:scale-110 transition-transform" />
                          <span className="text-[9px] font-bold text-white/40">Bar Chart</span>
                        </button>
                        <button onClick={() => addEl('chart-pie')}
                          className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-white/8 hover:border-indigo-500/30 hover:bg-white/4 cursor-pointer transition-all group">
                          <PieChart className="w-5 h-5 text-purple-400 group-hover:scale-110 transition-transform" />
                          <span className="text-[9px] font-bold text-white/40">Pie Chart</span>
                        </button>
                      </div>
                      <button onClick={() => setSlides(p => { const n=[...p]; n[safeActive].bgVideo = 'https://cdn.pixabay.com/video/2021/08/04/83901-584749845_large.mp4'; return n; })}
                        className="py-2.5 rounded-xl border border-white/10 text-xs font-semibold flex items-center justify-center gap-2 text-white/50 hover:text-white hover:border-white/20 cursor-pointer transition-all">
                        <Play className="w-3.5 h-3.5" /> Cyber City Video
                      </button>
                      <button onClick={() => setSlides(p => { const n=[...p]; n[safeActive].bgVideo = 'https://cdn.pixabay.com/video/2020/05/25/40141-424606709_large.mp4'; return n; })}
                        className="py-2.5 rounded-xl border border-white/10 text-xs font-semibold flex items-center justify-center gap-2 text-white/50 hover:text-white hover:border-white/20 cursor-pointer transition-all">
                        <Play className="w-3.5 h-3.5" /> Cosmic Galaxy Video
                      </button>
                      <button onClick={() => setSlides(p => { const n=[...p]; delete n[safeActive].bgVideo; return n; })}
                        className="py-2.5 rounded-xl border border-red-500/10 text-xs font-semibold flex items-center justify-center gap-2 text-red-400 hover:text-red-300 hover:bg-red-500/5 cursor-pointer transition-all">
                        <Trash2 className="w-3.5 h-3.5" /> Remove Video
                      </button>
                    </>}

                    {/* TEXT TAB */}
                    {sideTab === 'text' && <>
                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-1 pt-1">Text Styles</span>
                      <button onClick={() => addEl('heading')} className="text-left p-4 rounded-xl border border-white/8 hover:border-indigo-500/30 hover:bg-white/4 cursor-pointer transition-all group">
                        <p className="text-2xl font-black text-white/70 group-hover:text-white leading-tight">Add heading</p>
                      </button>
                      <button onClick={() => addElDirect({ id: `sub-${Date.now()}`, type: 'heading', content: 'Subheading', align: 'center', color: 'text-white/80', offset: { x: 0, y: 0 }, size: { width: 400, height: 80 } })}
                        className="text-left p-4 rounded-xl border border-white/8 hover:border-indigo-500/30 hover:bg-white/4 cursor-pointer transition-all group">
                        <p className="text-lg font-bold text-white/50 group-hover:text-white">Add subheading</p>
                      </button>
                      <button onClick={() => addEl('text')} className="text-left p-4 rounded-xl border border-white/8 hover:border-indigo-500/30 hover:bg-white/4 cursor-pointer transition-all group">
                        <p className="text-sm text-white/35 group-hover:text-white/70">Add body text</p>
                      </button>
                      <div className="mt-2 border-t border-white/8 pt-3">
                        <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest px-1">AI Text</span>
                        <button onClick={() => { const t = window.prompt('Describe what text you need:'); if (t) smartEdit(`Write this text on the slide: ${t}`); }}
                          className="mt-2 w-full glass-primary py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                          <Sparkles className="w-3.5 h-3.5 text-indigo-300" /> ✨ Magic Text
                        </button>
                      </div>
                    </>}

                    {/* AI TAB */}
                    {sideTab === 'ai' && <>
                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-1 pt-1">AI Tools</span>
                      <button onClick={() => setAiModal(true)}
                        className="glass-primary py-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] transition-transform">
                        <Sparkles className="w-5 h-5 text-indigo-300" /> Generate Presentation
                      </button>
                      <button onClick={toggleJarvis}
                        className={`py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all border
                          ${jarvisOn ? 'bg-violet-500/20 border-violet-500/50 text-violet-200 animate-pulse-glow' : 'border-white/10 text-white/50 hover:text-white hover:border-white/20'}`}>
                        <Bot className="w-4 h-4" /> {jarvisOn ? '🟢 JARVIS Active' : 'Start JARVIS'}
                      </button>
                      <button onClick={translateSlide} disabled={translating}
                        className="py-3 rounded-xl border border-emerald-500/25 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:bg-emerald-500/10 disabled:opacity-50 transition-all">
                        <Languages className="w-4 h-4" /> {translating ? 'Translating…' : 'Translate to English'}
                      </button>
                      <div className="mt-2 border-t border-white/8 pt-3">
                        <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest px-1">Quick AI Edit</span>
                        <p className="text-[10px] text-white/20 px-1 mt-1 mb-2">Speak a command or type below</p>
                        <form onSubmit={e => { e.preventDefault(); const val = e.target.cmd.value.trim(); if (val) { smartEdit(val); e.target.cmd.value = ''; } }} className="flex gap-1.5">
                          <input name="cmd" placeholder="e.g. add chart about sales" className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-white/20 focus:outline-none focus:border-indigo-500/40" />
                          <button type="submit" className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center cursor-pointer hover:bg-indigo-500/30">
                            <Send className="w-3.5 h-3.5 text-indigo-300" />
                          </button>
                        </form>
                      </div>
                    </>}

                    {/* UPLOAD TAB */}
                    {sideTab === 'upload' && <>
                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-1 pt-1">Upload</span>
                      <label className="flex flex-col items-center gap-3 py-10 rounded-2xl border-2 border-dashed border-white/10 hover:border-indigo-500/30 hover:bg-white/3 cursor-pointer transition-all group">
                        <Upload className="w-8 h-8 text-white/15 group-hover:text-indigo-300 transition-colors" />
                        <span className="text-xs font-semibold text-white/30 group-hover:text-white">Drop image or click</span>
                        <input type="file" className="hidden" accept="image/*" onChange={e => {
                          const file = e.target.files[0]; if (!file) return;
                          const reader = new FileReader();
                          reader.onload = ev => addElDirect({ id: `up-${Date.now()}`, type: 'image', url: ev.target.result, align: 'center', offset: { x: 0, y: 0 }, size: { width: 480, height: 270 } });
                          reader.readAsDataURL(file); e.target.value = '';
                        }} />
                      </label>
                      <div className="mt-2 border-t border-white/8 pt-3">
                        <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest px-1">Import</span>
                        <label className="mt-2 flex items-center gap-2 py-3 px-4 rounded-xl border border-white/10 text-xs font-semibold text-white/40 hover:text-white hover:border-white/20 cursor-pointer transition-all">
                          <Download className="w-3.5 h-3.5" /> Import JSON Presentation
                          <input type="file" className="hidden" accept=".json" onChange={e => {
                            const file = e.target.files[0]; if (!file) return;
                            const reader = new FileReader();
                            reader.onload = ev => { try { const d = JSON.parse(ev.target.result); setSlides(d.slides || d); setActive(0); } catch {} };
                            reader.readAsText(file); e.target.value = '';
                          }} />
                        </label>
                        <label className="mt-2 flex items-center gap-2 py-3 px-4 rounded-xl border border-white/10 text-xs font-semibold text-white/40 hover:text-white hover:border-white/20 cursor-pointer transition-all">
                          <FileText className="w-3.5 h-3.5 text-red-400" /> Import PDF Pages
                          <input type="file" className="hidden" accept=".pdf" onChange={handleImportPDFToEditor} />
                        </label>
                      </div>
                    </>}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* MAIN */}
        <main className={`flex-1 flex items-center justify-center relative min-w-0 ${presenting ? 'p-0 bg-black' : 'p-6 lg:p-10'}`}>
          {/* Speaker notes (editor mode) - Tactical Briefing HUD */}
          {showNotes && !presenting && slide?.speakerNotes !== undefined && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 w-[560px] max-w-[95%] hud-panel rounded-2xl p-5 shadow-2xl animate-fade-in print:hidden overflow-hidden">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
                  <MessageSquare className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="flex flex-col">
                  <span className="hud-label tracking-[0.3em]">Tactical Briefing</span>
                  <span className="text-[8px] font-black text-white/20 uppercase">Intelligence Unit: JARVIS-01</span>
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  <button onClick={() => speak(slide.speakerNotes)} className="bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 px-4 py-1.5 rounded-xl hover:bg-indigo-500/30 transition-all text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                    <Volume2 className="w-3.5 h-3.5" /> Deploy Narration
                  </button>
                  <button onClick={() => setShowNotes(false)} className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 text-white/20 hover:text-white transition-all flex items-center justify-center"><X className="w-4 h-4" /></button>
                </div>
              </div>
              <textarea 
                value={slide.speakerNotes}
                onChange={e => setSlides(p => { const n=[...p]; n[safeActive].speakerNotes = e.target.value; return n; })}
                placeholder="Awaiting mission directives... JARVIS is ready to narrate."
                className="w-full bg-black/40 border border-white/5 rounded-xl p-4 text-sm text-indigo-100/90 placeholder-white/10 outline-none focus:border-indigo-500/30 resize-none min-h-[120px] font-medium leading-relaxed" />
            </div>
          )}

          <motion.div animate={{ scale }} transition={{ type: 'spring', damping: 26, stiffness: 280 }}
            className={`relative ${presenting ? 'w-screen h-screen' : 'w-full max-w-5xl'}`}
            style={!presenting ? { aspectRatio: '16/9' } : {}}>

            <AnimatePresence mode="wait">
              <motion.div key={slide?.id || safeActive} id="slide-canvas"
                initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
                className={`w-full h-full rounded-3xl border shadow-2xl relative overflow-hidden
                  ${getThemeClass(slide?.theme, vfxMode)} ${presenting ? 'rounded-none border-none' : ''}`}>
                
                {/* ⭐4 Fact-Checker Live HUD (Pro Master Version) */}
                {verifiedSlide === safeActive && (
                  <div className="absolute top-8 left-8 z-50 animate-fade-in pointer-events-none group">
                    <div className="flex flex-col gap-2">
                      <div className="px-4 py-2 bg-emerald-500/10 backdrop-blur-xl border border-emerald-500/30 rounded-2xl flex items-center gap-3 shadow-[0_0_30px_rgba(52,211,153,0.15)] relative overflow-hidden">
                        
                        <div className="relative">
                          <div className="w-2.5 h-2.5 bg-emerald-400 rounded-full animate-ping opacity-75 absolute inset-0" />
                          <div className="w-2.5 h-2.5 bg-emerald-400 rounded-full relative shadow-[0_0_10px_#34d399]" />
                        </div>
                        
                        <div className="flex flex-col">
                          <span className="text-[11px] font-black text-white uppercase tracking-[0.2em]">Live Verification</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] font-bold text-emerald-400/80 uppercase">Truth Score:</span>
                            <span className="text-[9px] font-black text-emerald-400">98.4%</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 px-2">
                        <div className="h-[1px] w-8 bg-emerald-500/30" />
                        <span className="text-[8px] font-bold text-white/30 uppercase tracking-tighter">Verified by JARVIS Intelligence</span>
                      </div>
                    </div>
                  </div>
                )}

                {slide?.theme === 'matrix' && <div className="absolute inset-0 bg-[url('https://c.tenor.com/f04gRjZ_HRAAAAAC/matrix-code.gif')] opacity-10 mix-blend-screen pointer-events-none" />}
                <div className="absolute inset-0 bg-gradient-to-br from-white/[0.025] to-transparent pointer-events-none" />

                {slide?.theme === 'plasma' && <div className="absolute inset-0 bg-gradient-to-tr from-pink-500/10 via-purple-500/10 to-indigo-500/10 animate-liquid-plasma pointer-events-none" />}
                
                {slide?.bgVideo && (
                  <video src={slide.bgVideo} autoPlay loop muted playsInline className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none rounded-[inherit] mix-blend-screen" />
                )}

                {/* Drawing / Pencil Layer */}
                <DrawingLayer 
                  active={pencilMode !== 'off'} 
                  mode={pencilMode}
                  color={pencilMode === 'draw' ? activeColor : (slide?.theme === 'minimal-light' ? '#0f172a' : '#818cf8')} 
                  initialData={slide?.sketch}
                  onSave={data => setSlides(p => { const n=[...p]; n[safeActive].sketch = data; return n; })}
                />

                {/* Elements */}
                <div className="absolute inset-0" style={{ overflow: presenting ? 'hidden' : 'visible' }}>
                  {(slide.elements || []).map((el, i) => (
                    <ElementWrapper 
                      key={el.id} el={el} i={i} 
                      presenting={presenting} 
                      updateEl={updateEl} 
                      delEl={delEl} 
                      onConfig={setActiveElConfig} 
                      gazeTarget={gazeTarget} 
                      simValue={slide?.elements?.find(s => s.type === 'slider')?.value}
                    />
                  ))}
                </div>

                {/* Slide counter */}
                <div className={`absolute bottom-3 right-4 slide-counter pointer-events-none ${presenting ? 'text-white/30 text-xs' : 'text-white/20 text-[10px]'}`}>
                  {safeActive + 1} / {slides.length}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Theme Picker Under Slide (#7 Repositioned) */}
            {!presenting && (
              <div className="absolute -bottom-10 left-0 flex items-center gap-2 z-50 p-1" onClick={e => e.stopPropagation()}>
                <button onClick={() => setShowThemePicker(v => !v)} 
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition-all cursor-pointer">
                  <Palette className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">Theme: {THEMES.find(t => t.id === slide?.theme)?.label || 'None'}</span>
                </button>

                <div className="flex items-center gap-3 ml-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10">
                  <span className="text-[9px] font-black text-white/40 uppercase tracking-widest">Scale: {Math.round(scale * 100)}%</span>
                  <input type="range" min="0.5" max="1.5" step="0.05" value={scale} 
                    onChange={e => setScale(parseFloat(e.target.value))}
                    className="w-24 accent-indigo-500 h-1 rounded-full cursor-pointer opacity-60 hover:opacity-100 transition-opacity" />
                </div>
                
                <AnimatePresence>
                  {showThemePicker && (
                    <motion.div initial={{ opacity: 0, x: -10, scale: 0.95 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: -10, scale: 0.95 }}
                      className="flex items-center gap-1.5 bg-[#0c0c0e]/80 backdrop-blur-md border border-white/10 rounded-full px-2 py-1 shadow-xl">
                      {THEMES.map(t => (
                        <button key={t.id} onClick={() => { changeTheme(t.id); setShowThemePicker(false); }}
                          title={t.label}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-all border shrink-0 ${
                            slide?.theme === t.id ? 'border-white/40 scale-110 shadow-lg' : 'border-transparent hover:border-white/20'
                          }`}
                          style={{ background: t.dot }}>
                          <div className={`w-1 h-1 rounded-full bg-white shadow ${slide?.theme === t.id ? 'opacity-100' : 'opacity-0'}`} />
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Nav arrows (always visible, editor + presenter) */}
            <>
              <button className="slide-nav-btn" style={{ left: presenting ? '16px' : '-50px' }} onClick={prev} disabled={safeActive === 0}><ChevronLeft className="w-5 h-5" /></button>
              <button className="slide-nav-btn" style={{ right: presenting ? '16px' : '-50px' }} onClick={next} disabled={safeActive === slides.length - 1}><ChevronRight className="w-5 h-5" /></button>
            </>
          </motion.div>

          {/* Creator toolbar (Master Laser Grab enabled) ⭐4 */}
          {!presenting && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 hud-panel rounded-[2rem] px-4 py-2 flex items-center gap-1 shadow-2xl z-20 animate-float print:hidden">
              <div className="flex items-center gap-1 mr-2 px-2 border-r border-white/5">
                <Layout className="w-4 h-4 text-white/20" />
                <span className="hud-label !text-white/20">Tools</span>
              </div>
              <button className="toolbar-btn" data-type="heading" onClick={() => addEl('heading')} title="Heading"><Type className="w-4 h-4" /><span>Heading</span></button>
              <button className="toolbar-btn" data-type="text" onClick={() => addEl('text')} title="Text"><AlignLeft className="w-4 h-4" /><span>Text</span></button>
              <div className="toolbar-divider" />
              <button className="toolbar-btn" data-type="ai-image" onClick={() => addEl('ai-image')} title="AI Image" style={{ color: '#818cf8' }}><Sparkles className="w-4 h-4" /><span>AI Photo</span></button>
              <button className="toolbar-btn" data-type="url-image" onClick={() => addEl('url-image')} title="URL Photo" style={{ color: '#34d399' }}><LinkIcon className="w-4 h-4" /><span>URL Photo</span></button>
              <div className="toolbar-divider" />
              <button className="toolbar-btn" data-type="square" onClick={() => addEl('square')} title="Rectangle"><Square className="w-4 h-4" /><span>Box</span></button>
              <button className="toolbar-btn" data-type="circle" onClick={() => addEl('circle')} title="Circle"><Circle className="w-4 h-4" /><span>Circle</span></button>
              <div className="toolbar-divider" />
              <button className="toolbar-btn" data-type="chart" onClick={() => addEl('chart')} title="Chart" style={{ color: '#fb923c' }}><BarChart className="w-4 h-4" /><span>Chart</span></button>
              <button className="toolbar-btn" data-type="3d" onClick={() => addEl('3d')} title="3D" style={{ color: '#f472b6' }}><Layers className="w-4 h-4" /><span>3D</span></button>
              <button className="toolbar-btn" data-type="slider" onClick={() => addEl('slider')} title="Simulation" style={{ color: '#fbbf24' }}><ArrowLeft className="w-4 h-4 rotate-x-90" /><span>Sim</span></button>
              <div className="toolbar-divider" />
              <button className={`toolbar-btn ${vfxMode ? 'text-indigo-400 bg-white/10 shadow-[0_0_15px_rgba(129,140,248,0.4)]' : ''}`} onClick={() => setVfxMode(!vfxMode)} title="Cinematic VFX (⭐4)">
                <Palette className="w-4 h-4" /><span>VFX</span>
              </button>
              <button className="toolbar-btn text-amber-400" onClick={autoStylist} title="Beautify">
                <Sparkles className="w-4 h-4" /><span>Magic</span>
              </button>
              <div className="toolbar-divider" />
              <button className={`toolbar-btn ${pencilMode === 'draw' ? 'text-indigo-400 bg-white/10 shadow-[0_0_15px_rgba(129,140,248,0.2)]' : ''}`} 
                style={pencilMode === 'draw' ? { color: activeColor } : {}}
                onClick={() => setPencilMode(p => p==='draw'?'off':'draw')} title="Pencil">
                <Pencil className="w-4 h-4" /><span>Sketch</span>
              </button>
              <button className={`toolbar-btn ${pencilMode === 'erase' ? 'text-rose-400 bg-white/10' : ''}`} onClick={() => setPencilMode(p => p==='erase'?'off':'erase')} title="Eraser">
                <X className="w-4 h-4" /><span>Eraser</span>
              </button>
            </div>
          )}

          {/* Captions */}
          <AnimatePresence>
            {captions && showCaptions && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="absolute bottom-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
                <div className="bg-black/80 backdrop-blur-xl border border-white/10 px-5 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2.5">
                  <Subtitles className="w-4 h-4 text-indigo-400 shrink-0" />
                  <p className="text-base font-medium text-white">{captions}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* HUD */}
        <div className={`absolute bottom-5 right-5 flex flex-col gap-2 z-30 items-end print:hidden ${presenting ? 'opacity-20 hover:opacity-100 transition-opacity' : ''}`}>
          {!presenting && (
            <div className="flex flex-col gap-1.5 items-end">
              <div className="glass-panel px-3 py-1.5 rounded-full flex items-center gap-3 bg-white/5 border-white/5 shadow-inner">
                <span className="text-[8px] font-black uppercase text-white/40 tracking-widest">Zoom</span>
                <input type="range" min="0.5" max="1.5" step="0.05" value={scale} onChange={e => setScale(parseFloat(e.target.value))} className="w-20 h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-indigo-500" />
                <span className="text-[9px] font-mono text-indigo-300 w-8 text-right font-bold">{Math.round(scale * 100)}%</span>
              </div>
              <div className="flex gap-1.5 mt-1">
                <button onClick={() => setShowNotes(v => !v)} className={`glass-panel px-2.5 py-1 rounded-full flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider cursor-pointer ${showNotes ? 'text-amber-300' : 'text-white/25'}`}>
                  <MessageSquare className="w-2.5 h-2.5" /> Notes
                </button>
                <button onClick={() => setShowCaptions(v => !v)} className={`glass-panel px-2.5 py-1 rounded-full flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider cursor-pointer ${showCaptions ? 'text-indigo-300' : 'text-white/25'}`}>
                  <Subtitles className="w-2.5 h-2.5" /> Captions
                </button>
              </div>
            </div>
          )}
          {presenting && (
            <button onClick={() => setShowQR(true)} className="glass-panel px-3 py-1.5 rounded-full flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider cursor-pointer bg-white/5 hover:bg-white/10 text-white shadow-lg pointer-events-auto">
              <LinkIcon className="w-3 h-3" /> Share Live
            </button>
          )}
          {aiEditing && <div className="glass-panel px-3 py-2 rounded-xl flex items-center gap-2 bg-indigo-500/10 border-indigo-400/20 shadow-[0_0_20px_rgba(99,102,241,0.1)]"><Loader2 className="w-3.5 h-3.5 text-indigo-400 animate-spin" /><span className="hud-label">AI MISSION CORE PROCESSING...</span></div>}
          {jarvisOn && <div className="glass-panel px-3 py-2 rounded-xl flex items-center gap-2 bg-violet-500/10 border-violet-400/30 animate-pulse-glow shadow-[0_0_25px_rgba(139,92,246,0.15)]"><Bot className="w-3.5 h-3.5 text-violet-300" /><span className="hud-label">NEURAL PROCESSOR ONLINE</span></div>}
          {voiceCmd && <div className="glass-panel px-3 py-2 rounded-xl flex items-center gap-2 bg-black/60 border-white/5"><Volume2 className="w-3.5 h-3.5 text-indigo-400 animate-pulse" /><span className="text-[10px] font-black uppercase tracking-widest text-white/90">{voiceCmd}</span></div>}
          {!voiceCmd && voiceOk && <div className="glass-panel px-2.5 py-1.5 rounded-xl flex items-center gap-2 bg-white/5 border-white/5 opacity-40"><Mic className="w-3 h-3 text-white" /><span className="text-[9px] font-black uppercase tracking-widest">Protocol Ready</span></div>}
          {gesture && <div className="glass-panel px-3 py-2 rounded-xl flex items-center gap-2 bg-emerald-500/5 border-emerald-500/20 shadow-[0_0_20px_rgba(52,211,153,0.1)]"><Hand className="w-3.5 h-3.5 text-emerald-400 animate-bounce" /><span className="hud-label !text-emerald-400">{gesture}</span></div>}
          {/* Camera preview: Hiding off-screen instead of opacity-0 to ensure browser doesn't throttle vision logic in FS */}
          <div className={`w-52 glass-panel rounded-2xl overflow-hidden border-white/8 shadow-2xl transition-all duration-500 fixed ${presenting ? 'top-[-500px] left-[-500px]' : 'relative opacity-100'}`} style={{ aspectRatio: '16/9' }}>
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none object-cover" style={{ transform: 'scaleX(-1)' }} />
            {visionOk
              ? <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/5 animate-fade-in"><div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_10px_#34d399]" /><span className="text-[8px] font-black uppercase text-emerald-400 tracking-widest">Optic Tracking Engaged</span></div>
              : <div className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-lg"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>
            }
          </div>
        </div>
      </div>

      {/* Laser Pointer (Native DOM for 60fps) */}
      <audio ref={audioRef} loop />
      {/* Moved inside main container and added pointer-events-auto for use within fullscreen. Added presenter hide logic. */}
      <div id="native-laser" className={`fixed rounded-full pointer-events-none z-[1000] transition-opacity duration-300 flex items-center justify-center w-3 h-3 bg-red-500 shadow-[0_0_24px_6px_rgba(239,68,68,0.8)] opacity-0`}
        style={{ transform: 'translate(-50%, -50%)', top: '50vh', left: '50vw' }}>
        <Hand id="native-laser-hand" className="w-3.5 h-3.5 text-white/90" style={{ display: 'none' }} />
      </div>

      {/* Presenter overlays */}
      {presenting && showNotes && slide?.speakerNotes !== undefined && (
        <div className="presenter-notes-hud animate-fade-in pointer-events-auto text-center border-indigo-500/30 bg-indigo-950/95 shadow-[0_0_60px_rgba(79,70,229,0.4)]">
          <div className="flex flex-col items-center justify-center gap-6 mb-8">
            <button onClick={() => { 
                const textToSpeak = slides[safeActive]?.speakerNotes;
                if (textToSpeak) {
                   speechSynthesis.cancel();
                   speak(textToSpeak);
                }
                else speak("No tactical briefing available for this module, sir.");
               }} className="group relative glass-primary px-8 py-3 rounded-2xl text-xs font-black uppercase tracking-[0.3em] flex items-center gap-3 hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(129,140,248,0.3)] border border-indigo-400/40">
              <div className="absolute inset-0 bg-indigo-500/20 blur-xl group-hover:bg-indigo-500/40 transition-all rounded-2xl -z-10" />
              <Volume2 className="w-5 h-5 text-indigo-300 animate-pulse" /> 
              <span>Deploy JARVIS Briefing</span>
            </button>
            <div className="h-px w-24 bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent" />
          </div>
          <p className="text-2xl font-black leading-relaxed drop-shadow-2xl mx-auto max-w-5xl text-indigo-50/90 tracking-tight">{slides[safeActive]?.speakerNotes}</p>
        </div>
      )}
      {presenting && <div className="presenter-progress"><div className="presenter-progress-fill" style={{ width: `${progress}%` }} /></div>}

      {/* QR Code Sharing Modal */}
      <AnimatePresence>
        {showQR && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setShowQR(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 16 }}
              onClick={e => e.stopPropagation()}
              className="bg-[#0c0c0e] border border-white/10 rounded-3xl shadow-2xl p-8 max-w-sm text-center">
              <div className="w-16 h-16 rounded-2xl bg-indigo-500/15 text-indigo-400 mx-auto flex items-center justify-center mb-4 border border-indigo-500/25">
                <LinkIcon className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">Scan to follow along</h3>
              <p className="text-xs text-white/50 mb-6 leading-relaxed">View this presentation on your mobile device in real-time.</p>
              <div className="bg-white p-4 rounded-xl inline-block mx-auto mb-6">
                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(window.location.href)}&margin=0`} alt="QR Code" className="w-48 h-48 rounded" />
              </div>
              <button onClick={() => setShowQR(false)} className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 font-semibold transition-colors cursor-pointer">Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Modal */}
      <AnimatePresence>
        {aiModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/65 backdrop-blur-lg z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 16 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-xl bg-[#0c0c0e] border border-white/10 rounded-3xl shadow-[0_40px_80px_rgba(0,0,0,0.6)] overflow-hidden">
              <div className="relative p-7">
                <div className="absolute top-0 inset-x-0 h-24 bg-indigo-600/12 blur-[40px] pointer-events-none" />
                <button onClick={() => !generating && setAiModal(false)} className="absolute top-5 right-5 text-white/30 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
                <div className="flex items-center gap-3 mb-6 relative">
                  <div className="w-10 h-10 rounded-xl glass-primary flex items-center justify-center shrink-0"><Sparkles className="text-indigo-300 w-5 h-5" /></div>
                  <div><h3 className="text-lg font-bold">AI Presentation Builder</h3><p className="text-xs text-white/40">Generates slides, images &amp; speaker notes</p></div>
                </div>
                <form onSubmit={handleGenerate} className="flex flex-col gap-4 relative">
                  <textarea value={prompt} onChange={e => setPrompt(e.target.value)} disabled={generating}
                    placeholder="e.g. 'A startup pitch for a hands-free AI presentation tool at LovHack hackathon'"
                    className="w-full h-24 bg-white/4 border border-white/10 rounded-2xl p-4 text-white text-sm placeholder-white/25 focus:outline-none focus:border-indigo-500/50 resize-none transition-all" />
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white/4 border border-white/8 rounded-xl p-3.5">
                      <label className="text-[10px] uppercase font-bold text-white/40 tracking-wider mb-2 block">Slides: {slideCount}</label>
                      <input type="range" min="1" max="10" value={slideCount} onChange={e => setSlideCount(+e.target.value)} className="w-full accent-indigo-500" />
                    </div>
                    <div className="bg-white/4 border border-white/8 rounded-xl p-3.5">
                      <label className="text-[10px] uppercase font-bold text-white/40 tracking-wider mb-2 block">Theme</label>
                      <select value={selTheme} onChange={e => setSelTheme(e.target.value)} className="w-full bg-transparent text-white text-sm outline-none">
                        {THEMES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                      </select>
                    </div>
                  </div>
                  {genError && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2.5">{genError}</p>}
                  <div className="flex justify-end">
                    <button type="submit" disabled={generating || !prompt.trim()} className="glass-primary px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 disabled:opacity-40 cursor-pointer hover:scale-105 transition-transform">
                      {generating ? <><Loader2 className="w-4 h-4 animate-spin text-indigo-300" />Building…</> : <><Send className="w-4 h-4 text-indigo-300" />Generate</>}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Configuration Modal */}
      <AnimatePresence>
        {activeElConfig !== null && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-[200] flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="w-full max-w-md bg-[#0c0c0e] border border-white/10 rounded-3xl p-7 shadow-2xl">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Settings className="w-5 h-5 text-amber-400" /> 
                Configure {slides[safeActive].elements[activeElConfig].type.toUpperCase()}
              </h3>
              
              <div className="space-y-4 mb-6">
                <div>
                  <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest block mb-2">
                    {slides[safeActive].elements[activeElConfig].type === '3d' ? 'Spline Scene URL' : 'Data Labels (comma separated)'}
                  </label>
                  {slides[safeActive].elements[activeElConfig].type === '3d' ? (
                    <input className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:border-indigo-500 outline-none"
                      value={slides[safeActive].elements[activeElConfig].url}
                      onChange={e => updateEl(activeElConfig, { url: e.target.value })} />
                  ) : (
                    <input className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:border-indigo-500 outline-none"
                      value={slides[safeActive].elements[activeElConfig].labels?.join(', ') || ''}
                      onChange={e => updateEl(activeElConfig, { labels: e.target.value.split(',').map(s=>s.trim()) })} />
                  )}
                </div>
                
                {slides[safeActive].elements[activeElConfig].type === 'chart' && (
                  <div>
                    <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest block mb-2">Data Values (comma separated)</label>
                    <input className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:border-indigo-500 outline-none"
                      value={slides[safeActive].elements[activeElConfig].data?.join(', ') || ''}
                      onChange={e => updateEl(activeElConfig, { data: e.target.value.split(',').map(s=>Number(s.trim())) })} />
                  </div>
                )}
              </div>
              
              <button onClick={() => setActiveElConfig(null)} className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors">Save & Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide Template Picker */}
      <AnimatePresence>
        {showTemplates && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setShowTemplates(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.92, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 10 }}
              onClick={e => e.stopPropagation()}
              className="bg-[#0c0c0e] border border-white/10 rounded-3xl shadow-2xl p-6 w-full max-w-md">
              <h3 className="text-lg font-bold mb-1">New Slide</h3>
              <p className="text-xs text-white/35 mb-5">Choose a template to get started</p>
              <div className="grid grid-cols-2 gap-3">
                {SLIDE_TEMPLATES.map(tmpl => {
                  const Icon = tmpl.icon;
                  return (
                    <button key={tmpl.id}
                      onClick={() => {
                        const now = Date.now();
                        const els = JSON.parse(JSON.stringify(tmpl.elements)).map((el, i) => ({ ...el, id: `${tmpl.id}-${now}-${i}` }));
                        setSlides(p => [...p, { id: now, theme: slide?.theme || 'dark-cyber', speakerNotes: '', elements: els }]);
                        setActive(slides.length);
                        setShowTemplates(false);
                      }}
                      className="flex flex-col items-center gap-3 p-5 rounded-2xl border border-white/8 hover:border-indigo-500/40 hover:bg-white/4 transition-all cursor-pointer group">
                      <div className="w-10 h-10 rounded-xl bg-white/5 group-hover:bg-indigo-500/15 border border-white/10 group-hover:border-indigo-500/30 flex items-center justify-center text-white/40 group-hover:text-indigo-300 transition-all">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-white/60 group-hover:text-white">{tmpl.label}</span>
                    </button>
                  );
                })}
              </div>
              <button onClick={() => setShowTemplates(false)} className="w-full mt-4 text-center text-xs text-white/25 hover:text-white/45 cursor-pointer transition-colors">Cancel</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
