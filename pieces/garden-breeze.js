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
  cols: 120,
  rows: 50,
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
      
      if (y < 10) {
        // === SKY (gradient) ===
        const skyIdx = Math.min(4, Math.floor((y / 10) * 5));
        ch = " ";
        co = KEYS[SKY + skyIdx];
      } else if (y < 24) {
        // === MOUNTAINS (textured with bold blocks) ===
        const mtnNoise = fbm(x / 30, (y - 10) / 15, 3);
        const texture = noise2(x / 5, y / 4, 5);
        
        // Use bold block characters for mountain
        if (mtnNoise > 0.4 && texture > 0.3) ch = "█";
        else if (texture > 0.5) ch = "▓";
        else if (texture > 0.3) ch = "▒";
        else ch = " ";
        
        const mtnIdx = Math.min(6, Math.floor(mtnNoise * 7));
        co = KEYS[MOUNTAIN + mtnIdx];
      } else {
        // === GRASS (bold characters) ===
        const grassN1 = fbm(x / 20, y / 15, 2);
        const grassN2 = noise2(x / 5, y / 5, 5);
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
    for (let y = 20; y < 35; y++) {
      for (let x = 15; x < 28; x++) {
        const wobble = Math.sin(y * 0.3 + t) * 3;
        const wx = Math.round(x + wobble);
        
        if (wx > 14 && wx < 30 && y < rows) {
          g.set(wx, y, "≈", KEYS[WATER]);
        }
      }
    }
    
    // === GARDENER (position and animation) ===
    const gardX = Math.round(35 + Math.sin(t * 0.3) * 15);
    const gardY = 36;
    
    // Hat
    g.set(gardX, gardY - 8, "▲", KEYS[HUT]);
    g.set(gardX - 1, gardY - 7, " ", KEYS[HUT]);
    g.set(gardX + 1, gardY - 7, " ", KEYS[HUT]);
    
    // Head
    g.set(gardX, gardY - 6, "O", KEYS[CHAR]);
    g.set(gardX - 1, gardY - 5, ".", KEYS[CHAR + 2]);
    g.set(gardX + 1, gardY - 5, ".", KEYS[CHAR + 2]);
    
    // Torso  
    g.set(gardX - 1, gardY - 3, "\\", KEYS[CHAR]);
    g.set(gardX, gardY - 3, "|", KEYS[CHAR]);
    g.set(gardX + 1, gardY - 3, "/", KEYS[CHAR]);
    g.set(gardX, gardY - 2, "█", KEYS[CHAR]);
    
    // Legs
    g.set(gardX - 1, gardY, "|", KEYS[CHAR + 1]);
    g.set(gardX + 1, gardY, "|", KEYS[CHAR + 1]);
    
    // === CAT (position and animation) ===
    const catX = Math.round(80 + Math.sin(t * 0.4) * 15);
    const catBounce = Math.abs(Math.sin(t * 2)) * 2;
    const catY = Math.round(38 - catBounce);
    
    // Body and head
    g.set(catX - 2, catY, "(", KEYS[CHAR]);
    g.set(catX - 1, catY, "@", KEYS[CHAR]);
    g.set(catX, catY, ")", KEYS[CHAR]);
    
    // Ears
    g.set(catX - 2, catY - 2, "^", KEYS[CHAR]);
    g.set(catX, catY - 2, "^", KEYS[CHAR]);
    
    // Eyes
    g.set(catX - 2, catY - 1, ".", KEYS[CHAR + 2]);
    g.set(catX, catY - 1, ".", KEYS[CHAR + 2]);
    
    // Paws
    g.set(catX - 2, catY + 2, "v", KEYS[CHAR]);
    g.set(catX, catY + 2, "v", KEYS[CHAR]);
    
    // Tail
    for (let s = 0; s < 5; s++) {
      const tx = Math.round(catX + 1 + s);
      const ty = Math.round(catY + Math.sin(t * 2.5 + s * 0.3) * 1.5);
      g.set(tx, ty, "~", KEYS[CHAR + 1]);
    }
    
    // === DANDELIONS (drifting) ===
    for (let i = 0; i < 15; i++) {
      const phase = (t + i * 1.5) % 15;
      const dx = Math.round(20 + i * 7 + Math.sin(t * 0.2 + i) * 20);
      const dy = Math.round(5 + (phase * 2) % 15);
      
      if (dx > 0 && dx < cols && dy >= 0 && dy < rows) {
        g.set(dx, dy, "*", KEYS[WATER]);
      }
    }
    
    // === HUT (larger structure) ===
    const hutX = 60, hutY = 28;
    
    // Roof
    for (let hx = 0; hx < 12; hx++) {
      const roofY = hutY - 3 - Math.abs(hx - 6) / 4;
      g.set(hutX + hx, Math.round(roofY), "▀", KEYS[HUT]);
    }
    
    // Walls
    for (let hy = 0; hy < 5; hy++) {
      g.set(hutX + 2, hutY + hy, "█", KEYS[HUT + 1]);
      g.set(hutX + 9, hutY + hy, "█", KEYS[HUT + 1]);
    }
    
    // Door
    g.set(hutX + 5, hutY + 1, "█", KEYS[HUT + 2]);
    g.set(hutX + 6, hutY + 1, "█", KEYS[HUT + 2]);
    g.set(hutX + 5, hutY + 2, "█", KEYS[HUT + 2]);
    g.set(hutX + 6, hutY + 2, "█", KEYS[HUT + 2]);
    
    return g.frame();
  };
}
