let audioCtx: AudioContext | null = null;
let soundMuted = false;

function getCtx(): AudioContext | null {
  if (soundMuted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  return soundMuted;
}

export function setSoundMuted(muted: boolean): void {
  soundMuted = muted;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.14,
  delay = 0,
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playBuzzerSfx(): void {
  playTone(659.25, 0.12, 'triangle', 0.22, 0);
  playTone(880, 0.22, 'sine', 0.2, 0.05);
  playTone(1318.5, 0.16, 'sine', 0.1, 0.1);
}

export function playCoinsSfx(): void {
  playTone(587.33, 0.12, 'sine', 0.16, 0);
  playTone(783.99, 0.14, 'sine', 0.16, 0.07);
  playTone(1046.5, 0.28, 'triangle', 0.18, 0.14);
}

export function playAuctionWinSfx(): void {
  playTone(523.25, 0.16, 'triangle', 0.16, 0);
  playTone(659.25, 0.16, 'triangle', 0.16, 0.1);
  playTone(783.99, 0.18, 'triangle', 0.18, 0.2);
  playTone(1046.5, 0.45, 'triangle', 0.2, 0.3);
}

export function playWrongSfx(): void {
  playTone(311.13, 0.22, 'sawtooth', 0.08, 0);
  playTone(233.08, 0.34, 'triangle', 0.12, 0.14);
}

export function playTickSfx(): void {
  playTone(960, 0.05, 'sine', 0.08, 0);
}

// RPG Fantasy Tactical SFX: Khiên Bảo Hộ (crystalline defensive resonance)
export function playShieldSfx(): void {
  playTone(392.0, 0.18, 'triangle', 0.18, 0);
  playTone(587.33, 0.22, 'sine', 0.16, 0.07);
  playTone(783.99, 0.35, 'sine', 0.14, 0.14);
}

// RPG Fantasy Tactical SFX: Ngôi Sao Hy Vọng (ascending golden sparkle arpeggio)
export function playHopeStarSfx(): void {
  playTone(523.25, 0.12, 'sine', 0.14, 0);
  playTone(659.25, 0.12, 'sine', 0.14, 0.06);
  playTone(783.99, 0.14, 'triangle', 0.16, 0.12);
  playTone(1046.5, 0.2, 'sine', 0.18, 0.18);
  playTone(1318.5, 0.32, 'sine', 0.15, 0.25);
}

// Shop Purchase / Equip SFX
export function playPurchaseSfx(): void {
  playTone(659.25, 0.1, 'triangle', 0.15, 0);
  playTone(987.77, 0.14, 'sine', 0.16, 0.08);
  playTone(1318.5, 0.28, 'triangle', 0.16, 0.16);
}

export function playEquipSfx(): void {
  playTone(440, 0.08, 'sine', 0.12, 0);
  playTone(659.25, 0.14, 'triangle', 0.13, 0.06);
}

// Subtle glassy tactile tap for tabs, toggles, and buttons
export function playUiClickSfx(): void {
  playTone(740, 0.045, 'sine', 0.055, 0);
}
