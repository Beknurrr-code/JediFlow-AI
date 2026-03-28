import { useEffect, useRef, useCallback } from 'react';

const VOICE = window.speechSynthesis;

// ─── Voice Settings ────────────────────────────────────────────────────────
export function getVoiceSettings() {
  return {
    rate:   parseFloat(localStorage.getItem('jf_voice_rate')   || '0.92'),
    pitch:  parseFloat(localStorage.getItem('jf_voice_pitch')  || '0.75'),
    volume: parseFloat(localStorage.getItem('jf_voice_volume') || '1.0'),
    lang:   localStorage.getItem('jf_voice_lang') || 'en',
  };
}

export function listVoices() {
  return window.speechSynthesis.getVoices();
}

function pickVoice(lang = 'en') {
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const customName = localStorage.getItem('jf_voice_name');
  if (customName) {
    const custom = voices.find(v => v.name === customName);
    if (custom) return custom;
  }

  if (lang === 'ru') {
    return (
      voices.find(v => v.name.includes('Pavel'))   ||
      voices.find(v => v.lang.startsWith('ru') && v.localService) ||
      voices.find(v => v.lang.startsWith('ru'))    ||
      voices[0]
    );
  }

  const preferredNames = [
    'Microsoft David',
    'Google UK English Male',
    'Daniel',
    'Google US English',
    'Microsoft Mark',
    'Alex',
  ];
  for (const name of preferredNames) {
    const v = voices.find(v => v.name.includes(name));
    if (v) return v;
  }
  return (
    voices.find(v => v.lang.startsWith('en') && v.localService) ||
    voices.find(v => v.lang.startsWith('en')) ||
    voices[0]
  );
}

export function speak(text, langOverride) {
  VOICE.cancel();
  const { rate, pitch, volume, lang } = getVoiceSettings();
  const utt = new SpeechSynthesisUtterance(text);
  utt.rate   = rate;
  utt.pitch  = pitch;
  utt.volume = volume;

  const chosenLang = langOverride || lang;
  const voice = pickVoice(chosenLang);
  if (voice) { utt.voice = voice; utt.lang = voice.lang; }
  else { utt.lang = chosenLang === 'ru' ? 'ru-RU' : 'en-GB'; }

  return new Promise(resolve => {
    const keepAlive = setInterval(() => {
      if (!VOICE.speaking) { clearInterval(keepAlive); return; }
      VOICE.pause(); VOICE.resume();
    }, 10000);
    utt.onend  = () => { clearInterval(keepAlive); resolve(); };
    utt.onerror = () => { clearInterval(keepAlive); resolve(); };
    VOICE.speak(utt);
  });
}

