# Garden Breeze - Quick Start Guide

## 🎬 For Your 13-inch MacBook (Testing)

### Terminal View (Recommended for Wall Projection)
```bash
cd /path/to/ascii-magic-art
node bin/cli.js garden-breeze
```

**To see it better on 13" screen:**
1. Open Terminal
2. Go to Terminal → Preferences → Profiles
3. Set Font to: **Courier New, 14-16pt**
4. Click "Default"
5. Run: `node bin/cli.js garden-breeze`
6. Press Cmd+Ctrl+F for full screen

### Browser View (Alternative)
```bash
# In one terminal
npx serve .

# In another, open browser
open http://localhost:3000/garden-breeze.html
```
The page renders the piece live (via the `<ascii-art>` web component) and
always fills the entire window edge-to-edge, so no zooming is needed. Press
`F` for fullscreen, `space` to pause/resume, `H` to hide the on-screen HUD.

---

## 🎨 What You'll See

**240×120 character grid** (square cells) with:
- ⛰️ **Rolling hills** - A continuous, densely cross-hatched ridge line
- 🌱 **Grass field** - Dense texture with 10 color levels
- 🧑‍🌾 **Gardener** - Walking a haphazard 2D path across the field
- 🐱 **Cat** - Walking (not bouncing) on its own independent haphazard path
- 🏠 **Hut** - With roof, windows, door, door knob
- 🌸 **Dandelions** - 35 elements drifting with the breeze
- 🍃 **Wind** - A subtle breeze effect confined to the open horizon

The animation runs in real time (driven by `requestAnimationFrame`), so it
never loops or repeats on a fixed cycle.

---

## 🎪 For Wall Projection (Raspberry Pi Zero)

### Setup Commands
```bash
# SSH into Pi
ssh pi@raspberrypi

# Navigate to project
cd ascii-magic-art

# Run the animation
node bin/cli.js garden-breeze
```

### Configure Terminal Size
```bash
# Set to match the grid
stty rows 120 cols 240
export TERM=xterm-256color
```

### HDMI Setup
```bash
# Configure Pi boot config
sudo nano /boot/config.txt

# Add these lines:
hdmi_force_hotplug=1
hdmi_drive=2
hdmi_group=2
hdmi_mode=16

# Save and reboot
sudo reboot
```

---

## 📊 Technical Specs

| Property | Value |
|----------|-------|
| Resolution | 240 columns × 120 rows (square cells) |
| Total characters | 28,800 per frame |
| Animation | 12 FPS, real-time (never loops) |
| Character set | 20+ ASCII characters |
| Color levels | 40+ distinct colors |

---

## 🎯 Projector Optimization

**On Your Projector:**
1. Set Brightness to HIGH
2. Set Contrast to 70-80%
3. Use "Vivid" or "Cinema" color mode
4. Adjust distance: 8-12 feet for best viewing
5. Adjust terminal font size until characters are perfect

**On Pi Zero:**
1. Adjust terminal font size (via SSH)
2. Full-screen output to projector
3. Animation runs continuously

---

## 🔧 Troubleshooting

| Problem | Solution |
|---------|----------|
| Characters too small | Increase terminal font size |
| Colors not showing | Set `export TERM=xterm-256color` |
| Animation stuttering | Check CPU with `htop` |
| Browser page blank | Serve the folder over HTTP: `npx serve .` (the `<ascii-art>` component needs ES module imports, which `file://` blocks) |

---

## 📁 File Locations

```
ascii-magic-art/
├── pieces/garden-breeze.js        ← Main ASCII art (edit to customize)
├── garden-breeze.html              ← Browser viewer (renders live, no pre-baked frames)
├── bin/cli.js                       ← Terminal runner
└── .docs/
    ├── WALL-PROJECTION-GUIDE.md    ← Detailed setup guide
    └── GARDEN-BREEZE-GUIDE.md      ← Technical details
```

---

## 🚀 Next Steps

1. ✅ Test on MacBook terminal
2. ✅ Adjust font size for visibility
3. ✅ Copy to Raspberry Pi
4. ✅ Configure HDMI output
5. ✅ Set up projector
6. ✅ Enjoy on the wall!

---

## 💡 Tips for Best Results

- Use **dark terminal theme** (reduces eye strain)
- Use **monospace font** (Courier New or Monaco)
- Ensure **256-color terminal support** (`tput colors` → 256)
- **Dim ambient lighting** in projection room
- **Test colors** on projector before final setup

---

For detailed information, see:
- **WALL-PROJECTION-GUIDE.md** - Complete setup instructions
- **GARDEN-BREEZE-GUIDE.md** - Technical deep dive

Enjoy your Garden Breeze! 🌿

