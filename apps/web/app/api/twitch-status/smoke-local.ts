// Manual diagnostic: run with staging variables, never print credentials or provider payloads.
import { GET } from "./route";
const response = await GET();
console.log(JSON.stringify({ http: response.status, result: await response.json() }));
