import { STEPS_PER_BAR, TRACKS } from '../sequencer/patterns.js';

export class SequencerUI {
  constructor({
    grid,
    scopeCanvas,
    onToggleCell,
    onTogglePlay,
    onStop,
    onExportWav,
    onClear,
    onBpmChange,
    onSwingChange,
    onPresetChange,
  }) {
    this.grid = grid;
    this.scopeCanvas = scopeCanvas;
    this.scopeCtx = scopeCanvas.getContext('2d');
    this.onToggleCell = onToggleCell;

    this.stepHeadersEl = document.getElementById('step-headers');
    this.tracksContainerEl = document.getElementById('tracks-container');
    this.stepReadoutEl = document.getElementById('step-readout');
    this.playBtnEl = document.getElementById('btn-play');
    this.stopBtnEl = document.getElementById('btn-stop');
    this.exportBtnEl = document.getElementById('btn-export');
    this.clearBtnEl = document.getElementById('btn-clear');
    this.bpmInputEl = document.getElementById('bpm-input');
    this.swingSliderEl = document.getElementById('swing-slider');
    this.swingValEl = document.getElementById('swing-val');
    this.presetSelectEl = document.getElementById('preset-select');

    this.cellElements = new Map();
    this.headerElements = [];

    this.buildGridDom();
    this.bindTransport(
      onTogglePlay,
      onStop,
      onExportWav,
      onClear,
      onBpmChange,
      onSwingChange,
      onPresetChange
    );
    this.resizeScope();
    window.addEventListener('resize', () => this.resizeScope());
  }

  buildGridDom() {
    this.stepHeadersEl.innerHTML = '';
    const cornerSpacer = document.createElement('div');
    cornerSpacer.className = 'section-label';
    cornerSpacer.textContent = 'TRACK';
    this.stepHeadersEl.appendChild(cornerSpacer);

    this.headerElements = [];
    for (let step = 0; step < STEPS_PER_BAR; step++) {
      const hdr = document.createElement('div');
      hdr.className = 'step-header-cell';
      if (step % 4 === 0) hdr.classList.add('beat-start');
      hdr.textContent = String(step + 1).padStart(2, '0');
      this.stepHeadersEl.appendChild(hdr);
      this.headerElements.push(hdr);
    }

    this.tracksContainerEl.innerHTML = '';
    this.cellElements.clear();

    for (const track of TRACKS) {
      const rowEl = document.createElement('div');
      rowEl.className = 'track-row';

      const infoEl = document.createElement('div');
      infoEl.className = 'track-info';

      const swatchEl = document.createElement('span');
      swatchEl.className = 'track-swatch';
      swatchEl.style.backgroundColor = track.color;

      const nameEl = document.createElement('span');
      nameEl.textContent = track.name;

      infoEl.appendChild(swatchEl);
      infoEl.appendChild(nameEl);
      rowEl.appendChild(infoEl);

      for (let step = 0; step < STEPS_PER_BAR; step++) {
        const cellBtn = document.createElement('button');
        cellBtn.type = 'button';
        cellBtn.className = 'step-cell';
        cellBtn.style.setProperty('--track-color', track.color);
        cellBtn.dataset.trackId = track.id;
        cellBtn.dataset.step = String(step);

        cellBtn.addEventListener('click', () => {
          const nextVal = !this.grid[track.id][step];
          this.grid[track.id][step] = nextVal;
          cellBtn.classList.toggle('active', nextVal);
          this.onToggleCell(track.id, step, nextVal);
        });

        rowEl.appendChild(cellBtn);
        this.cellElements.set(`${track.id}:${step}`, cellBtn);
      }

      this.tracksContainerEl.appendChild(rowEl);
    }

    this.syncGridActiveStates();
  }

  setGrid(nextGrid) {
    this.grid = nextGrid;
    this.syncGridActiveStates();
  }

  syncGridActiveStates() {
    for (const track of TRACKS) {
      for (let step = 0; step < STEPS_PER_BAR; step++) {
        const active = Boolean(this.grid[track.id]?.[step]);
        const el = this.cellElements.get(`${track.id}:${step}`);
        if (el) {
          el.classList.toggle('active', active);
        }
      }
    }
  }

  setPlayhead(currentStep) {
    this.headerElements.forEach((hdr, idx) => {
      hdr.classList.toggle('playhead', idx === currentStep);
    });

    for (const [key, el] of this.cellElements.entries()) {
      const step = Number(key.split(':')[1]);
      el.classList.toggle('current-step', step === currentStep);
    }

    if (currentStep >= 0) {
      this.stepReadoutEl.textContent = `STEP: ${String(currentStep + 1).padStart(2, '0')} / ${STEPS_PER_BAR}`;
    } else {
      this.stepReadoutEl.textContent = `STEP: -- / ${STEPS_PER_BAR}`;
    }
  }

  setPlayingState(isPlaying) {
    this.playBtnEl.textContent = isPlaying ? 'PAUSE' : 'PLAY';
    this.playBtnEl.classList.toggle('playing', isPlaying);
  }

  setExportingState(isExporting) {
    this.exportBtnEl.disabled = isExporting;
    this.exportBtnEl.textContent = isExporting ? 'RENDERING...' : 'EXPORT WAV';
  }

  resetPresetSelect(value = 'empty') {
    this.presetSelectEl.value = value;
  }

  bindTransport(
    onTogglePlay,
    onStop,
    onExportWav,
    onClear,
    onBpmChange,
    onSwingChange,
    onPresetChange
  ) {
    this.playBtnEl.addEventListener('click', () => onTogglePlay());
    this.stopBtnEl.addEventListener('click', () => onStop());
    this.exportBtnEl.addEventListener('click', () => onExportWav());
    this.clearBtnEl.addEventListener('click', () => onClear());

    this.bpmInputEl.addEventListener('change', () => {
      const raw = Number(this.bpmInputEl.value);
      const clamped = Math.max(60, Math.min(200, Number.isFinite(raw) ? raw : 124));
      this.bpmInputEl.value = String(clamped);
      onBpmChange(clamped);
    });

    this.swingSliderEl.addEventListener('input', () => {
      const swing = Number(this.swingSliderEl.value);
      this.swingValEl.textContent = `${swing}%`;
      onSwingChange(swing);
    });

    this.presetSelectEl.addEventListener('change', () => {
      onPresetChange(this.presetSelectEl.value);
    });
  }

  resizeScope() {
    const rect = this.scopeCanvas.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(60, Math.floor(rect.height));
    if (this.scopeCanvas.width !== w || this.scopeCanvas.height !== h) {
      this.scopeCanvas.width = w;
      this.scopeCanvas.height = h;
    }
  }

  renderScope(buffers) {
    const ctx = this.scopeCtx;
    const w = this.scopeCanvas.width;
    const h = this.scopeCanvas.height;

    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#192030';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    if (!buffers) return;

    const { wave, spectrum } = buffers;

    const barCount = 64;
    const barWidth = w / barCount;
    for (let i = 0; i < barCount; i++) {
      const val = spectrum[i] / 255;
      const barH = val * (h * 0.75);
      ctx.fillStyle = 'rgba(59, 130, 246, 0.22)';
      ctx.fillRect(i * barWidth, h - barH, Math.max(1, barWidth - 2), barH);
    }

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const sliceWidth = w / wave.length;
    for (let i = 0; i < wave.length; i++) {
      const v = wave[i] / 128.0;
      const y = (v * h) / 2;
      const x = i * sliceWidth;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}