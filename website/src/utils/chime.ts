type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

let context: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

export function playChime(midi: number) {
  if (!enabled || typeof window === 'undefined') return;
  const Context = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!Context) return;

  context = context ?? new Context();
  if (context.state === 'suspended') void context.resume();

  const now = context.currentTime;
  const frequency = 440 * Math.pow(2, (midi - 69) / 12);

  const volume = context.createGain();
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(0.26, now + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.0008, now + 1.1);
  volume.connect(context.destination);

  const body = context.createOscillator();
  body.type = 'triangle';
  body.frequency.value = frequency;
  body.connect(volume);

  const shine = context.createOscillator();
  shine.type = 'sine';
  shine.frequency.value = frequency * 2;
  const shineVolume = context.createGain();
  shineVolume.gain.value = 0.18;
  shine.connect(shineVolume);
  shineVolume.connect(volume);

  [body, shine].forEach((voice) => {
    voice.start(now);
    voice.stop(now + 1.2);
  });
}
