import type { Story } from "../holograms.ts";

export const story: Story = {
  id: "adsb-spoofing-detector",
  bait: "One of these planes is fake",
  steps: [
    {
      id: "problem",
      title: "Anyone can be a plane",
      text: "Planes broadcast who and where they are on 1090 MHz, without authentication or encryption. With cheap hardware, someone could forge an aircraft that was never there.",
      action: 10,
    },
    {
      id: "cast",
      title: "What I built",
      text: "A 27 euro RTL-SDR receives real traffic over the Rhine-Main area. An Isolation Forest, an anomaly detector, learns normal flight from 1,549 movement steps of 32 aircraft.",
      action: 12,
    },
    {
      id: "normal",
      title: "A real plane passes",
      text: "Receive only. Each movement step becomes three numbers: ground speed, climb rate and step distance. A real plane lands inside what was learned and passes.",
      action: 11,
    },
    {
      id: "teleport",
      title: "Ghost one: a teleport",
      text: "Now a ghost, simulated in software: it teleports. The step distance is far outside anything learned, so the detector flags it.",
      action: 10,
    },
    {
      id: "speed",
      title: "Ghost two: too fast",
      text: "The second ghost flies impossibly fast. Its ground speed leaves the learned range, and the movement step is flagged.",
      action: 10,
    },
    {
      id: "height",
      title: "Ghost three: a height jump",
      text: "The third jumps in height: 1,500 feet in 3 seconds. No aircraft climbs like that, and the climb rate gives it away.",
      action: 10,
    },
    {
      id: "missed",
      title: "The fake it misses",
      text: "A careful fake below about 1,100 km/h looks like normal flight and slips through. Detection only becomes reliable above about 1,800 km/h.",
      action: 11,
    },
    {
      id: "flaw",
      title: "The false alarm I fixed",
      text: "My first version flagged a normal climbing plane: it ignored time. It now measures climb per second. 1,500 feet in 30 seconds passes, though climbs can still trigger it.",
      action: 14,
    },
    {
      id: "result",
      title: "The result",
      text: "On held-out data, 310 of 310 obvious synthetic attacks were caught, with 1.6% false alarms. The same aircraft appear in training and test data.",
      action: 11,
    },
    {
      id: "limit",
      title: "The honest limit",
      text: "One capture session, mostly cruise traffic, so altitude changes were rarely learned. All attacks are simulated in software. Nothing is ever transmitted.",
      action: 11,
    },
  ],
};
