import { initBotId } from "botid/client/core";
import { guarded } from "./lib/guarded";

// Only Vercel serves the script this needs.
if (process.env.ON_VERCEL) initBotId({ protect: guarded });
