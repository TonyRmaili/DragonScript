import { createRecordStore } from "./recordStore";
import { API_BASE } from "../utils/api";

/* Tables to roll on (claude/tables-contract.md). Every table has a scope:
   "campaign" (only this campaign) or "all" (every campaign of yours);
   `fetch(campaignName)` brings both. See recordStore.js for the actions. */

const useTableStore = createRecordStore(`${API_BASE}/tables`);

export default useTableStore;