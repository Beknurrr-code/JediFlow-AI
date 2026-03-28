import { useState, useCallback } from 'react';

const KEY = uid => `jediflow-presentations-${uid}`;

const DEFAULT_SLIDES = [{
  id: 1, theme: 'dark-cyber',
  speakerNotes: 'Welcome! JediFlow is the AI-powered hands-free presentation canvas.',
  elements: [
    { id: 'h1', type: 'heading', content: 'My Presentation', align: 'center', color: 'text-white', offset: { x: 0, y: -80 }, size: { width: 540, height: 120 } },
    { id: 't1', type: 'text', content: 'Click to edit. Or say "add slide" to get started.', align: 'center', color: 'text-white/70', offset: { x: 0, y: 60 }, size: { width: 480, height: 80 } },
  ]
}];

const TUTORIAL_SLIDES = [
  {
    id: 1, theme: 'dark-cyber',
    speakerNotes: 'Welcome to JediFlow — the AI platform of the future! Try turning on your microphone and camera.',
    elements: [
      { id: 'h1', type: 'heading', content: 'JediFlow 101', align: 'center', color: 'text-indigo-400', offset: { x: 0, y: -100 }, size: { width: 600, height: 120 } },
      { id: 't1', type: 'text', content: 'The Ultimate Guide', align: 'center', color: 'text-white/70', offset: { x: 0, y: 0 }, size: { width: 480, height: 80 } },
    ]
  },
  {
    id: 2, theme: 'dark-cyber',
    speakerNotes: 'Say to the microphone: "Jarvis, add a slide." He will do everything himself! Or ask him to translate data.',
    elements: [
      { id: 'h2', type: 'heading', content: '🎙️ Voice JARVIS', align: 'center', color: 'text-white', offset: { x: 0, y: -80 }, size: { width: 600, height: 120 } },
      { id: 't2', type: 'text', content: 'Say any command. For example:\n"Jarvis, delete element"\n"Jarvis, add photo"', align: 'center', color: 'text-amber-300', offset: { x: 0, y: 40 }, size: { width: 800, height: 100 } },
    ]
  },
  {
    id: 3, theme: 'dark-cyber', bgVideo: 'https://cdn.pixabay.com/video/2021/08/04/83901-584749845_large.mp4',
    speakerNotes: 'Video backgrounds create a cinematic WOW effect. And the laser pointer from your finger will help with focus.',
    elements: [
      { id: 'h3', type: 'heading', content: '🎬 Smart B-Roll', align: 'center', color: 'text-white', offset: { x: 0, y: -120 }, size: { width: 600, height: 120 } },
      { id: 't3', type: 'text', content: 'Enter Presentation Mode 👋\nRaise your index finger to see the red laser pointer!', align: 'center', color: 'text-white/90', offset: { x: 0, y: 20 }, size: { width: 800, height: 120 } },
    ]
  },
  {
    id: 4, theme: 'dark-cyber',
    speakerNotes: 'Hold up your phone camera and scan the code so the audience can watch it on their own screens!',
    elements: [
      { id: 'h4', type: 'heading', content: '📱 QR Magic', align: 'center', color: 'text-white', offset: { x: 0, y: -80 }, size: { width: 600, height: 120 } },
      { id: 't4', type: 'text', content: 'In presentation mode, click the Share Live button.\nA QR code will appear!', align: 'center', color: 'text-white/70', offset: { x: 0, y: 40 }, size: { width: 500, height: 100 } },
    ]
  },
  {
    id: 5, theme: 'dark-cyber',
    speakerNotes: 'Attention! Neural Gaze tracking is active. Try looking at the 3D element for one second to highlight it.',
    elements: [
      { id: 'h5', type: 'heading', content: '👁️ Neural Gaze', align: 'center', color: 'text-indigo-400', offset: { x: 0, y: -100 }, size: { width: 600, height: 120 } },
      { id: 't5', type: 'text', content: 'Focus your eyes on any element.\nIt will pulse with indigo energy when detected!', align: 'center', color: 'text-white/60', offset: { x: 0, y: 0 }, size: { width: 600, height: 100 } },
      { id: 'e5', type: '3d', url: 'https://prod.spline.design/Z28Z0M-G-L2-J2-J2/scene.splinecode', offset: { x: 0, y: 140 }, size: { width: 300, height: 200 } }
    ]
  },
  {
    id: 6, theme: 'dark-cyber',
    speakerNotes: 'Final stage: Tactical HUD. Use the VFX button for a cinematic vibe, or let the AI stylize your slides with one click.',
    elements: [
      { id: 'h6', type: 'heading', content: '🦾 Tactical Command', align: 'center', color: 'text-amber-400', offset: { x: 0, y: -80 }, size: { width: 700, height: 120 } },
      { id: 't6', type: 'text', content: 'Click "VFX" for bloom & glitch effects.\nClick "Magic" for auto-stylist alignment.', align: 'center', color: 'text-white/80', offset: { x: 0, y: 40 }, size: { width: 600, height: 100 } },
    ]
  }
];

export function usePresentations(userId) {
  const load = () => {
    try { 
      let data = JSON.parse(localStorage.getItem(KEY(userId)));
      if (!data) data = [];
      const tutorialIdx = data.findIndex(p => p.id === 'tutorial');
      const latestTutorial = { id: 'tutorial', title: '🎓 JediFlow Elite Tutorial', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), slides: TUTORIAL_SLIDES };

      if (tutorialIdx === -1) {
        data = [latestTutorial, ...data];
        localStorage.setItem(KEY(userId), JSON.stringify(data));
      } else if (data[tutorialIdx].slides.length < TUTORIAL_SLIDES.length) {
        // Force update tutorial if new slides added
        data[tutorialIdx] = latestTutorial;
        localStorage.setItem(KEY(userId), JSON.stringify(data));
      }
      return data;
    } catch { return []; }
  };

  const [presentations, setPresentations] = useState(load);

  const save = useCallback((list) => {
    localStorage.setItem(KEY(userId), JSON.stringify(list));
    setPresentations(list);
  }, [userId]);

  const create = useCallback((title = 'Untitled Presentation') => {
    const pres = { id: Date.now().toString(), title, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), slides: JSON.parse(JSON.stringify(DEFAULT_SLIDES)) };
    save([...load(), pres]);
    return pres;
  }, [save]);

  const update = useCallback((id, patch) => {
    const list = load().map(p => p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p);
    save(list);
  }, [save]);

  const remove = useCallback((id) => {
    save(load().filter(p => p.id !== id));
  }, [save]);

  const rename = useCallback((id, title) => {
    update(id, { title });
  }, [update]);

  const importPres = useCallback((json) => {
    try {
      const data = typeof json === 'string' ? JSON.parse(json) : json;
      const pres = { id: Date.now().toString(), title: data.title || 'Imported', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), slides: data.slides || data };
      save([...load(), pres]);
      return pres;
    } catch { return null; }
  }, [save]);

  return { presentations, create, update, remove, rename, importPres };
}
