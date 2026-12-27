// High-volume Zomato / Rapido Partner alert sound synthesizer using Web Audio API

let sharedCtx = null;
let compressorNode = null;
let masterGainNode = null;
let vendorLoopTimer = null;
let audioUnlocked = false;

const ensureAudioGraph = () => {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
    compressorNode = sharedCtx.createDynamicsCompressor();
    compressorNode.threshold.setValueAtTime(-24, sharedCtx.currentTime);
    compressorNode.knee.setValueAtTime(12, sharedCtx.currentTime);
    compressorNode.ratio.setValueAtTime(12, sharedCtx.currentTime);
    compressorNode.attack.setValueAtTime(0.002, sharedCtx.currentTime);
    compressorNode.release.setValueAtTime(0.15, sharedCtx.currentTime);

    masterGainNode = sharedCtx.createGain();
    masterGainNode.gain.setValueAtTime(1.0, sharedCtx.currentTime);

    compressorNode.connect(masterGainNode);
    masterGainNode.connect(sharedCtx.destination);
  }

  return sharedCtx;
};

export const unlockAudio = async () => {
  try {
    const ctx = ensureAudioGraph();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state === 'running') {
      audioUnlocked = true;
      return true;
    }
  } catch {
    // Ignore autoplay restriction errors until user interacts
  }
  return false;
};

export const isAudioReady = () => {
  const ctx = ensureAudioGraph();
  return Boolean(ctx && ctx.state === 'running') || audioUnlocked;
};

// Automatically prime audio engine on first gesture in app/APK
if (typeof window !== 'undefined') {
  const prime = () => {
    unlockAudio().then((ok) => {
      if (ok) {
        window.removeEventListener('pointerdown', prime);
        window.removeEventListener('touchstart', prime);
        window.removeEventListener('keydown', prime);
      }
    });
  };
  window.addEventListener('pointerdown', prime, { passive: true });
  window.addEventListener('touchstart', prime, { passive: true });
  window.addEventListener('keydown', prime, { passive: true });
}

const playToneBurst = (freq, startOffset, duration, type = 'triangle', peakGain = 0.9) => {
  const ctx = ensureAudioGraph();
  if (!ctx || !compressorNode) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime + startOffset;
  const oscMain = ctx.createOscillator();
  const oscHarmonic = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscMain.type = type;
  oscMain.frequency.setValueAtTime(freq, now);

  // Subtle octave/bright harmonic for unmistakable mobile speaker punch
  oscHarmonic.type = 'sawtooth';
  oscHarmonic.frequency.setValueAtTime(freq * 1.5, now);

  const harmonicGain = ctx.createGain();
  harmonicGain.gain.setValueAtTime(0.32, now);

  gainNode.gain.setValueAtTime(0.001, now);
  gainNode.gain.linearRampToValueAtTime(peakGain, now + 0.012);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

  oscMain.connect(gainNode);
  oscHarmonic.connect(harmonicGain);
  harmonicGain.connect(gainNode);
  gainNode.connect(compressorNode);

  oscMain.start(now);
  oscHarmonic.start(now);
  oscMain.stop(now + duration + 0.02);
  oscHarmonic.stop(now + duration + 0.02);
};

// Urgent loud Rapido/Zomato-style incoming order pattern
export const playSingleVendorAlertBurst = async () => {
  await unlockAudio();

  // Sharp rising twin siren / chime sequence
  playToneBurst(987.77, 0.0, 0.14, 'triangle', 0.95);   // B5
  playToneBurst(1318.51, 0.11, 0.15, 'triangle', 0.98); // E6
  playToneBurst(1661.22, 0.22, 0.18, 'square', 0.65);   // G#6 punch
  playToneBurst(1975.53, 0.34, 0.24, 'triangle', 0.98); // B6 high bell

  // Second urgent follow-up ring
  playToneBurst(1318.51, 0.66, 0.14, 'triangle', 0.95);
  playToneBurst(1975.53, 0.78, 0.28, 'triangle', 0.98);

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([420, 130, 420, 130, 500]);
    } catch {
      // Ignore unsupported environments
    }
  }
};

export const startVendorRing = () => {
  if (vendorLoopTimer) return;
  playSingleVendorAlertBurst();
  vendorLoopTimer = setInterval(() => {
    playSingleVendorAlertBurst();
  }, 1500);
};

export const stopVendorRing = () => {
  if (vendorLoopTimer) {
    clearInterval(vendorLoopTimer);
    vendorLoopTimer = null;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
};

// Crisp customer notification chimes for instant status updates
export const playCustomerChime = async (status) => {
  await unlockAudio();

  if (status === 'cancelled') {
    playToneBurst(523.25, 0.0, 0.16, 'sawtooth', 0.65);
    playToneBurst(392.0, 0.18, 0.28, 'sawtooth', 0.65);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([260, 100, 260]);
    }
    return;
  }

  // Cheerful bright bell chime for Accepted / Preparing / Out for delivery / Delivered
  playToneBurst(1046.5, 0.0, 0.14, 'triangle', 0.9);
  playToneBurst(1318.51, 0.11, 0.14, 'triangle', 0.9);
  playToneBurst(1567.98, 0.22, 0.28, 'triangle', 0.95);
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    navigator.vibrate([180, 70, 220]);
  }
};
