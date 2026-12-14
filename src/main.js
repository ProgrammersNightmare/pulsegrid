import './style.css';
import { SynthEngine } from './audio/synthEngine.js';
import { clonePreset, createEmptyGrid, STEPS_PER_BAR, TRACKS } from './sequencer/patterns.js';
import { SequencerUI } from './ui/sequencerUi.js';

const synth = new SynthEngine();
let patternGrid = clonePreset('techno');

let isPlaying = false;
let isExporting = false;
let bpm = 124;
let swingPercent = 0;
let currentStep = 0;
let nextNoteTime = 0;
let timerId = null;

function getStepDuration(stepIndex) {
  const sixteenth = 60.0 / bpm / 4.0;
  const swingOffset = swingPercent / 100.0;
  if (stepIndex % 2 === 1) {
    return sixteenth * (1 + swingOffset * 0.5);
  }
  return sixteenth * (1 - swingOffset * 0.25);
}

function scheduleStep(stepIndex, time) {
  for (const track of TRACKS) {
    if (patternGrid[track.id][stepIndex]) {
      synth.triggerTrack(track.id, stepIndex, time);
    }
  }
}

function scheduler() {
  const ctx = synth.ensureContext();
  if (!ctx) return;

  const lookaheadSec = 0.08;
  while (nextNoteTime < ctx.currentTime + lookaheadSec) {
    scheduleStep(currentStep, nextNoteTime);
    ui.setPlayhead(currentStep);

    const stepDur = getStepDuration(currentStep);
    nextNoteTime += stepDur;
    currentStep = (currentStep + 1) % STEPS_PER_BAR;
  }
}

function startPlayback() {
  const ctx = synth.ensureContext();
  if (!ctx) return;
  if (isPlaying) return;

  isPlaying = true;
  currentStep = 0;
  nextNoteTime = ctx.currentTime + 0.02;
  ui.setPlayingState(true);
  scheduler();
  timerId = window.setInterval(scheduler, 25);
}

function pausePlayback() {
  isPlaying = false;
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
  ui.setPlayingState(false);
}

function stopPlayback() {
  pausePlayback();
  currentStep = 0;
  ui.setPlayhead(-1);
}

async function handleExportWav() {
  if (isExporting) return;
  isExporting = true;
  ui.setExportingState(true);

  try {
    const wavBlob = await synth.renderLoopToWavBlob({
      grid: patternGrid,
      tracks: TRACKS,
      stepsPerBar: STEPS_PER_BAR,
      bpm,
      swingPercent,
    });

    const url = URL.createObjectURL(wavBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pulsegrid-${bpm}bpm.wav`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    isExporting = false;
    ui.setExportingState(false);
  }
}

const scopeCanvas = document.getElementById('scope-canvas');

const ui = new SequencerUI({
  grid: patternGrid,
  scopeCanvas,
  onToggleCell: (trackId, step, active) => {
    if (active) {
      synth.triggerTrack(trackId, step);
    }
  },
  onTogglePlay: () => {
    if (isPlaying) {
      pausePlayback();
    } else {
      startPlayback();
    }
  },
  onStop: () => {
    stopPlayback();
  },
  onExportWav: () => {
    handleExportWav();
  },
  onClear: () => {
    patternGrid = createEmptyGrid();
    ui.setGrid(patternGrid);
    ui.resetPresetSelect('empty');
  },
  onBpmChange: (nextBpm) => {
    bpm = nextBpm;
  },
  onSwingChange: (nextSwing) => {
    swingPercent = nextSwing;
  },
  onPresetChange: (presetKey) => {
    patternGrid = clonePreset(presetKey);
    ui.setGrid(patternGrid);
  },
});

function renderLoop() {
  ui.renderScope(synth.getScopeBuffers());
  requestAnimationFrame(renderLoop);
}

requestAnimationFrame(renderLoop);