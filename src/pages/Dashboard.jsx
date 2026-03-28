import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Plus, Edit3, Trash2, Upload, Download, LogOut, Clock, Presentation, MoreVertical, X, Check, FileText, Bot } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';

// Configure pdfjs worker
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`;

const THEMES_META = {
  'dark-cyber':    { label: 'Cyberpunk', color: '#6366f1' },
  'matrix':        { label: 'Matrix',    color: '#22c55e' },
  'minimal-light': { label: 'Light',     color: '#94a3b8' },
  'synthwave':     { label: 'Synthwave', color: '#e6007e' },
  'glassmorphism': { label: 'Glass',     color: '#818cf8' },
  'corporate':     { label: 'Corporate', color: '#475569' },
};

export default function Dashboard({ user, presentations, onCreate, onOpen, onRename, onDelete, onImport, onLogout }) {
  const [renameId, setRenameId] = useState(null);
  const [renameVal, setRenameVal] = useState('');
  const [menuId, setMenuId] = useState(null);
  const importRef = useRef(null);

  const handleCreate = () => {
    const title = 'Untitled Presentation ' + (presentations.length + 1);
    const pres = onCreate(title);
    onOpen(pres);
  };

  const handleImport = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        const pres = onImport(data);
        if (pres) onOpen(pres);
      } catch { alert('Invalid JSON file'); }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportPDF = async e => {
    const file = e.target.files[0];
    if (!file) return;
    
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      const newSlides = [];
      
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({ canvasContext: context, viewport }).promise;
        const url = canvas.toDataURL('image/jpeg', 0.85);

        newSlides.push({
          id: `pdf-s-${Date.now()}-${i}`,
          theme: 'dark-cyber',
          speakerNotes: `Imported from PDF Page ${i}`,
          elements: [
            { id: `bg-${Date.now()}-${i}`, type: 'image', url, offset: { x: 0, y: 0 }, size: { width: 1000, height: 562 } }
          ]
        });
      }

      const title = file.name.replace('.pdf', '') || 'Imported PDF';
      const pres = onCreate(title, newSlides);
      onOpen(pres);
    } catch (err) {
      console.error('PDF Import error:', err);
      alert('Failed to import PDF. Make sure it is a valid file.');
    }
    e.target.value = '';
  };

  const startRename = (pres, e) => {
    e.stopPropagation();
    setRenameId(pres.id);
    setRenameVal(pres.title);
    setMenuId(null);
  };

  const commitRename = id => {
    if (renameVal.trim()) onRename(id, renameVal.trim());
    setRenameId(null);
  };

  const formatDate = d => {
    try { return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(d)); } catch { return ''; }
  };

  const getTheme = pres => {
    const theme = pres.slides?.[0]?.theme || 'dark-cyber';
    return THEMES_META[theme] || THEMES_META['dark-cyber'];
  };

  return (
    <div className="min-h-screen w-full bg-[#050505] text-white flex flex-col font-sans selection:bg-indigo-500/30" onClick={() => setMenuId(null)}>
      {/* Background Ambience */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/4 -left-1/4 w-[60%] h-[60%] bg-indigo-600/10 blur-[160px] rounded-full animate-pulse" />
        <div className="absolute -bottom-1/3 -right-1/4 w-[50%] h-[50%] bg-violet-600/10 blur-[160px] rounded-full animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      {/* Modern Header */}
      <header className="relative z-20 backdrop-blur-md border-b border-white/5 px-8 h-20 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 group cursor-pointer hover:rotate-12 transition-transform">
            <Sparkles className="w-6 h-6 text-white group-hover:scale-110 transition-transform" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-black text-xl tracking-tighter uppercase italic">JediFlow</span>
              <span className="text-[10px] font-black text-white px-2 py-0.5 bg-indigo-500/20 border border-indigo-500/30 rounded-full tracking-tighter">ELITE V2</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em]">Authentication Profile</span>
            <span className="text-sm font-bold text-white/80">{user.name}</span>
          </div>
          <button onClick={onLogout} className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer border border-transparent hover:border-rose-500/20">
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </header>

      <main className="flex-1 relative z-10 p-8 max-w-7xl w-full mx-auto">
        {/* Elite Welcome Hero Section */}
        <div className="mb-14 relative group">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-6 bg-indigo-500 rounded-full shadow-[0_0_15px_#6366f1]" />
              <h1 className="text-4xl md:text-5xl font-black tracking-tighter">
                Systems Online, <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">{user.name}</span>.
              </h1>
            </div>
            <p className="text-sm text-white/40 max-w-lg font-medium leading-relaxed ml-4">
              Welcome to the future of cinematic presentations. Your workspace is optimized and ready for deployment.
            </p>
          </motion.div>
        </div>

        {/* Dynamic Quick Action Shelf */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-14">
           <motion.button onClick={handleCreate} whileHover={{ y: -5 }} className="group relative overflow-hidden p-6 rounded-3xl bg-indigo-500 shadow-[0_20px_40px_rgba(79,70,229,0.3)] cursor-pointer">
              <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <Plus className="w-8 h-8 text-white mb-4 group-hover:rotate-90 transition-transform duration-500" />
              <h3 className="text-xl font-black text-white tracking-tight">Create Manual</h3>
              <p className="text-indigo-100/60 text-xs font-bold uppercase tracking-widest mt-1">Start from scratch</p>
           </motion.button>

           <motion.div whileHover={{ y: -5 }} className="group relative overflow-hidden p-6 rounded-3xl bg-white/5 border border-white/10 hover:border-violet-500/50 transition-all cursor-pointer" onClick={handleCreate}>
              <Bot className="w-8 h-8 text-violet-400 mb-4 group-hover:scale-110 transition-transform" />
              <h3 className="text-xl font-black text-white tracking-tight">AI Generation</h3>
              <p className="text-white/30 text-xs font-bold uppercase tracking-widest mt-1">Let JARVIS build it</p>
           </motion.div>

           <div className="grid grid-cols-2 gap-4">
              <label className="group p-4 rounded-3xl bg-white/5 border border-white/10 hover:bg-emerald-500/10 hover:border-emerald-500/50 transition-all cursor-pointer flex flex-col items-center justify-center text-center">
                <Upload className="w-6 h-6 text-emerald-400 mb-2 group-hover:-translate-y-1 transition-transform" />
                <span className="text-[10px] font-black uppercase tracking-widest text-white/40 group-hover:text-white">Import JSON</span>
                <input type="file" className="hidden" accept=".json" onChange={handleImport} />
              </label>
              <label className="group p-4 rounded-3xl bg-white/5 border border-white/10 hover:bg-rose-500/10 hover:border-rose-500/50 transition-all cursor-pointer flex flex-col items-center justify-center text-center">
                <FileText className="w-6 h-6 text-rose-400 mb-2 group-hover:-translate-y-1 transition-transform" />
                <span className="text-[10px] font-black uppercase tracking-widest text-white/40 group-hover:text-white">Import PDF</span>
                <input type="file" className="hidden" accept=".pdf" onChange={handleImportPDF} />
              </label>
           </div>
        </div>

        {/* Existing Projects Section */}
        <div className="flex items-center justify-between mb-8 border-b border-white/5 pb-4">
          <div className="flex items-center gap-3">
             <Clock className="w-4 h-4 text-indigo-400" />
             <h2 className="text-xs font-black uppercase tracking-[0.3em] text-white/40">Active Protocols</h2>
          </div>
          <p className="text-[10px] font-black text-white/20 uppercase tracking-widest">{presentations.length} operational units</p>
        </div>

        {presentations.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-24 flex flex-col items-center justify-center text-center opacity-40">
             <div className="w-16 h-16 rounded-3xl bg-white/5 flex items-center justify-center mb-6">
                <Presentation className="w-8 h-8 text-white" />
             </div>
             <p className="text-sm font-bold uppercase tracking-widest">No Active Projects</p>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            <AnimatePresence>
              {presentations.slice().reverse().map((pres, i) => {
                const theme = getTheme(pres);
                const title = pres.slides?.[0]?.elements?.find(e => e.type === 'heading')?.content || pres.title;
                
                return (
                  <motion.div key={pres.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ delay: i * 0.05 }}
                    className="group relative cursor-pointer" onClick={() => onOpen(pres)}>
                    
                    {/* Premium Thumbnail Container */}
                    <div className="aspect-[16/10] rounded-[2rem] overflow-hidden border border-white/10 group-hover:border-indigo-500/50 transition-all relative shadow-2xl bg-[#0c0c0e]">
                        <div className="absolute inset-0 opacity-20 bg-grid-pattern group-hover:opacity-40 transition-opacity" />
                        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 gap-3 text-center">
                            <div className="w-3 h-3 rounded-full animate-pulse shadow-[0_0_15px_#fff]" style={{ backgroundColor: theme.color }} />
                            <h4 className="text-sm font-black text-white line-clamp-2 uppercase tracking-tight leading-tight">{title}</h4>
                            <div className="flex items-center gap-2 mt-2">
                                <span className="text-[9px] font-black text-white/20 uppercase tracking-widest border border-white/5 px-2 py-0.5 rounded-full">{theme.label}</span>
                                <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest bg-indigo-500/10 px-2 py-0.5 rounded-full">{pres.slides?.length || 0} Slides</span>
                            </div>
                        </div>

                        {/* Hover Overlay Mask */}
                        <div className="absolute inset-0 bg-gradient-to-t from-indigo-600/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-6">
                            <div className="px-6 py-2 bg-white text-black text-[10px] font-black uppercase tracking-widest rounded-full shadow-2xl scale-90 group-hover:scale-100 transition-transform">Deploy Protocol →</div>
                        </div>
                    </div>

                    {/* Metadata Sub-Row */}
                    <div className="mt-4 px-3 flex items-center justify-between">
                       <div className="flex-1 min-w-0">
                          {renameId === pres.id ? (
                            <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                <input autoFocus value={renameVal} onChange={e => setRenameVal(e.target.value)}
                                  onKeyDown={e => { if (e.key === 'Enter') commitRename(pres.id); if (e.key === 'Escape') setRenameId(null); }}
                                  className="w-full bg-white/10 border-white/20 rounded-lg px-2 py-1 text-xs font-bold outline-none text-white focus:border-indigo-500" />
                            </div>
                          ) : (
                            <h3 className="text-xs font-black text-white/60 truncate uppercase tracking-widest">{pres.title}</h3>
                          )}
                          <p className="text-[9px] font-bold text-white/20 uppercase mt-0.5">{formatDate(pres.updatedAt)}</p>
                       </div>
                       
                       <div className="relative" onClick={e => e.stopPropagation()}>
                          <button onClick={() => setMenuId(menuId === pres.id ? null : pres.id)} className="w-8 h-8 rounded-full hover:bg-white/5 flex items-center justify-center text-white/20 hover:text-white transition-all">
                             <MoreVertical className="w-4 h-4" />
                          </button>
                          <AnimatePresence>
                             {menuId === pres.id && (
                               <motion.div initial={{ opacity: 0, scale: 0.9, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 10 }}
                                 className="absolute right-0 bottom-10 bg-[#16161a] border border-white/10 rounded-2xl shadow-2xl z-50 py-2 min-w-[160px] backdrop-blur-xl">
                                  <button onClick={e => startRename(pres, e)} className="w-full flex items-center gap-3 px-4 py-2 text-xs font-black uppercase tracking-widest text-white/50 hover:text-white hover:bg-white/5">
                                    <Edit3 className="w-3.5 h-3.5" /> Rename
                                  </button>
                                  <button onClick={e => { e.stopPropagation(); if (confirm(`Delete protocol "${pres.title}"?`)) { onDelete(pres.id); setMenuId(null); }}} className="w-full flex items-center gap-3 px-4 py-2 text-xs font-black uppercase tracking-widest text-rose-500 hover:bg-rose-500/10">
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                               </motion.div>
                             )}
                          </AnimatePresence>
                       </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </main>
    </div>
  );
}
