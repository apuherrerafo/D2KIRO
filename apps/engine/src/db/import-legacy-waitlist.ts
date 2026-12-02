import { db } from "./client";
import { importLegacyWaitlist } from "./legacy-waitlist-import";

const source = process.env.LEGACY_WAITLIST_FILE;
if (!source) throw new Error("LEGACY_WAITLIST_FILE is required");

// Intentionally prints only a count: email addresses and token hashes are personal/sensitive data.
const imported = importLegacyWaitlist(db, source, Date.now());
console.log(`Legacy waitlist import completed; rows=${imported}`);
