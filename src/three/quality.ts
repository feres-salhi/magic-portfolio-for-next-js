// How much a device gets. index.ts starts at pickLevel() and moves with the measured frame times.
export interface Level {
  name: "low" | "medium" | "high";
  /** drawing-buffer pixels we are willing to fill at rest */
  pixels: number;
  /** the lowest resolution factor while something moves */
  floor: number;
  /** share of particles and small parts in the holograms */
  detail: number;
  anisotropy: number;
  /** texture sizes that may be swapped in after the first picture */
  sizes: readonly ("m" | "l")[];
}
export const LEVELS: readonly Level[] = [
  { name: "low", pixels: 0.8e6, floor: 0.6, detail: 0.35, anisotropy: 2, sizes: [] },
  { name: "medium", pixels: 2.2e6, floor: 0.75, detail: 0.7, anisotropy: 4, sizes: ["m"] },
  { name: "high", pixels: 3.7e6, floor: 0.75, detail: 1, anisotropy: 16, sizes: ["m", "l"] },
];

interface Device {
  /** gigabytes; only Chromium says */
  memory?: number;
  cores: number;
  touch: boolean;
  saveData?: boolean;
}
const device = (): Device => {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return {
    memory: n.deviceMemory,
    cores: n.hardwareConcurrency || 4,
    touch: matchMedia("(pointer: coarse)").matches,
    saveData: n.connection?.saveData,
  };
};

export function pickLevel({ memory, cores, touch, saveData }: Device = device()): number {
  if (saveData || cores <= 2 || (memory ?? 4) < 4) return 0;
  // a phone's memory is shared with every other app, however fast it is
  return touch || (memory ?? 8) < 8 || cores <= 4 ? 1 : 2;
}
