// Starlight Cartographer — synthesised sound.
// One job: every sound the game makes, built from raw oscillators and
// noise so the game ships no audio files. Silent until the player first
// interacts (browsers require a gesture before audio starts).
export function createAudio() {
  let context = null;
  let master = null;
  let thrustNodes = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume();
  }

  function setMuted(value) {
    muted = value;
    if (master) master.gain.value = value ? 0 : 0.35;
    if (value) stopThrust();
  }

  // A short tone with an exponential decay: the building block for pings,
  // chimes and thuds.
  function blip(frequency, duration, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // The scan ping: a bright two-note sweep that says "the scan answered".
  function scanPing() {
    blip(880, 0.35, 'sine', 0.25, 1760);
    setTimeout(() => blip(1320, 0.3, 'sine', 0.15, 1980), 90);
  }

  // A collected cache: a rising major triad, quick and rewarding.
  function pickup() {
    [523, 659, 784].forEach((freq, i) => {
      setTimeout(() => blip(freq, 0.22, 'triangle', 0.22), i * 70);
    });
  }

  // A charted planet: a warm chord that lands like a discovery.
  function discovery() {
    [392, 494, 587, 784].forEach((freq, i) => {
      setTimeout(() => blip(freq, 0.5, 'sine', 0.16), i * 80);
    });
  }

  // Hull damage: a low thud.
  function thud() {
    blip(90, 0.3, 'sawtooth', 0.3, 45);
  }

  // Docking at a station: a soft two-note welcome.
  function dock() {
    blip(440, 0.4, 'sine', 0.18);
    setTimeout(() => blip(660, 0.5, 'sine', 0.18), 140);
  }

  // Mission complete: a slow rising fanfare.
  function fanfare() {
    [523, 659, 784, 1047, 1319].forEach((freq, i) => {
      setTimeout(() => blip(freq, 0.7, 'triangle', 0.2), i * 130);
    });
  }

  // The engine hum: looped filtered noise whose gain follows the throttle.
  function startThrust() {
    if (!ensure() || muted || thrustNodes) return;
    const bufferSize = context.sampleRate * 1;
    const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.12, context.currentTime + 0.15);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
    thrustNodes = { source, gain };
  }

  function stopThrust() {
    if (!thrustNodes) return;
    const { source, gain } = thrustNodes;
    thrustNodes = null;
    gain.gain.linearRampToValueAtTime(0, context.currentTime + 0.12);
    setTimeout(() => {
      try {
        source.stop();
      } catch {
        // Already stopped: nothing to do.
      }
    }, 200);
  }

  return { unlock, setMuted, scanPing, pickup, discovery, thud, dock, fanfare, startThrust, stopThrust };
}
