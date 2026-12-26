// Quiet room sound, made here with WebAudio: room tone, a little fan hum, distant rain and soft clicks.
import { getState, subscribe } from "@/state/store";

/** Every hologram has its own voice: wave form, pitch, and how far the tones glide. */
const VOICES: Record<string, { wave: OscillatorType; pitch: number; glide: number; second?: number }> = {
  agentwarden: { wave: "sine", pitch: 180, glide: 3 },
  "cra-copilot": { wave: "triangle", pitch: 440, glide: 1.02, second: 0.5 }, // a clock that ticks
  "elastic-siem-ai-soc-automation": { wave: "sawtooth", pitch: 110, glide: 1.5 }, // machines in a night shift
  "susie-ai-compliance-review": { wave: "triangle", pitch: 260, glide: 0.6 }, // paper and a soft stamp
  "adsb-spoofing-detector": { wave: "sine", pitch: 880, glide: 0.75, second: 2 }, // radar ping
  "ai-jailbreak-lab": { wave: "sine", pitch: 220, glide: 2.02, second: 1.5 }, // a mind humming
  "ai-agent-permission-audit": { wave: "square", pitch: 130, glide: 1 }, // a tape starting
  folivora: { wave: "triangle", pitch: 330, glide: 1.5, second: 1.25 }, // a warm chord
};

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
  /** a hologram opening, closing or taking its next step: one soft tone gliding from a to b */
  const glide = (a: number, b: number, seconds: number, volume: number, type: OscillatorType = "sine") => {
    const osc = new OscillatorNode(ctx, { frequency: a, type });
    const gain = new GainNode(ctx, { gain: 0.0001 });
    const t = ctx.currentTime;
    osc.frequency.exponentialRampToValueAtTime(b, t + seconds);
    gain.gain.exponentialRampToValueAtTime(volume, t + seconds * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(t + seconds + 0.02);
  };
  const isHolo = (id: string | null) => !!id?.startsWith("holo-");
  const say = (id: string, what: "open" | "close" | "step") => {
    const { wave, pitch, glide: k, second } = VOICES[id.slice(5)] ?? VOICES.agentwarden;
    const [a, b, seconds, volume] = { open: [pitch, pitch * k, 1.2, 0.035], close: [pitch * k, pitch * 0.9, 0.6, 0.03], step: [pitch * 2, pitch * 2 * Math.sqrt(k), 0.3, 0.018] }[what];
    const soft = wave === "sawtooth" || wave === "square" ? 0.35 : 1; // the same loudness to the ear
    glide(a, b, seconds, volume * soft, wave);
    if (second) glide(a * second, b * second, seconds, volume * soft * 0.5, wave);
  };
  let { focus, lampOn, holoStep } = getState();
  const off = subscribe(() => {
    const now = getState();
    if (now.focus !== focus) click(now.focus ? 520 : 390);
    if (now.lampOn !== lampOn) click(700);
    if (now.focus !== focus && isHolo(now.focus)) say(now.focus!, "open");
    else if (now.focus !== focus && isHolo(focus)) say(focus!, "close");
    else if (now.holoStep !== holoStep && isHolo(now.focus)) say(now.focus!, "step");
    ({ focus, lampOn, holoStep } = now);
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
