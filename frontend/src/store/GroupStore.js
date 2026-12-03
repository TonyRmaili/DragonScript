import { createRecordStore } from "./recordStore";
import { API_BASE } from "../utils/api";

/* Groups: saved packs of creatures for encounters (routers/groups.py).
   See recordStore.js for the actions. */

const useGroupStore = createRecordStore(`${API_BASE}/campaign/groups`);

export default useGroupStore;