/**
 * Procedural WebAudio weather atmosphere behind the gothic lancet window on the title screen:
 * - Muffled rain through thick stone & leaded glass (band/low-pass pink noise + subtle stone sill drips)
 * - Soft nocturnal/misty draft wind through the vaulted corridor
 * - Distant rolling thunder triggered in sync with visual lightning flashes
 */

function createPinkNoiseBuffer(ctx: AudioContext, seconds: number, seed: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  let rng = seed >>> 0;
  const rand = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return (rng / 4294967296) * 2 - 1;
  };

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = rand();
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
      out[i] = pink;
    }
    // Seamless crossfade loop ends over ~60ms
    const fade = Math.min(Math.floor(ctx.sampleRate * 0.06), Math.floor(length / 8));
    for (let i = 0; i < fade; i++) {
      const w = i / fade;
      out[i] = out[i] * w + out[length - fade + i] * (1 - w);
    }
  }
  return buffer;
}

export class TitleWeatherAudio {
  private readonly ctx: AudioContext;
  private readonly dest: AudioNode;
  private readonly noiseBuf: AudioBuffer;

  private readonly rainSrc: AudioBufferSourceNode;
  private readonly rainHp: BiquadFilterNode;
  private readonly rainLp: BiquadFilterNode;
  private readonly rainGain: GainNode;
  private readonly rainPan: StereoPannerNode | null;

  private readonly windSrc: AudioBufferSourceNode;
  private readonly windBp: BiquadFilterNode;
  private readonly windLfo: OscillatorNode;
  private readonly windLfoGain: GainNode;
  private readonly windGain: GainNode;

  private readonly outGain: GainNode;
  private dripTimer: number | null = null;
  private rainLevel = 0;
  private windLevel = 0;
  private active = false;
  private disposed = false;

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.dest = destination;
    this.noiseBuf = createPinkNoiseBuffer(ctx, 4.2, 1465);

    this.outGain = ctx.createGain();
    this.outGain.gain.value = 0;
    this.outGain.connect(this.dest);

    // ── Muffled rain behind the leaded-glass lancet window (panned toward right) ──
    this.rainSrc = ctx.createBufferSource();
    this.rainSrc.buffer = this.noiseBuf;
    this.rainSrc.loop = true;

    this.rainHp = ctx.createBiquadFilter();
    this.rainHp.type = 'highpass';
    this.rainHp.frequency.value = 180;
    this.rainHp.Q.value = 0.5;

    this.rainLp = ctx.createBiquadFilter();
    this.rainLp.type = 'lowpass';
    this.rainLp.frequency.value = 920;
    this.rainLp.Q.value = 0.72;

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;

    this.rainSrc.connect(this.rainHp);
    this.rainHp.connect(this.rainLp);
    this.rainLp.connect(this.rainGain);

    if (typeof ctx.createStereoPanner === 'function') {
      this.rainPan = ctx.createStereoPanner();
      this.rainPan.pan.value = 0.48;
      this.rainGain.connect(this.rainPan);
      this.rainPan.connect(this.outGain);
    } else {
      this.rainPan = null;
      this.rainGain.connect(this.outGain);
    }

    // ── Gentle stone-corridor draft / wind ──
    this.windSrc = ctx.createBufferSource();
    this.windSrc.buffer = this.noiseBuf;
    this.windSrc.loop = true;
    this.windSrc.playbackRate.value = 0.78;

    this.windBp = ctx.createBiquadFilter();
    this.windBp.type = 'bandpass';
    this.windBp.frequency.value = 280;
    this.windBp.Q.value = 2.4;

    this.windLfo = ctx.createOscillator();
    this.windLfo.type = 'sine';
    this.windLfo.frequency.value = 0.14;
    this.windLfoGain = ctx.createGain();
    this.windLfoGain.gain.value = 95;
    this.windLfo.connect(this.windLfoGain);
    this.windLfoGain.connect(this.windBp.frequency);

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;

    this.windSrc.connect(this.windBp);
    this.windBp.connect(this.windGain);
    this.windGain.connect(this.outGain);

    this.rainSrc.start();
    this.windSrc.start();
    this.windLfo.start();
  }

  setState(active: boolean, rain: number, wind: number): void {
    if (this.disposed) return;
    this.active = active;
    this.rainLevel = Math.max(0, Math.min(1, rain));
    this.windLevel = Math.max(0, Math.min(1, wind));

    const t = this.ctx.currentTime;
    this.outGain.gain.setTargetAtTime(active ? 1 : 0, t, active ? 0.35 : 0.14);
    this.rainGain.gain.setTargetAtTime(this.rainLevel * 0.42, t, 0.35);
    this.rainLp.frequency.setTargetAtTime(760 + this.rainLevel * 380, t, 0.4);
    this.windGain.gain.setTargetAtTime(this.windLevel * 0.24, t, 0.45);

    this.syncDripLoop();
  }

  private syncDripLoop(): void {
    const shouldDrip = this.active && this.rainLevel > 0.25 && !this.disposed;
    if (!shouldDrip) {
      if (this.dripTimer !== null) {
        window.clearTimeout(this.dripTimer);
        this.dripTimer = null;
      }
      return;
    }
    if (this.dripTimer !== null) return;

    const scheduleNext = () => {
      if (!this.active || this.rainLevel <= 0.25 || this.disposed) {
        this.dripTimer = null;
        return;
      }
      this.playWindowDrop();
      const baseMs = 950 - this.rainLevel * 520;
      const delayMs = Math.max(260, baseMs + Math.random() * 1400);
      this.dripTimer = window.setTimeout(scheduleNext, delayMs);
    };
    this.dripTimer = window.setTimeout(scheduleNext, 600 + Math.random() * 900);
  }

  /** Soft muffled raindrop tap on the stone window sill. */
  private playWindowDrop(): void {
    if (this.disposed || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.01;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 620 + Math.random() * 580;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, t + 0.038);

    const amp = (0.012 + Math.random() * 0.018) * this.rainLevel;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(amp, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

    osc.connect(gain);
    gain.connect(this.rainPan ?? this.outGain);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  /** Distant muffled thunderclap reverberating through the vaulted corridor. */
  triggerThunder(delaySec = 1.6): void {
    if (this.disposed || !this.active || this.ctx.state !== 'running') return;
    const start = this.ctx.currentTime + Math.max(0.05, delaySec);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    src.playbackRate.value = 0.55;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(165, start);
    lp.frequency.exponentialRampToValueAtTime(52, start + 2.8);
    lp.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.56, start + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.24, start + 0.72);
    gain.gain.linearRampToValueAtTime(0.32, start + 1.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 3.4);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.rainPan ?? this.outGain);

    src.start(start);
    src.stop(start + 3.5);
    src.onended = () => {
      try {
        src.disconnect();
        lp.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already disconnected
      }
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.active = false;
    if (this.dripTimer !== null) {
      window.clearTimeout(this.dripTimer);
      this.dripTimer = null;
    }
    const stopNode = (n: { stop: () => void }) => {
      try {
        n.stop();
      } catch {
        // Ignore
      }
    };
    stopNode(this.rainSrc);
    stopNode(this.windSrc);
    stopNode(this.windLfo);
    [
      this.rainSrc,
      this.rainHp,
      this.rainLp,
      this.rainGain,
      this.rainPan,
      this.windSrc,
      this.windBp,
      this.windLfo,
      this.windLfoGain,
      this.windGain,
      this.outGain,
    ].forEach((n) => {
      try {
        n?.disconnect();
      } catch {
        // Ignore
      }
    });
  }
}
