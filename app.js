/**
 * Desktop Clicker Pro - Main Web Controller
 * Handles ZIP generation for the Node.js application and the local web preview.
 */

import JSZip from 'jszip';

class DesktopClickerPro {
    constructor() {
        this.recordedClicks = [];
        this.isRecording = false;
        this.isPlaying = false;
        this.playbackTimer = null;

        // UI Elements
        this.btnDownload = document.getElementById('btn-download');
        this.btnRecord = document.getElementById('btn-record');
        this.btnPlay = document.getElementById('btn-play');
        this.btnClear = document.getElementById('btn-clear');
        this.zone = document.getElementById('click-zone');
        this.pointCountEl = document.getElementById('point-count');
        this.intervalInput = document.getElementById('playback-speed');
        this.visualContainer = document.getElementById('visual-feedback-container');

        this.init();
    }

    init() {
        // ZIP Download
        this.btnDownload.addEventListener('click', () => this.generateAndDownloadZip());

        // Web Preview Listeners
        this.zone.addEventListener('mousedown', (e) => this.handlePreviewClick(e));
        this.btnRecord.addEventListener('click', () => this.toggleRecord());
        this.btnPlay.addEventListener('click', () => this.togglePlay());
        this.btnClear.addEventListener('click', () => this.clear());

        // Keyboard Hotkeys
        window.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            if (key === 'r') this.toggleRecord();
            if (key === 'p') this.togglePlay();
            if (key === 'c') this.clear();
        });

        // Audio initialization on interaction
        this.audioCtx = null;
        this.clickBuffer = null;
    }

    async initAudio() {
        if (this.audioCtx) return;
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        try {
            const response = await fetch('click-sound.mp3');
            const arrayBuffer = await response.arrayBuffer();
            this.clickBuffer = await this.audioCtx.decodeAudioData(arrayBuffer);
        } catch (e) {
            console.warn('Audio failed to load');
        }
    }

    playClickSound() {
        if (!this.clickBuffer || !this.audioCtx) return;
        const source = this.audioCtx.createBufferSource();
        source.buffer = this.clickBuffer;
        source.connect(this.audioCtx.destination);
        source.start(0);
    }

    handlePreviewClick(e) {
        this.initAudio();
        const rect = this.zone.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        this.createVisualRipple(e.clientX, e.clientY);

        if (this.isRecording) {
            this.recordedClicks.push({ x, y });
            this.updatePointCount();
            this.createPermanentDot(x, y);
        }
    }

    createVisualRipple(x, y) {
        const ripple = document.createElement('div');
        ripple.className = 'visual-click';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        document.body.appendChild(ripple);
        setTimeout(() => ripple.remove(), 400);
        this.playClickSound();
    }

    createPermanentDot(x, y) {
        const dot = document.createElement('div');
        dot.className = 'recorded-dot';
        dot.style.left = `${x}px`;
        dot.style.top = `${y}px`;
        this.visualContainer.appendChild(dot);
    }

    toggleRecord() {
        if (this.isPlaying) return;
        this.isRecording = !this.isRecording;
        this.btnRecord.classList.toggle('active-record', this.isRecording);
    }

    togglePlay() {
        if (this.isRecording) return;
        if (this.recordedClicks.length === 0) return;

        this.isPlaying = !this.isPlaying;
        this.btnPlay.classList.toggle('active-play', this.isPlaying);

        if (this.isPlaying) {
            this.playbackIndex = 0;
            this.runPlayback();
        } else {
            clearTimeout(this.playbackTimer);
        }
    }

    runPlayback() {
        if (!this.isPlaying) return;

        const point = this.recordedClicks[this.playbackIndex];
        const rect = this.zone.getBoundingClientRect();
        this.createVisualRipple(rect.left + point.x, rect.top + point.y);

        this.playbackIndex = (this.playbackIndex + 1) % this.recordedClicks.length;
        const interval = parseInt(this.intervalInput.value) || 500;
        this.playbackTimer = setTimeout(() => this.runPlayback(), interval);
    }

    clear() {
        this.isPlaying = false;
        this.isRecording = false;
        clearTimeout(this.playbackTimer);
        this.recordedClicks = [];
        this.visualContainer.innerHTML = '';
        this.updatePointCount();
        this.btnRecord.classList.remove('active-record');
        this.btnPlay.classList.remove('active-play');
    }

    updatePointCount() {
        this.pointCountEl.textContent = this.recordedClicks.length;
    }

    async generateAndDownloadZip() {
        const zip = new JSZip();

        // Node.js code strings
        const packageJson = JSON.stringify({
            name: "desktop-clicker-pro",
            version: "1.0.0",
            description: "Real desktop auto-clicker using Node.js and RobotJS",
            main: "index.js",
            dependencies: {
                "robotjs": "^0.6.0",
                "readline": "^1.3.0"
            },
            scripts: {
                "start": "node index.js"
            }
        }, null, 2);

        const indexJs = `
const robot = require('robotjs');
const readline = require('readline');

const clicks = [];
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.clear();
console.log("================================");
console.log("     DESKTOP CLICKER PRO");
console.log("================================");
console.log("1. Move mouse to target and press ENTER to record.");
console.log("2. Type 'play' + ENTER to start looping clicks.");
console.log("3. Type 'clear' + ENTER to reset points.");
console.log("4. Type 'exit' to quit.");
console.log("--------------------------------");

function ask() {
  rl.question('> ', (input) => {
    const cmd = input.trim().toLowerCase();
    
    if (cmd === 'play') {
      if (clicks.length === 0) {
        console.log("(!) Error: No positions recorded. Move mouse and hit enter first.");
        return ask();
      }
      console.log("Playback starting in 3 seconds... Press Ctrl+C to stop.");
      setTimeout(play, 3000);
    } else if (cmd === 'clear') {
      clicks.length = 0;
      console.log("(i) Positions cleared.");
      ask();
    } else if (cmd === 'exit') {
      process.exit();
    } else {
      const pos = robot.getMousePos();
      clicks.push(pos);
      console.log(\`Captured: \${pos.x}, \${pos.y} (Point #\${clicks.length})\`);
      ask();
    }
  });
}

function play() {
  let i = 0;
  console.log("Playback Running...");
  const loop = setInterval(() => {
    const pos = clicks[i];
    robot.moveMouse(pos.x, pos.y);
    robot.mouseClick();
    console.log(\`[Click] -> \${pos.x}, \${pos.y}\`);
    i = (i + 1) % clicks.length;
  }, 1000);
}

ask();
        `.trim();

        const readmeMd = `
# Desktop Clicker Pro

This is a Node.js desktop automation script for recording and looping mouse clicks.

## Setup
1. Ensure you have **Node.js** (v16+) installed.
2. Open your terminal/command prompt in this folder.

### ⚠️ System Requirements (Prerequisites)
Before running \`npm install\`, ensure your system has the necessary build tools:

**Linux (Ubuntu/Debian):**
Run this command to install required X11 headers:
\`\`\`bash
sudo apt-get update && sudo apt-get install libxtst-dev libpng++-dev
\`\`\`

**Windows:**
Install [Node-Gyp Build Tools](https://github.com/nodejs/node-gyp#on-windows) or run:
\`\`\`powershell
npm install --global windows-build-tools
\`\`\`
(Or install "Desktop development with C++" via Visual Studio Installer)

**macOS:**
\`\`\`bash
xcode-select --install
\`\`\`

3. Run \`npm install\`.
4. Run \`npm start\`.

## How to use
- Move your mouse anywhere on your screen and press **ENTER** in the terminal to record that point.
- Once you've recorded your points, type \`play\` and press **ENTER**.
- The script will wait 3 seconds, then start clicking through your points on a loop.
- Use **Ctrl+C** to stop.
        `.trim();

        // Add files to zip
        zip.file("package.json", packageJson);
        zip.file("index.js", indexJs);
        zip.file("README.md", readmeMd);

        // Generate and trigger download
        const content = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = "desktop-clicker-pro.zip";
        a.click();
        URL.revokeObjectURL(url);
    }
}

// Start
new DesktopClickerPro();