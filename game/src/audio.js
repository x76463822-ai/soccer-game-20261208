// Synthesised sound effects (WebAudio, no audio files): a kick thump, a
// referee whistle, a crowd cheer built from filtered noise, a goal horn
// and a slide-tackle thud. Everything is created after the first user
// gesture, so it never blocks loading; M toggles mute.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    kick(power = 0.5) {
      tone(150 + power * 60, 0.12, 'sine', 0.5, 55);
      noiseBurst(0.06, 0.12, 900);
    },
    pass() { tone(220, 0.07, 'sine', 0.25, 140); },
    tackle() { noiseBurst(0.14, 0.3, 300); tone(90, 0.14, 'triangle', 0.3, 45); },
    bounce() { tone(180, 0.05, 'sine', 0.12, 120); },
    whistle(times = 1) {
      for (let i = 0; i < times; i++) {
        const c = ensure();
        if (!c || muted) return;
        const t0 = c.currentTime + i * 0.28;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, t0);
        osc.frequency.setValueAtTime(2100, t0 + 0.08);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.16, t0 + 0.02);
        gain.gain.setValueAtTime(0.16, t0 + 0.18);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
        osc.connect(gain).connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + 0.26);
      }
    },
    cheer(big = false) {
      noiseBurst(big ? 2.2 : 1.1, big ? 0.5 : 0.28, 1100);
      if (big) setTimeout(() => noiseBurst(1.4, 0.3, 900), 250);
    },
    horn() {
      tone(196, 0.9, 'sawtooth', 0.22, 196);
      tone(262, 0.9, 'sawtooth', 0.18, 262);
      tone(330, 0.9, 'sawtooth', 0.14, 330);
    },
    click() { tone(660, 0.05, 'sine', 0.15, 520); },
    startCheerLoop() {
      // A low crowd bed under play; stopped on pause / full time.
      const c = ensure();
      if (!c || muted || cheerNodes) return;
      const len = c.sampleRate * 2;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = c.createGain();
      gain.gain.value = 0.035;
      src.connect(filter).connect(gain).connect(c.destination);
      src.start();
      cheerNodes = { src, gain };
    },
    stopCheerLoop() {
      if (!cheerNodes) return;
      try { cheerNodes.src.stop(); } catch { /* already stopped */ }
      cheerNodes = null;
    },
  };
}
