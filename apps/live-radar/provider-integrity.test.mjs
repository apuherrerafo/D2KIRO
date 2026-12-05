import { expect, test } from 'bun:test';
import { checkProviderIntegrity } from './provider-integrity.mjs';
const row = { league:{id:10}, serie:{id:20,league_id:10}, tournament:{id:30,league_id:10,serie_id:20}, videogame:{id:4,slug:'dota-2'} };
test('detects consistent provider IDs but never certifies an external association', () => {
  expect(checkProviderIntegrity(row)).toBe('consistent');
  expect(checkProviderIntegrity({...row,tournament:{...row.tournament,serie_id:99}})).toBe('conflict');
  expect(checkProviderIntegrity({...row,videogame:{id:1,slug:'other'}})).toBe('conflict');
  expect(checkProviderIntegrity({...row,serie:{id:20}})).toBe('incomplete');
});