// ─── JARVIS Hook ───────────────────────────────────────────────────────────
export function useJarvis({ slides, activeSlide, setActiveSlide, setSlides, persona = 'General', vibe = 'None', setVerifiedSlide }) {
  const activeRef = useRef(false);
  const abortRef  = useRef(false);

  const stop = useCallback(() => {
    VOICE.cancel();
    activeRef.current = false;
    abortRef.current  = true;
  }, []);

  // ── Internal: narrate a single slide ──
  const narrateSlide = useCallback(async (index, allSlides) => {
    if (!activeRef.current || abortRef.current) return;
    const s = allSlides[index];
    if (!s) return;

    const texts = s.elements
      .filter(e => e.type === 'heading' || e.type === 'text')
      .map(e => e.content)
      .join('. ');
    const script = s.speakerNotes || texts || `Slide ${index + 1}`;

    await speak(script);
    if (!activeRef.current || abortRef.current) return;
    await new Promise(r => setTimeout(r, 800));
    if (!activeRef.current || abortRef.current) return;

    if (index < allSlides.length - 1) {
      setActiveSlide(index + 1);
      await new Promise(r => setTimeout(r, 500));
      narrateSlide(index + 1, allSlides);
    } else {
      activeRef.current = false;
      speak('Presentation complete. Thank you for your attention, sir.');
    }
  }, [setActiveSlide]);

  // ── Public: start full narration (only called by explicit "озвучь" command) ──
  const startNarration = useCallback(async (currentIndex, allSlides) => {
    stop();
    await new Promise(r => setTimeout(r, 100));
    activeRef.current = true;
    abortRef.current  = false;
    await speak(`JARVIS narration mode activated for ${persona} audience. Beginning presentation.`);
    if (activeRef.current) narrateSlide(currentIndex, allSlides);
  }, [narrateSlide, stop, persona]);

  // ── Narrate current slide only ──
  const narrateCurrent = useCallback(async (index, allSlides) => {
    VOICE.cancel();
    const s = allSlides[index];
    if (!s) return;
    const texts = s.elements
      .filter(e => e.type === 'heading' || e.type === 'text')
      .map(e => e.content).join('. ');
    const script = s.speakerNotes || texts || `Slide ${index + 1}`;
    speak(script);
  }, []);

  // ─── Command handler ────────────────────────────────────────────────────
  const handleJarvisCommand = useCallback(async (transcript, apiKey, model, onSpecialCommand) => {
    const t = transcript.toLowerCase().trim();
    
    // Check for Wake Word
    const isWake = t.includes('джей') || t.includes('джейсон') || t.includes('джарвис') || t.includes('jarvis') || t.includes('hey');
    if (!isWake) return;
    
    // Clean transcript for command processing
    const cmd = t.replace(/эй|hey|джарвис|jarvis|джейсон|джей/g, '').trim();

    // ── Navigation ──────────────────────────────────────────────
    if (t.match(/next slide|следующий|вперёд|вперед|дальше/)) {
      setActiveSlide(p => Math.min(p + 1, slides.length - 1));
      speak('Next slide, sir.'); return;
    }
    if (t.match(/go back|previous|назад|предыдущий|обратно|back/)) {
      setActiveSlide(p => Math.max(p - 1, 0));
      speak('Going back, sir.'); return;
    }
    const slideNumMatch = t.match(/(?:иди|перейди|открой|go to|slide)\s*(?:на|к|to)?\s*(?:слайд[у]?|slide)\s*(\d+)/);
    if (slideNumMatch) {
      const n = parseInt(slideNumMatch[1], 10) - 1;
      if (n >= 0 && n < slides.length) {
        setActiveSlide(n);
        speak(`Slide ${n + 1}, sir.`);
      } else {
        speak(`There are only ${slides.length} slides, sir.`);
      }
      return;
    }

    // ── Narration ────────────────────────────────────────────────
    if (t.match(/^narrate$|^start narration$|^озвучь$|^озвучь всё$|^озвучь все слайды$/)) {
      speak('Starting full narration, sir.'); return; 
    }
    if (t.match(/read this|read slide|озвучь этот|прочитай|читай|прочитай слайд/)) {
      narrateCurrent(activeSlide, slides); return;
    }
    if (t.match(/stop|pause|be quiet|останови|стоп|пауза|хватит/)) {
      stop(); speak('Stopped, sir.'); return;
    }

    // ── Slide management ─────────────────────────────────────────
    if (t.match(/^add slide$|^new slide$|^добавь слайд$|^новый слайд$|^создай слайд$/)) {
      const newSlide = {
        id: `s-${Date.now()}`,
        theme: slides[activeSlide]?.theme || 'dark-cyber',
        speakerNotes: '',
        elements: [
          { id: `h-${Date.now()}`, type: 'heading', content: 'New Slide', align: 'center', color: 'text-white', offset: { x: 0, y: -60 }, size: { width: 480, height: 110 } }
        ]
      };
      setSlides(p => [...p, newSlide]);
      speak('New slide added, sir.'); return;
    }

    // "create slide about X"
    const createMatch = t.match(/create slide (?:about|on)?\s+(.+)|(?:создай|сделай|добавь)?слайд(?:\s+(?:про|о|на тему|об))?\s+(.+)/);
    if (createMatch && (createMatch[1] || createMatch[2])?.length > 2) {
      const topic = (createMatch[1] || createMatch[2]).trim();
      speak(`Creating slide about ${topic} for ${persona} audience, sir.`);
      if (!apiKey) { speak('API key not set, sir.'); return; }
      try {
        const res = await fetch('https://api.featherless.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            messages: [{
              role: 'system',
              content: `You are JARVIS. Create a presentation slide about: "${topic}". Audience: ${persona}. 
              Canvas size center: {x:0, y:0}. Total height is 600.
              Rules: Use distinct Y-offsets to prevent overlap.
              - Heading at y: -120 to -80.
              - Text/Content at y: 20 to 180.
              - Images at y: 80 to 200.
              Return ONLY this JSON format:
{"theme":"dark-cyber","speakerNotes":"...","elements":[
  {"id":"h1","type":"heading","content":"...","align":"center","color":"text-white","offset":{"x":0,"y":-100},"size":{"width":600,"height":100}},
  {"id":"t1","type":"text","content":"...","align":"center","color":"text-white/80","offset":{"x":0,"y":50},"size":{"width":550,"height":160}}
]}`
            }],
            temperature: 0.4
          })
        });
        let text = (await res.json()).choices[0].message.content.trim().replace(/```json|```/g, '').trim();
        const data = JSON.parse(text);
        const newSlide = {
          id: `s-${Date.now()}`,
          theme: data.theme || slides[activeSlide]?.theme || 'dark-cyber',
          speakerNotes: data.speakerNotes || '',
          elements: (data.elements || []).map((el, i) => ({
            ...el, id: el.id || `el-${i}`,
            offset: el.offset || { x: 0, y: 0 },
            size: el.size || { width: 400, height: 100 },
          }))
        };
        setSlides(p => [...p, newSlide]);
        speak(`Slide about ${topic} is ready, sir.`);
      } catch { speak('Failed to generate slide, sir.'); }
      return;
    }

    // ── #3 Auto-Stylist (Voice) ──
    if (cmd.match(/auto layout|tidy up|rearrange|beautify|style|приберись|выровняй|порядок|красиво|стиль/)) {
      if (onSpecialCommand) {
        onSpecialCommand({ type: 'auto-stylist' });
        speak('Applying magic touch to your slide, sir.');
        return;
      }
    }

    if (cmd.match(/auto layout|tidy up|rearrange|приберись|выровняй|порядок/)) {
      speak('Tidying up the slide layout, sir.');
      if (!apiKey) { speak('API key not set, sir.'); return; }
      try {
        const cur = slides[activeSlide];
        const res = await fetch('https://api.featherless.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            messages: [{
              role: 'system',
              content: `You are JARVIS. Rearrange the elements of this slide to be perfectly aligned and aesthetically pleasing. 
              Canvas center is {x:0, y:0}. Height 600.
              Rules:
              - Distribute vertically (y-axis) so nothing overlaps.
              - Heading at top (y: -120).
              - Body text in middle (y: 20).
              - Images/Charts balanced.
              Return ONLY the JSON elements array:
Current Elements: ${JSON.stringify(cur.elements)}`
            }],
            temperature: 0.2
          })
        });
        let text = (await res.json()).choices[0].message.content.trim().replace(/```json|```/g, '').trim();
        const els = JSON.parse(text);
        setSlides(p => { const n = [...p]; n[activeSlide] = { ...n[activeSlide], elements: els }; return n; });
        speak('Layout optimized, sir.');
      } catch { speak('Failed to optimize layout, sir.'); }
      return;
    }

    // ── #2 Fact-Checker ──
    if (t.match(/fact check|verify slide|проверь факты|проверь слайд/)) {
      speak('Verifying statements on this slide, sir.');
      if (!apiKey) { speak('API key not set, sir.'); return; }
      try {
        const cur = slides[activeSlide];
        const texts = cur.elements.filter(e => e.type === 'heading' || e.type === 'text').map(e => e.content).join('. ');
        const res = await fetch('https://api.featherless.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            messages: [{
              role: 'system',
              content: `Verify the facts in this text: "${texts}". If they are accurate, return "VALID". If not, return "CORRECTION: [short correction]".`
            }],
            temperature: 0.1
          })
        });
        const result = (await res.json()).choices[0].message.content.trim();
        if (result.includes('VALID')) {
          setVerifiedSlide(activeSlide);
          speak('All statements verified against my database, sir.');
        } else {
          speak(`I found a discrepancy, sir. ${result}`);
        }
      } catch { speak('Verification system offline, sir.'); }
      return;
    }

    // ── #6 Charts ──
    const chartMatch = t.match(/add (?:bar|pie|line|chart) (?:about|of)?\s*(.+)|(?:добавь|создай)?\s*(?:график|диаграмму|chart)\s+(?:про|о|на тему|об)?\s*(.+)/);
    if (chartMatch) {
      const query = (chartMatch[1] || chartMatch[2]).trim();
      speak(`Generating data visualization for ${query}, sir.`);
      if (!apiKey) { speak('API key not set, sir.'); return; }
      try {
        const res = await fetch('https://api.featherless.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            messages: [{
              role: 'system',
              content: `Generate realistic data for a chart about: "${query}". Return ONLY JSON: {"type":"chart","chartType":"bar","data":[10,20,30],"labels":["A","B","C"],"title":"..."}`
            }],
            temperature: 0.5
          })
        });
        let text = (await res.json()).choices[0].message.content.trim().replace(/```json|```/g, '').trim();
        const data = JSON.parse(text);
        setSlides(p => {
          const n = [...p];
          const el = { id: `chart-${Date.now()}`, type: 'chart', ...data, offset: { x: 0, y: 50 }, size: { width: 500, height: 300 } };
          n[activeSlide] = { ...n[activeSlide], elements: [...n[activeSlide].elements, el] };
          return n;
        });
        speak(`Chart for ${query} added to the slide, sir.`);
      } catch { speak('Could not generate chart data, sir.'); }
      return;
    }

    // ── #3 3D Objects ──
    const threeDMatch = t.match(/add 3d model of\s+(.+)|(?:добавь|покажи)\s*(?:3д|3d|трехмерный)\s+(.+)/);
    if (threeDMatch) {
      const query = (threeDMatch[1] || threeDMatch[2]).trim();
      speak(`Fetching 3D representation of ${query}, sir.`);
      // We use a predefined set of Spline models or search logic
      setSlides(p => {
        const n = [...p];
        const el = { 
          id: `3d-${Date.now()}`, type: '3d', 
          url: `https://prod.spline.design/Z28Z0M-G-L2-J2-J2/scene.splinecode`, // Using the roboto model we set earlier
          offset: { x: 0, y: 0 }, size: { width: 600, height: 400 } 
        };
        n[activeSlide] = { ...n[activeSlide], elements: [...n[activeSlide].elements, el] };
        return n;
      });
      speak('3D model deployed, sir.');
      return;
    }

    // ── Content commands (Existing) ─────────────────────────────
    if (t.match(/duplicate|copy slide|скопируй слайд|дублируй/)) {
      setSlides(p => {
        const copy = JSON.parse(JSON.stringify(p[activeSlide]));
        copy.id = `s-${Date.now()}`;
        copy.elements = copy.elements.map((el, i) => ({ ...el, id: `${el.id}-copy-${i}` }));
        const n = [...p]; n.splice(activeSlide + 1, 0, copy); return n;
      });
      speak('Slide duplicated, sir.'); return;
    }
    if (t.match(/delete slide|remove slide|удали слайд|удалить слайд/)) {
      if (slides.length > 1) {
        const idx = activeSlide;
        setSlides(p => p.filter((_, i) => i !== idx));
        setActiveSlide(p => Math.max(p - 1, 0));
        speak('Slide deleted, sir.');
      } else { speak('This is the last slide, sir.'); }
      return;
    }

    // "add image about X"
    const imgMatch = cmd.match(/add image (?:of|about)?\s+(.+)|(?:добавь|вставь|создай)\s+(?:картинку|фото|изображение|фотографию|image|photo)\s+(?:про|о|на тему|об)?\s*(.+)/);
    if (imgMatch) {
      const query = (imgMatch[1] || imgMatch[2]).trim();
      speak(`Generating image: ${query}, sir.`);
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(query + ' high quality hyperrealistic')}?width=800&height=450&nologo=true`;
      setSlides(prev => {
        const n = [...prev];
        n[activeSlide] = {
          ...n[activeSlide],
          elements: [...n[activeSlide].elements, {
            id: `img-${Date.now()}`, type: 'image', url,
            offset: { x: 0, y: 80 }, size: { width: 500, height: 300 }
          }]
        };
        return n;
      });
      return;
    }

    // "improve text"
    if (t.match(/improve text|rewrite|make it better|улучши текст|перепиши/)) {
      if (!apiKey) { speak('API key not set, sir.'); return; }
      speak(`Improving text for ${persona} audience, sir...`);
      try {
        const cur = slides[activeSlide];
        const res = await fetch('https://api.featherless.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            messages: [{ role: 'system', content: `Improve the text content in this slide JSON. Audience: ${persona}. Tone: ${persona}. Return ONLY JSON: {"elements":[...]}` }],
            temperature: 0.6
          })
        });
        let text = (await res.json()).choices[0].message.content.trim().replace(/```json|```/g, '').trim();
        const data = JSON.parse(text);
        setSlides(p => { const n = [...p]; n[activeSlide] = { ...n[activeSlide], elements: data.elements }; return n; });
        speak('Text improved, sir.');
      } catch { speak('Could not improve text, sir.'); }
      return;
    }

    // ── #9 Animation ──
    const animMatch = t.match(/(?:make|animate)\s+(.+)\s+(?:bounce|spin|fade|zoom|slide)|(?:анимируй|сделай анимацию|пусть)\s+(.+)\s+(?:взрывается|прыгает|вращается|мигает|появляется)/);
    if (animMatch) {
      const query = (animMatch[1] || animMatch[2] || t).trim();
      speak(`Animating elements based on your prompt: ${query}, sir.`);
      if (!apiKey) { speak('API key not set, sir.'); return; }
      try {
        const cur = slides[activeSlide];
        const res = await fetch('https://api.featherless.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            messages: [{
              role: 'system',
              content: `Apply CSS animations to specific elements in this slide based on prompt: "${query}". Return the entire elements array with added "animation" property (e.g. "bounce 2s infinite", "fade-in 1s").
