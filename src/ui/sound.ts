// Quiet room sound, made here with WebAudio: room tone, a little fan hum, distant rain and soft clicks.
import { getState, subscribe } from "@/state/store";

export function startSound(ctx: AudioContext): () => void {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.5);
  master.connect(ctx.destination);

  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = (type: BiquadFilterType, frequency: number, volume: number) => {
    const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
    const gain = new GainNode(ctx, { gain: volume });
    source.connect(new BiquadFilterNode(ctx, { type, frequency, Q: 0.5 })).connect(gain).connect(master);
    source.start(0, Math.random() * 4);
  };
  noise("lowpass", 180, 0.09); // room tone and fan air
  noise("bandpass", 2600, 0.006); // rain behind the window
  const hum = new OscillatorNode(ctx, { frequency: 96 });
  hum.connect(new GainNode(ctx, { gain: 0.006 })).connect(master);
  hum.start();

  const click = (frequency: number) => {
    const osc = new OscillatorNode(ctx, { frequency, type: "triangle" });
    const gain = new GainNode(ctx, { gain: 0.05 });
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  };
  let { focus, lampOn } = getState();
  const off = subscribe(() => {
    const now = getState();
    if (now.focus !== focus) click(now.focus ? 520 : 390);
    if (now.lampOn !== lampOn) click(700);
    ({ focus, lampOn } = now);
  });
  const hidden = () => void (document.hidden ? ctx.suspend() : ctx.resume());
  document.addEventListener("visibilitychange", hidden);
  hidden();

  return () => {
    off();
    document.removeEventListener("visibilitychange", hidden);
    void ctx.close();
  };
}
