import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, User, Lock, Mail, Eye, EyeOff, ArrowRight, Zap, Mic, Hand } from 'lucide-react';

export default function Landing({ onAuth }) {
  const [mode, setMode] = useState('hero'); // 'hero' | 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handle = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    setTimeout(() => {
      const result = mode === 'login'
        ? onAuth.login(email, password)
        : onAuth.register(name, email, password);
      if (result.error) setError(result.error);
      setLoading(false);
    }, 600);
  };

  const features = [
    { icon: <Sparkles className="w-5 h-5" />, title: 'AI Canvas', desc: 'Generate full presentations from a prompt' },
    { icon: <Mic className="w-5 h-5" />, title: 'Voice Copilot', desc: 'Edit slides by speaking naturally' },
    { icon: <Hand className="w-5 h-5" />, title: 'Gesture Control', desc: 'Swipe slides from mid-air' },
    { icon: <Zap className="w-5 h-5" />, title: 'JARVIS Mode', desc: 'AI narrates and presents for you' },
  ];

  return (
    <div className="min-h-screen w-full bg-[#050505] text-white flex flex-col overflow-auto relative">
      {/* Animated ambient blobs */}
      <div className="absolute -top-1/4 -left-1/4 w-[60%] h-[60%] bg-indigo-700/10 blur-[150px] rounded-full pointer-events-none" style={{ animation: 'floatUp 8s ease-in-out infinite' }} />
      <div className="absolute -bottom-1/4 -right-1/4 w-[50%] h-[50%] bg-violet-700/10 blur-[150px] rounded-full pointer-events-none" style={{ animation: 'floatUp 10s ease-in-out infinite reverse' }} />
      <div className="absolute top-1/3 right-1/4 w-[30%] h-[30%] bg-pink-700/5 blur-[120px] rounded-full pointer-events-none" style={{ animation: 'floatUp 12s ease-in-out infinite 2s' }} />

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-8 py-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">JediFlow</span>
          <span className="text-[10px] font-mono text-indigo-400 border border-indigo-500/30 px-1.5 py-0.5 rounded">V8</span>
        </div>
        {mode === 'hero' && (
          <div className="flex gap-3">
            <button onClick={() => setMode('login')} className="px-4 py-2 text-sm font-semibold text-white/70 hover:text-white transition-colors cursor-pointer">Sign In</button>
            <button onClick={() => setMode('register')} className="glass-primary px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer">Get Started</button>
          </div>
        )}
      </header>

      <AnimatePresence mode="wait">
        {mode === 'hero' ? (
          <motion.main key="hero" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center text-center px-4 relative z-10 py-16">
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
              <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/25 rounded-full px-4 py-1.5 text-xs font-semibold text-indigo-300 mb-6">
                <Zap className="w-3.5 h-3.5" /> Built for LovHack Season 2 · AI-Powered
              </div>
              <h1 className="text-6xl md:text-7xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-br from-white via-white/90 to-indigo-300 mb-6 leading-none">
                Present Like<br />a Jedi Master
              </h1>
              <p className="text-xl text-white/50 max-w-2xl mx-auto mb-10 leading-relaxed">
                The world's first hands-free AI presentation canvas. Generate slides with voice, navigate with gestures, and let JARVIS narrate for you — all in the browser, zero setup.
              </p>
              <div className="flex items-center justify-center gap-4 flex-wrap">
                <button onClick={() => setMode('register')} className="glass-primary px-8 py-4 rounded-2xl text-base font-bold flex items-center gap-2 cursor-pointer hover:scale-105 transition-transform">
                  Start Building Free <ArrowRight className="w-5 h-5" />
                </button>
                <button onClick={() => setMode('login')} className="px-8 py-4 rounded-2xl text-base font-semibold text-white/60 hover:text-white border border-white/10 hover:border-white/20 transition-all cursor-pointer">
                  Sign in
                </button>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
              className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-20 max-w-4xl w-full">
              {features.map((f, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 + i * 0.08 }}
                  className="glass-panel rounded-2xl p-5 text-left">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center text-indigo-300 mb-3">{f.icon}</div>
                  <div className="font-bold text-sm mb-1">{f.title}</div>
                  <div className="text-xs text-white/40 leading-relaxed">{f.desc}</div>
                </motion.div>
              ))}
            </motion.div>
          </motion.main>
        ) : (
          <motion.main key="auth" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
            className="flex-1 flex items-center justify-center px-4 relative z-10">
            <div className="w-full max-w-sm">
              <div className="glass-panel rounded-3xl p-8 shadow-[0_40px_80px_rgba(0,0,0,0.5)] border border-white/8">
                <div className="text-center mb-7">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-500/30">
                    <Sparkles className="w-6 h-6 text-white" />
                  </div>
                  <h2 className="text-2xl font-black">{mode === 'login' ? 'Welcome back' : 'Create account'}</h2>
                  <p className="text-sm text-white/40 mt-1">{mode === 'login' ? 'Sign in to your workspace' : 'Start building AI presentations'}</p>
                </div>

                <form onSubmit={handle} className="flex flex-col gap-3">
                  {mode === 'register' && (
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
                      <input value={name} onChange={e => setName(e.target.value)} placeholder="Full name" required
                        className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-white/25 focus:outline-none focus:border-indigo-500/50 transition-colors" />
                    </div>
                  )}
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
                    <input value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder="Email" required
                      className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-white/25 focus:outline-none focus:border-indigo-500/50 transition-colors" />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
                    <input value={password} onChange={e => setPassword(e.target.value)} type={showPass ? 'text' : 'password'} placeholder="Password" required
                      className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-10 py-3 text-sm text-white placeholder-white/25 focus:outline-none focus:border-indigo-500/50 transition-colors" />
                    <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/60 cursor-pointer">
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{error}</p>}
                  <button type="submit" disabled={loading} className="glass-primary py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 mt-1 cursor-pointer hover:scale-[1.02] transition-transform disabled:opacity-60">
                    {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : mode === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                </form>

                <p className="text-center text-xs text-white/35 mt-5">
                  {mode === 'login' ? "Don't have an account? " : "Already have an account? "}
                  <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} className="text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer transition-colors">
                    {mode === 'login' ? 'Sign up' : 'Sign in'}
                  </button>
                </p>
                <button onClick={() => setMode('hero')} className="w-full text-center text-xs text-white/20 hover:text-white/40 mt-3 cursor-pointer transition-colors">← Back to home</button>
              </div>
            </div>
          </motion.main>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="relative z-10 text-center py-6 border-t border-white/5">
        <p className="text-xs text-white/20">
          Built with ⚡ for <span className="text-indigo-400/60 font-semibold">LovHack Season 2</span> · © 2026 JediFlow
        </p>
        <p className="text-[10px] text-white/10 mt-1">AI · Voice · Gesture · JARVIS — The Future of Presentations</p>
      </footer>
    </div>
  );
}