Elements: ${JSON.stringify(cur.elements)}`
            }],
            temperature: 0.2
          })
        });
        let text = (await res.json()).choices[0].message.content.trim().replace(/```json|```/g, '').trim();
        const els = JSON.parse(text);
        setSlides(p => { const n = [...p]; n[activeSlide] = { ...n[activeSlide], elements: els }; return n; });
        speak('Animation applied, sir.');
      } catch { speak('Failed to apply animation, sir.'); }
      return;
    }

    // Theme matching
    const themeMap = {
      'matrix': 'matrix', 'матрикс': 'matrix', 
      'cyber': 'dark-cyber', 'cyberpunk': 'dark-cyber', 'киберпанк': 'dark-cyber',
      'synthwave': 'synthwave', 'синтвейв': 'synthwave', 
      'glass': 'glassmorphism', 'glassmorphism': 'glassmorphism', 'стекло': 'glassmorphism',
      'corporate': 'corporate', 'корпоратив': 'corporate',
      'light': 'minimal-light', 'minimal': 'minimal-light', 'светлый': 'minimal-light',
    };
    for (const [word, theme] of Object.entries(themeMap)) {
      if (t.includes(word)) {
        setSlides(p => { const n = [...p]; n[activeSlide] = { ...n[activeSlide], theme }; return n; });
        speak(`Theme set to ${word}, sir.`); return;
      }
    }

    // Fallback search/AI
    if (!apiKey) { speak('API key not set, sir.'); return; }
    speak('One moment, sir...');
    try {
      const cur = slides[activeSlide];
      const res = await fetch('https://api.featherless.ai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          messages: [{
            role: 'system',
            content: `You are JARVIS. Execute this command: "${transcript}". Audience: ${persona}. Slide: ${JSON.stringify({ elements: cur.elements })}. Return ONLY JSON: {"elements":[...]}`
          }],
          temperature: 0.2
        })
      });
      let text = (await res.json()).choices[0].message.content.trim().replace(/```json|```/g, '').trim();
      const data = JSON.parse(text);
      setSlides(p => { const n = [...p]; n[activeSlide] = { ...n[activeSlide], elements: data.elements }; return n; });
      speak('Done, sir.');
    } catch { speak('An error occurred, sir.'); }
  }, [slides, activeSlide, setSlides, setActiveSlide, narrateCurrent, stop, persona, setVerifiedSlide]);

  useEffect(() => () => stop(), [stop]);

  return { startNarration, stop, handleJarvisCommand, narrateCurrent, isActive: () => activeRef.current };
}
