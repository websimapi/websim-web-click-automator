/**
 * Click Automator Logic
 * Handles recording mouse positions and replaying them with visual feedback.
 */

class ClickAutomator {
    constructor() {
        this.recordedClicks = [];
        this.isRecording = false;
        this.isPlaying = false;
        this.playbackIndex = 0;
        this.playbackTimer = null;
        this.totalClicksDetected = 0;

        // UI Elements
        this.zone = document.getElementById('click-zone');
        this.statusBadge = document.getElementById('status');
        this.btnRecord = document.getElementById('btn-record');
        this.btnPlay = document.getElementById('btn-play');
        this.btnClear = document.getElementById('btn-clear');
        this.logEl = document.getElementById('log');
        this.pointCountEl = document.getElementById('point-count');
        this.clickCountEl = document.getElementById('click-count');
        this.intervalInput = document.getElementById('playback-speed');
        this.visualContainer = document.getElementById('visual-feedback-container');

        this.init();
    }

    init() {
        // Event Listeners
        this.zone.addEventListener('mousedown', (e) => this.handleZoneClick(e));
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

        // Audio setup
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        this.clickBuffer = null;
        this.loadSound();
    }

    async loadSound() {
        try {
            const response = await fetch('click-sound.mp3');
            const arrayBuffer = await response.arrayBuffer();
            this.clickBuffer = await this.audioCtx.decodeAudioData(arrayBuffer);
        } catch (e) {
            console.error('Failed to load click sound', e);
        }
    }

    playClickSound() {
        if (!this.clickBuffer) return;
        const source = this.audioCtx.createBufferSource();
        source.buffer = this.clickBuffer;
        source.connect(this.audioCtx.destination);
        source.start(0);
    }

    log(message) {
        const entry = document.createElement('div');
        entry.className = 'log-entry';
        entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
        this.logEl.prepend(entry);
    }

    handleZoneClick(e) {
        // Only trigger if clicking within the zone
        const rect = this.zone.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        this.totalClicksDetected++;
        this.clickCountEl.textContent = this.totalClicksDetected;
        this.createVisualRipple(e.clientX, e.clientY);

        if (this.isRecording) {
            this.recordedClicks.push({ x, y });
            this.updatePointCount();
            this.createPermanentDot(x, y);
            this.log(`Recorded click at ${Math.round(x)}, ${Math.round(y)}`);
        }
    }

    createVisualRipple(x, y) {
        const ripple = document.createElement('div');
        ripple.className = 'visual-click';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        document.body.appendChild(ripple);
        setTimeout(() => ripple.remove(), 500);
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
        
        if (this.isRecording) {
            this.statusBadge.textContent = 'Recording...';
            this.statusBadge.className = 'status-badge recording';
            this.log('Recording started.');
        } else {
            this.statusBadge.textContent = 'Ready';
            this.statusBadge.className = 'status-badge';
            this.log('Recording stopped.');
        }
    }

    togglePlay() {
        if (this.isRecording) return;
        if (this.recordedClicks.length === 0) {
            this.log('Nothing to play! Record some clicks first.');
            return;
        }

        this.isPlaying = !this.isPlaying;
        this.btnPlay.classList.toggle('active-play', this.isPlaying);

        if (this.isPlaying) {
            this.statusBadge.textContent = 'Playing...';
            this.statusBadge.className = 'status-badge playing';
            this.playbackIndex = 0;
            this.log('Playback started.');
            this.runPlayback();
        } else {
            this.stopPlayback();
        }
    }

    runPlayback() {
        if (!this.isPlaying) return;

        const point = this.recordedClicks[this.playbackIndex];
        const rect = this.zone.getBoundingClientRect();
        
        // Visual simulation of click
        this.createVisualRipple(rect.left + point.x, rect.top + point.y);
        
        // In a real browser environment, we can't truly trigger a system-level click
        // but we can dispatch events to our own elements if needed.
        this.totalClicksDetected++;
        this.clickCountEl.textContent = this.totalClicksDetected;

        this.playbackIndex = (this.playbackIndex + 1) % this.recordedClicks.length;
        
        const interval = parseInt(this.intervalInput.value) || 500;
        this.playbackTimer = setTimeout(() => this.runPlayback(), interval);
    }

    stopPlayback() {
        this.isPlaying = false;
        clearTimeout(this.playbackTimer);
        this.statusBadge.textContent = 'Ready';
        this.statusBadge.className = 'status-badge';
        this.btnPlay.classList.remove('active-play');
        this.log('Playback stopped.');
    }

    updatePointCount() {
        this.pointCountEl.textContent = this.recordedClicks.length;
    }

    clear() {
        this.stopPlayback();
        this.isRecording = false;
        this.btnRecord.classList.remove('active-record');
        this.recordedClicks = [];
        this.visualContainer.innerHTML = '';
        this.updatePointCount();
        this.totalClicksDetected = 0;
        this.clickCountEl.textContent = '0';
        this.log('Memory cleared.');
    }
}

// Initialize the app
new ClickAutomator();