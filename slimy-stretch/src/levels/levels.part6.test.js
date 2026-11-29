import { WORLDS } from './levels.js';
import { checkLevels } from './levelChecks.js';

// Every level's checks (see levelChecks.js), for every 8th world (starting with
// World 6), so that vitest checks the levels in several files side by side.
checkLevels(def => WORLDS.findIndex(w => w.id === def.world) % 8 === 5);
