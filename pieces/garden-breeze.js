/* garden-breeze: Japanese garden landscape with detailed wandering gardener, playful cat, drifting dandelions.
 * Uses character-level ASCII art for ultra-fine detail with individual grass blades, water ripples, 
 * and detailed character anatomy with facial features and fur texture variation. */
import { Grid, palette, gradient, KEYS, fbm, noise2, clamp, smooth, lerp, rng } from "../lib/kit.js";

const P = [];
const add = (c) => { const o = P.length; P.push(...c); return o; };

// === COLOR PALETTES ===
const SKY = add(gradient(["#f0e8dc", "#f5ebe2", "#fce8d4", "#fff0e0"], 5));
const MOUNTAIN = add(gradient(["#b8a890", "#d8c8b0", "#a89080", "#8a7060", "#6a5a4a"], 7));
const GRASS = add(gradient(["#9adc80", "#7ac860", "#5a9840", "#4a8820", "#2a6810", "#1a4810"], 8));
const HUT = add(gradient(["#c8a870", "#9a7840", "#8a6830", "#6a4a20", "#4a3010"], 6));
const WATER = add(gradient(["#6ab8d0", "#4a9ab0", "#2a7a90", "#1a5a70", "#0a3a50"], 6));

export const meta = {
  slug: "garden-breeze",
  name: "Garden Breeze",
  category: "landscapes",
  note: "A serene Japanese garden with rolling grass, wandering gardener, playful cat, drifting dandelions, and misty mountains.",
  tags: ["garden", "japanese", "peaceful", "nature", "landscape", "zen", "character"],
  cols: 100,
  rows: 40,
  fps: 12,
  palette: palette(P),
};

