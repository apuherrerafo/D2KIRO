// Wait for every independent source, even if one fails unexpectedly.
export async function settleCycle(tasks) {
  const results = await Promise.allSettled(tasks.map(task => Promise.resolve().then(task)));
  return results.map(result => result.status === 'fulfilled');
}
