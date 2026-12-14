const SCALE_FREQS = [110.0, 130.81, 146.83, 164.81, 196.0, 220.0, 261.63, 329.63];

function writeAscii(view, offset, str) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function audioBufferToWavBlob(audioBuffer) {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const numSamples = audioBuffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataByteLength = numSamples * blockAlign;
  const bufferLength = 44 + dataByteLength;

  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');

  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM integer format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bytesPerSample * 8, true);

  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  const channels = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export class SynthEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.timeDomainData = null;
    this.frequencyData = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.7;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.8;

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.timeDomainData = new Uint8Array(this.analyser.fftSize);
      this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  triggerTrackOnDestination(ctx, destination, trackId, stepIndex, time) {
    if (trackId === 'kick') {
      this.playKick(ctx, destination, time);
    } else if (trackId === 'snare') {
      this.playSnare(ctx, destination, time);
    } else if (trackId === 'hat') {
      this.playHat(ctx, destination, time);
    } else if (trackId === 'bass') {
      const note = SCALE_FREQS[stepIndex % 4] * 0.5;
      this.playBass(ctx, destination, time, note);
    } else if (trackId === 'arp') {
      const note = SCALE_FREQS[(stepIndex * 2 + 2) % SCALE_FREQS.length];
      this.playArp(ctx, destination, time, note);
    }
  }

  triggerTrack(trackId, stepIndex, time = null) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = time !== null ? time : ctx.currentTime;
    this.triggerTrackOnDestination(ctx, this.masterGain, trackId, stepIndex, t);
  }

  playKick(ctx, destination, time) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

    gain.gain.setValueAtTime(0.9, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(gain);
    gain.connect(destination);

    osc.start(time);
    osc.stop(time + 0.24);
  }

  playSnare(ctx, destination, time) {
    const duration = 0.15;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const samples = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(950, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    noise.start(time);
    noise.stop(time + duration);
  }

  playHat(ctx, destination, time) {
    const duration = 0.055;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const samples = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.2);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6200, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    noise.start(time);
    noise.stop(time + duration);
  }

  playBass(ctx, destination, time, freq) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, time);
    filter.frequency.exponentialRampToValueAtTime(140, time + 0.18);

    gain.gain.setValueAtTime(0.32, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    osc.start(time);
    osc.stop(time + 0.22);
  }

  playArp(ctx, destination, time, freq) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.14, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    osc.connect(gain);
    gain.connect(destination);

    osc.start(time);
    osc.stop(time + 0.12);
  }

  async renderLoopToWavBlob({ grid, tracks, stepsPerBar, bpm, swingPercent }) {
    const sampleRate = 44100;
    const sixteenth = 60.0 / bpm / 4.0;
    const swingOffset = swingPercent / 100.0;

    const stepTimes = [];
    let cursor = 0;
    for (let step = 0; step < stepsPerBar; step++) {
      stepTimes.push(cursor);
      const dur =
        step % 2 === 1
          ? sixteenth * (1 + swingOffset * 0.5)
          : sixteenth * (1 - swingOffset * 0.25);
      cursor += dur;
    }

    const totalDuration = cursor + 0.35;
    const lengthInSamples = Math.ceil(totalDuration * sampleRate);
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const offlineCtx = new OfflineCtx(1, lengthInSamples, sampleRate);

    const offlineMaster = offlineCtx.createGain();
    offlineMaster.gain.value = 0.7;
    offlineMaster.connect(offlineCtx.destination);

    for (let step = 0; step < stepsPerBar; step++) {
      const t = stepTimes[step];
      for (const track of tracks) {
        if (grid[track.id]?.[step]) {
          this.triggerTrackOnDestination(offlineCtx, offlineMaster, track.id, step, t);
        }
      }
    }

    const renderedBuffer = await offlineCtx.startRendering();
    return audioBufferToWavBlob(renderedBuffer);
  }

  getScopeBuffers() {
    if (!this.analyser || !this.timeDomainData || !this.frequencyData) {
      return null;
    }
    this.analyser.getByteTimeDomainData(this.timeDomainData);
    this.analyser.getByteFrequencyData(this.frequencyData);
    return {
      wave: this.timeDomainData,
      spectrum: this.frequencyData,
    };
  }
}