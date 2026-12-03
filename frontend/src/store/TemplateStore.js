import { createRecordStore } from "./recordStore";
import { API_BASE } from "../utils/api";

/* Templates (claude/templates-contract.md). Every template has a scope:
   "campaign" (only this campaign) or "all" (every campaign of yours);
   `fetch(campaignName)` brings both. See recordStore.js for the actions. */

const useTemplateStore = createRecordStore(`${API_BASE}/templates`);

export default useTemplateStore;