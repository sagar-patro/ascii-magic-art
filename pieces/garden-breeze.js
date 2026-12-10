/* garden-breeze: Japanese garden with wandering gardener, playful cat, and drifting dandelions.
 * Uses BOLD ASCII shapes for clear visual rendering. */
import { Grid, palette, gradient, KEYS, fbm, noise2, clamp, lerp, rng } from "../lib/kit.js";

const P = [];
const add = (c) => { const o = P.length; P.push(...c); return o; };

// === PALETTES ===
const SKY = add(gradient(["#f0e8dc", "#f5ebe2", "#fce8d4", "#fff0e0"], 5));
const MOUNTAIN = add(gradient(["#b8a890", "#d8c8b0", "#a89080", "#8a7060", "#6a5a4a"], 7));
const GRASS = add(gradient(["#9adc80", "#7ac860", "#5a9840", "#4a8820", "#2a6810", "#1a4810"], 8));
const HUT = add(gradient(["#c8a870", "#9a7840", "#8a6830", "#6a4a20"], 4));
const WATER = add(gradient(["#6ab8d0", "#4a9ab0", "#2a7a90", "#1a5a70"], 4));
const CHAR = add(["#d4a070", "#b88850", "#000000", "#ffffff", "#ffff00"]);

export const meta = {
  slug: "garden-breeze",
  name: "Garden Breeze",
  category: "landscapes",
  note: "A serene Japanese garden with wandering gardener, playful cat, drifting dandelions, and misty mountains.",
  tags: ["garden", "japanese", "peaceful", "nature", "landscape", "zen"],
  cols: 60,
  rows: 25,
  fps: 12,
  palette: palette(P),
};

export default function create() {
  const { cols, rows } = meta;
  const g = new Grid(cols, rows);
  
  return (t) => {
    // === FILL EVERY CELL ===
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      let ch = " ";
      let co;
      
      if (y < 5) {
        // === SKY (gradient) ===
        const skyIdx = Math.min(4, Math.floor((y / 5) * 5));
        ch = " ";
        co = KEYS[SKY + skyIdx];
      } else if (y < 12) {
        // === MOUNTAINS (textured with bold blocks) ===
        const mtnNoise = fbm(x / 15, (y - 5) / 8, 3);
        const texture = noise2(x / 3, y / 2, 5);
        
        // Use bold block characters for mountain
        if (mtnNoise > 0.4 && texture > 0.3) ch = "█";
        else if (texture > 0.5) ch = "▓";
        else if (texture > 0.3) ch = "▒";
        else ch = " ";
        
        const mtnIdx = Math.min(6, Math.floor(mtnNoise * 7));
        co = KEYS[MOUNTAIN + mtnIdx];
      } else {
        // === GRASS (bold characters) ===
        const grassN1 = fbm(x / 10, y / 8, 2);
        const grassN2 = noise2(x / 3, y / 3, 5);
        const totalN = (grassN1 + grassN2) * 0.5;
        
        // Use bold grass shapes
        if (totalN > 0.5) ch = "▓";
        else if (totalN > 0.4) ch = "▒";
        else if (totalN > 0.3) ch = "░";
        else ch = " ";
        
        const grassIdx = Math.min(7, Math.floor((totalN + 0.3) * 8));
        co = KEYS[GRASS + grassIdx];
      }
      
      g.set(x, y, ch, co);
    }
    
    // === WATER STREAM (animated) ===
    for (let y = 10; y < 18; y++) {
      for (let x = 8; x < 14; x++) {
        const wobble = Math.sin(y * 0.5 + t) * 1.5;
        const wx = Math.round(x + wobble);
        
        if (wx > 7 && wx < 15 && y < rows) {
          g.set(wx, y, "≈", KEYS[WATER]);
        }
      }
    }
    
    // === GARDENER (position and animation) ===
    const gardX = Math.round(20 + Math.sin(t * 0.3) * 8);
    const gardY = 18;
    
    // Hat
    g.set(gardX, gardY - 4, "▲", KEYS[HUT]);
    
    // Head
    g.set(gardX, gardY - 3, "●", KEYS[CHAR]);
    
    // Torso  
    g.set(gardX, gardY - 1, "█", KEYS[CHAR]);
    
    // Legs
    const legSwing = Math.sin(t * 2) * 1;
    const lx1 = Math.round(gardX - 1);
    const lx2 = Math.round(gardX + 1);
    g.set(lx1, gardY + 1, "|", KEYS[CHAR + 1]);
    g.set(lx2, gardY + 1, "|", KEYS[CHAR + 1]);
    
    // Arms & rake
    g.set(gardX - 2, gardY - 1, "\\", KEYS[CHAR]);
    g.set(gardX + 2, gardY - 1, "/", KEYS[HUT + 2]);
    
    // === CAT (position and animation) ===
    const catX = Math.round(45 + Math.sin(t * 0.4) * 8);
    const catBounce = Math.abs(Math.sin(t * 2)) * 1;
    const catY = Math.round(19 - catBounce);
    
    // Body
    g.set(catX, catY, "@", KEYS[CHAR]);
    g.set(catX - 1, catY, "(", KEYS[CHAR]);
    g.set(catX + 1, catY, ")", KEYS[CHAR]);
    
    // Head and ears
    g.set(catX, catY - 1, "^", KEYS[CHAR]);
    g.set(catX - 1, catY - 2, "^", KEYS[CHAR]);
    g.set(catX + 1, catY - 2, "^", KEYS[CHAR]);
    
    // Paws
    g.set(catX - 1, catY + 1, "v", KEYS[CHAR]);
    g.set(catX + 1, catY + 1, "v", KEYS[CHAR]);
    
    // === DANDELIONS (drifting) ===
    for (let i = 0; i < 8; i++) {
      const phase = (t + i * 1.5) % 8;
      const dx = Math.round(10 + i * 6 + Math.sin(t * 0.2 + i) * 10);
      const dy = Math.round(3 + (phase * 1.5) % 8);
      
      if (dx > 0 && dx < cols && dy >= 0 && dy < rows) {
        g.set(dx, dy, "*", KEYS[WATER]);
      }
    }
    
    // === HUT (simple bold structure) ===
    const hutX = 35, hutY = 14;
    for (let hx = 0; hx < 7; hx++) {
      g.set(hutX + hx, hutY - 2, "▀", KEYS[HUT]);
    }
    for (let hy = 0; hy < 3; hy++) {
      g.set(hutX + 1, hutY + hy, "█", KEYS[HUT + 1]);
      g.set(hutX + 5, hutY + hy, "█", KEYS[HUT + 1]);
    }
    g.set(hutX + 3, hutY + 1, "█", KEYS[HUT + 2]); // door
    
    return g.frame();
  };
}
