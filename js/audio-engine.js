/*************************************************************************
 * 1. WEB AUDIO API — MULTIVELOCITY STEREO DRUM SAMPLER
 *************************************************************************/
const MAX_ACTIVE_VOICES = 48;
const MAX_DECODED_SAMPLE_BYTES = 128 * 1024 * 1024;

class AcousticDrumEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.analyser = null;
    this.recordingNode = null;
    this.reverbNode = null;
    this.reverbGain = null;
    this.reverbEnabled = true;
    this.openHatVoices = new Set();
    this.voices = new Set();
    this.sampleRoot = new URL('assets/audio/muldjordkit/', document.baseURI);
    this.manifestPromise = null;
    this.sampleBuffers = new Map();
    this.pendingBuffers = new Map();
    this.pinnedSamples = new Set();
    this.warmSamplesByInstrument = new Map();
    this.lastSamples = new Map();
    this.decodedSampleBytes = 0;
    this.samplesReady = false;
    this.volume = 0.85;
  }

  init() {
    if (this.ctx) return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx({ latencyHint: 'interactive' });

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -8;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 2.2;
    this.compressor.attack.value = 0.005;
    this.compressor.release.value = 0.14;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.analyser.smoothingTimeConstant = 0.78;

    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this.createRoomImpulse(1.15, 2.8);
    this.reverbGain = this.ctx.createGain();
    this.reverbGain.gain.value = this.reverbEnabled ? 0.12 : 0;

    this.compressor.connect(this.masterGain);
    this.compressor.connect(this.reverbNode);
    this.reverbNode.connect(this.reverbGain);
    this.reverbGain.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
  }

  beginRecording() {
    this.init();
    if (this.recordingNode) throw new Error('An audio recording is already active.');
    if (typeof this.ctx.createScriptProcessor !== 'function') {
      throw new Error('Audio recording is not supported by this browser.');
    }

    const chunks = [];
    const processor = this.ctx.createScriptProcessor(4096, 2, 2);
    const silentOutput = this.ctx.createGain();
    silentOutput.gain.value = 0;
    processor.onaudioprocess = event => {
      const input = event.inputBuffer;
      const left = input.getChannelData(0).slice();
      const right = input.numberOfChannels > 1
        ? input.getChannelData(1).slice()
        : left.slice();
      chunks.push([left, right]);
    };

    this.masterGain.connect(processor);
    processor.connect(silentOutput);
    silentOutput.connect(this.ctx.destination);
    this.recordingNode = processor;

    let active = true;
    return () => {
      if (!active) throw new Error('This audio recording has already been stopped.');
      active = false;
      processor.onaudioprocess = null;
      this.masterGain.disconnect(processor);
      processor.disconnect();
      silentOutput.disconnect();
      this.recordingNode = null;
      return this.encodeWav(chunks);
    };
  }

  encodeWav(chunks) {
    const frameCount = chunks.reduce((total, [left]) => total + left.length, 0);
    const dataSize = frameCount * 4;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    const writeText = (offset, text) => {
      for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
    };

    writeText(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeText(8, 'WAVE');
    writeText(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 2, true);
    view.setUint32(24, this.ctx.sampleRate, true);
    view.setUint32(28, this.ctx.sampleRate * 4, true);
    view.setUint16(32, 4, true);
    view.setUint16(34, 16, true);
    writeText(36, 'data');
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (const [left, right] of chunks) {
      for (let i = 0; i < left.length; i++) {
        const leftSample = Math.max(-1, Math.min(1, left[i]));
        const rightSample = Math.max(-1, Math.min(1, right[i]));
        view.setInt16(offset, leftSample < 0 ? leftSample * 0x8000 : leftSample * 0x7fff, true);
        view.setInt16(offset + 2, rightSample < 0 ? rightSample * 0x8000 : rightSample * 0x7fff, true);
        offset += 4;
      }
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }

  createRoomImpulse(duration, decay) {
    const length = Math.floor(this.ctx.sampleRate * duration);
    const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay) * 0.6;
      }
    }
    return impulse;
  }

  async loadManifest() {
    if (!this.manifestPromise) {
      this.manifestPromise = fetch(new URL('sample-map.json', this.sampleRoot))
        .then(response => {
          if (!response.ok) throw new Error(`Sample map request failed (${response.status}).`);
          return response.json();
        })
        .then(manifest => {
          if (!manifest.instruments || !Object.keys(manifest.instruments).length) {
            throw new Error('The drum sample map is empty or invalid.');
          }
          return manifest;
        })
        .catch(error => {
          this.manifestPromise = null;
          throw error;
        });
    }
    return this.manifestPromise;
  }

  async getSampleBuffer(path) {
    const cached = this.sampleBuffers.get(path);
    if (cached) {
      this.sampleBuffers.delete(path);
      this.sampleBuffers.set(path, cached);
      return cached;
    }

    const pending = this.pendingBuffers.get(path);
    if (pending) return pending;

    const request = fetch(new URL(path, this.sampleRoot))
      .then(response => {
        if (!response.ok) throw new Error(`Sample request failed (${response.status}): ${path}`);
        return response.arrayBuffer();
      })
      .then(data => this.ctx.decodeAudioData(data))
      .then(buffer => {
        this.cacheSample(path, buffer);
        return buffer;
      })
      .catch(error => {
        throw new Error(`Could not decode drum sample "${path}": ${error.message}`);
      });

    this.pendingBuffers.set(path, request);
    try {
      return await request;
    } finally {
      this.pendingBuffers.delete(path);
    }
  }

  cacheSample(path, buffer) {
    this.sampleBuffers.set(path, buffer);
    this.decodedSampleBytes += buffer.length * buffer.numberOfChannels * 4;

    while (this.decodedSampleBytes > MAX_DECODED_SAMPLE_BYTES && this.sampleBuffers.size > 1) {
      const oldestPath = [...this.sampleBuffers.keys()].find(samplePath => !this.pinnedSamples.has(samplePath));
      if (!oldestPath) break;
      const oldestBuffer = this.sampleBuffers.get(oldestPath);
      this.sampleBuffers.delete(oldestPath);
      this.decodedSampleBytes -= oldestBuffer.length * oldestBuffer.numberOfChannels * 4;
    }
  }

  getWarmSample(instrument, velocity) {
    const warmSamples = this.warmSamplesByInstrument.get(instrument);
    if (!warmSamples || !warmSamples.length) return null;
    return warmSamples.reduce((closest, sample) =>
      Math.abs(sample.velocity - velocity) < Math.abs(closest.velocity - velocity) ? sample : closest
    );
  }

  chooseSample(bands, velocity, instrument) {
    if (!bands || !bands.length) throw new Error(`No recorded samples are mapped for "${instrument}".`);
    const midiVelocity = Math.max(1, Math.min(127, Math.round(velocity * 127)));
    const band = bands.find(item => midiVelocity >= item.minVelocity && midiVelocity <= item.maxVelocity)
      || bands[bands.length - 1];
    if (!band.samples || !band.samples.length) {
      throw new Error(`The sample layer for "${instrument}" at velocity ${midiVelocity} is empty.`);
    }

    const previous = this.lastSamples.get(instrument);
    const choices = band.samples.length > 1
      ? band.samples.filter(sample => sample !== previous)
      : band.samples;
    const sample = choices[Math.floor(Math.random() * choices.length)];
    this.lastSamples.set(instrument, sample);
    return sample;
  }

  async preload() {
    this.init();
    this.samplesReady = false;
    const manifest = await this.loadManifest();
    const types = Object.keys(manifest.instruments);
    const warmVelocities = [0.45, 0.65, 0.82, 0.95];
    this.warmSamplesByInstrument = new Map();

    for (const type of types) {
      const bands = manifest.instruments[type];
      const warmSamples = warmVelocities.map(velocity => {
        const midiVelocity = Math.round(velocity * 127);
        const band = bands.find(item =>
          midiVelocity >= item.minVelocity && midiVelocity <= item.maxVelocity
        );
        if (!band || !band.samples.length) {
          throw new Error(`No warm-up sample is available for "${type}" at velocity ${midiVelocity}.`);
        }
        return { velocity, path: band.samples[0] };
      });
      this.warmSamplesByInstrument.set(type, warmSamples);
    }

    const warmPaths = [...new Set([...this.warmSamplesByInstrument.values()]
      .flat()
      .map(sample => sample.path))];
    this.pinnedSamples = new Set(warmPaths);

    for (let i = 0; i < warmPaths.length; i += 3) {
      await Promise.all(warmPaths.slice(i, i + 3).map(path => this.getSampleBuffer(path)));
    }
    this.samplesReady = true;
    return types.length;
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  toggleReverb() {
    this.reverbEnabled = !this.reverbEnabled;
    if (this.reverbGain && this.ctx) {
      this.reverbGain.gain.setTargetAtTime(this.reverbEnabled ? 0.12 : 0, this.ctx.currentTime, 0.04);
    }
    return this.reverbEnabled;
  }

  stopVoice(voice, now) {
    if (voice.stopping) return;
    voice.stopping = true;
    this.voices.delete(voice);
    this.openHatVoices.delete(voice);
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, 0.012);
    voice.source.stop(now + 0.06);
  }

  playBuffer(buffer, instrument) {
    const now = this.ctx.currentTime;
    if (this.voices.size >= MAX_ACTIVE_VOICES) {
      this.stopVoice(this.voices.values().next().value, now);
    }

    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    const voice = { source, gain, stopping: false };
    source.buffer = buffer;
    gain.gain.setValueAtTime(1, now);
    source.connect(gain);
    gain.connect(this.compressor);
    this.voices.add(voice);
    if (instrument === 'hihatOpen') this.openHatVoices.add(voice);

    source.onended = () => {
      this.voices.delete(voice);
      this.openHatVoices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    source.start(now);
  }

  async trigger(type, velocity = 0.9, articulation = 'bow') {
    this.init();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    if (type === 'hihatClosed') {
      const now = this.ctx.currentTime;
      for (const voice of this.openHatVoices) this.stopVoice(voice, now);
    }

    const manifest = await this.loadManifest();
    let instrument = type;
    if (type === 'crash' || type === 'crash3') instrument = 'crashLeft';
    if (type === 'crash2' || type === 'crash4') instrument = 'crashRight';
    if (type === 'ride' && articulation === 'bell') instrument = 'rideBell';

    const sample = this.chooseSample(manifest.instruments[instrument], velocity, instrument);
    const cachedBuffer = this.sampleBuffers.get(sample);
    if (cachedBuffer) {
      this.playBuffer(cachedBuffer, type);
      return;
    }

    const warmSample = this.getWarmSample(instrument, velocity);
    const fallbackBuffer = warmSample && this.sampleBuffers.get(warmSample.path);
    if (fallbackBuffer) this.playBuffer(fallbackBuffer, type);
    await this.getSampleBuffer(sample);
  }

  playMetronomeClick(isAccent) {
    this.init();
    const now = this.ctx.currentTime;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = isAccent ? 1320 : 880;
    gain.gain.setValueAtTime(isAccent ? 0.35 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    oscillator.connect(gain);
    gain.connect(this.masterGain);
    oscillator.start(now);
    oscillator.stop(now + 0.05);
  }
}

const audioEngine = new AcousticDrumEngine();
