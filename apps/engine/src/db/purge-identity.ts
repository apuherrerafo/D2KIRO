import { db } from "./client";
import { purgeExpiredIdentityData } from "./identity-store";

// Schedule this command once daily in Railway. It emits a count only, never identity data.
console.log(`Identity purge completed; rows=${purgeExpiredIdentityData(db, Date.now())}`);
