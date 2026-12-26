import type { Story } from "../../../content/holograms";
import type { SceneModule } from "../kit";

/** Each is loaded when its object is hovered or opened. */
export const LOAD: Record<Story["id"], () => Promise<SceneModule>> = {
  agentwarden: () => import("./agentwarden"),
  "cra-copilot": () => import("./cra-copilot"),
  "elastic-siem-ai-soc-automation": () => import("./elastic-siem-ai-soc-automation"),
  "susie-ai-compliance-review": () => import("./susie-ai-compliance-review"),
  "adsb-spoofing-detector": () => import("./adsb-spoofing-detector"),
  "ai-jailbreak-lab": () => import("./ai-jailbreak-lab"),
  "ai-agent-permission-audit": () => import("./ai-agent-permission-audit"),
  folivora: () => import("./folivora"),
};
