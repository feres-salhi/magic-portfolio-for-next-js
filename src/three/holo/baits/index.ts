import type { Story } from "../../../content/holograms";
import type { Bait } from "../toy";
import { agentwarden } from "./agentwarden";
import { cra } from "./cra-copilot";
import { soc } from "./elastic-siem-ai-soc-automation";
import { susie } from "./susie-ai-compliance-review";
import { adsb } from "./adsb-spoofing-detector";
import { jailbreak } from "./ai-jailbreak-lab";
import { permission } from "./ai-agent-permission-audit";
import { folivora } from "./folivora";

/** In the order they stand on the shelf; the building stands on the desk. */
export const BAITS: Record<Story["id"], Bait> = {
  agentwarden,
  "cra-copilot": cra,
  "elastic-siem-ai-soc-automation": soc,
  "susie-ai-compliance-review": susie,
  "adsb-spoofing-detector": adsb,
  "ai-jailbreak-lab": jailbreak,
  "ai-agent-permission-audit": permission,
  folivora,
};
