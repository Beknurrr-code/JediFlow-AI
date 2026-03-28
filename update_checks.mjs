import fs from 'fs';
const p = 'C:/Users/Beknur/.gemini/antigravity/brain/2bdd42d0-4a09-4a73-9717-3394e5920356/top_100_ideas.md';
let t = fs.readFileSync(p, 'utf8');
t = t.split('\n').map(l => {
  if ((l.includes('⭐⭐⭐⭐') || l.includes('⭐⭐⭐⭐⭐')) && !l.includes('✅')) {
    return l.replace(/\|\s+(\*\*)/, '| ✅ $1');
  }
  return l;
}).join('\n');
fs.writeFileSync(p, t);