export default function create() {
  const { cols, rows } = meta;
  const g = new Grid(cols, rows);
  
  return (t) => {
    // === FILL EVERY CELL: SKY GRADIENT ===
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      let ch = " ", co;
      
      // Sky gradient (top 15 rows)
      if (y < 15) {
        const skyGradient = Math.floor((y / 15) * 4);
        ch = " ";
        co = KEYS[SKY + skyGradient];
      }
      
      // === DISTANT MOUNTAINS ===
      else if (y < 25) {
        const mountainNoise = fbm(x / 25, (y - 15) / 10, 3) * 0.8;
        const textureNoise = noise2(x / 4, y / 3, 5);
        
        if (textureNoise > 0.6) ch = "▓";
        else if (textureNoise > 0.4) ch = "▒";
        else ch = "░";
        
        const mtnIdx = Math.floor(mountainNoise * 6);
        co = KEYS[MOUNTAIN + mtnIdx];
      }
      
      // === GRASS FIELD (ULTRA DETAILED) ===
      else {
        const grassNoise1 = fbm(x / 12, y / 10, 3) * 0.7;
        const grassNoise2 = noise2(x / 4, y / 4, 5) * 0.3;
        const totalNoise = grassNoise1 + grassNoise2;
        
        // Grass character selection based on noise
        if (totalNoise > 0.5) {
          ch = ["▄", "▃", "▂", "▁"][Math.floor((totalNoise - 0.5) * 4)];
        } else if (totalNoise > 0.3) {
          ch = ["*", ".", ",", "'"][Math.floor((totalNoise - 0.3) * 4 / 0.2)];
        } else {
          ch = " ";
        }
        
        // Grass coloring with variation
        const grassColorIdx = Math.min(7, Math.floor((totalNoise + 0.3) * 7));
        co = KEYS[GRASS + grassColorIdx];
      }
      
      g.set(x, y, ch, co);
    }
    
    // === WATER FEATURE (STREAM) ===
    for (let y = 20; y < 32; y++) {
      for (let x = 10; x < 20; x++) {
        const wobble = Math.sin(y * 0.3 + t * 0.5) * 2;
        const wx = x + wobble;
        
        if (wx >= 10 && wx < 20 && y >= 0 && y < rows) {
          const waterNoise = noise2(wx / 3, y / 2, 5);
          const waterChar = waterNoise > 0.7 ? "~" : waterNoise > 0.4 ? "-" : "=";
          g.set(Math.round(wx), y, waterChar, KEYS[WATER + (x % 5)]);
        }
      }
    }
    
    // === JAPANESE GARDENER ===
    const gardenerX = 40 + Math.sin(t * 0.4) * 15;
    const gardenerY = 28;
    
    // Legs (walking animation)
    const legSwing = Math.sin(t * 2) * 1.5;
    for (let ly = 0; ly < 5; ly++) {
      // Left leg
      g.set(Math.floor(gardenerX - 1 + legSwing * 0.3), Math.floor(gardenerY + ly), ly < 2 ? "▌" : "│", KEYS[0]);
      // Right leg
      g.set(Math.floor(gardenerX + 1 - legSwing * 0.3), Math.floor(gardenerY + ly), ly < 2 ? "▌" : "│", KEYS[0]);
    }
    
    // Torso
    g.set(Math.floor(gardenerX) - 1, Math.floor(gardenerY - 2), "▓", KEYS[1]);
    g.set(Math.floor(gardenerX), Math.floor(gardenerY - 2), "█", KEYS[1]);
    g.set(Math.floor(gardenerX) + 1, Math.floor(gardenerY - 2), "▓", KEYS[1]);
    
    // Head
    g.set(Math.floor(gardenerX), Math.floor(gardenerY - 4), "●", KEYS[2]);
    g.set(Math.floor(gardenerX) - 1, Math.floor(gardenerY - 3), "░", KEYS[2]);
    g.set(Math.floor(gardenerX) + 1, Math.floor(gardenerY - 3), "░", KEYS[2]);
    
    // Eyes & mouth
    g.set(Math.floor(gardenerX) - 0.5, Math.floor(gardenerY - 3.5), "●", KEYS[0]);
    g.set(Math.floor(gardenerX) + 0.5, Math.floor(gardenerY - 3.5), "●", KEYS[0]);
    g.set(Math.floor(gardenerX), Math.floor(gardenerY - 2.5), "^", KEYS[2]);
    
    // Hat
    g.set(Math.floor(gardenerX), Math.floor(gardenerY - 5), "▲", KEYS[HUT]);
    
    // Arms & rake
    const armBend = Math.sin(t * 1.8) * 0.5;
    g.set(Math.floor(gardenerX - 1.5), Math.floor(gardenerY - 1), "▌", KEYS[1]);
    g.set(Math.floor(gardenerX + 1.5 + armBend), Math.floor(gardenerY - 1), "\\", KEYS[HUT + 1]);
    g.set(Math.floor(gardenerX + 2.5 + armBend), Math.floor(gardenerY + 1), "|", KEYS[HUT + 2]);
    
    // === PLAYFUL CAT ===
    const catX = 75 + Math.sin(t * 0.6) * 15;
    const catBounce = Math.abs(Math.sin(t * 2.2)) * 1.5;
    const catY = 30 - catBounce;
    
    // Body
    g.set(Math.floor(catX) - 1, Math.floor(catY), "▌", KEYS[3]);
    g.set(Math.floor(catX), Math.floor(catY), "●", KEYS[3]);
    g.set(Math.floor(catX) + 1, Math.floor(catY), "▐", KEYS[3]);
    
    // Head
    g.set(Math.floor(catX) + 1, Math.floor(catY) - 1, "◆", KEYS[3]);
    
    // Ears
    g.set(Math.floor(catX) + 0.5, Math.floor(catY) - 2, "^", KEYS[3]);
    g.set(Math.floor(catX) + 1.5, Math.floor(catY) - 2, "^", KEYS[3]);
    
    // Eyes
    const eyeTrack = Math.sin(t * 1.5) * 0.4;
    g.set(Math.floor(catX) + 0.5 + eyeTrack, Math.floor(catY) - 1, "●", KEYS[0]);
    g.set(Math.floor(catX) + 1.5 + eyeTrack, Math.floor(catY) - 1, "●", KEYS[0]);
    
    // Paws
    const pawStretch = Math.sin(t * 2.2) * 0.6;
    g.set(Math.floor(catX) - 0.5, Math.floor(catY) + 1 + pawStretch, "v", KEYS[3]);
    g.set(Math.floor(catX) + 1.5, Math.floor(catY) + 1 + pawStretch, "v", KEYS[3]);
    
    // Tail
    for (let s = 0; s < 4; s++) {
      const tx = catX - 1.5 + s;
      const ty = catY + 0.5 + Math.sin(t * 2.5 + s) * 0.8;
      g.set(Math.floor(tx), Math.floor(ty), "~", KEYS[3]);
    }
    
    // === DANDELIONS (drifting) ===
    for (let i = 0; i < 12; i++) {
      const phase = (t + i * 1.2) % 10;
      const dx = 15 + i * 7 + Math.sin(t * 0.3 + i) * 20;
      const dy = 5 + (phase * 2.5) % 15;
      
      if (dx > 0 && dx < cols && dy >= 0 && dy < rows) {
        g.set(Math.floor(dx), Math.floor(dy), "◇", KEYS[4]);
      }
    }
    
    // === HUT (simple) ===
    const hutX = 60, hutY = 23;
    for (let hx = 0; hx < 10; hx++) {
      const roofY = hutY - (Math.abs(hx - 5) / 5);
      g.set(hutX + hx, Math.floor(roofY), "▀", KEYS[HUT]);
    }
    for (let hy = 0; hy < 4; hy++) {
      g.set(hutX + 2, hutY + hy, "│", KEYS[HUT + 1]);
      g.set(hutX + 7, hutY + hy, "│", KEYS[HUT + 1]);
    }
    g.set(hutX + 4, hutY + 1, "■", KEYS[HUT + 2]);
    g.set(hutX + 5, hutY + 1, "■", KEYS[HUT + 2]);
    
    return g.frame();
  };
}
