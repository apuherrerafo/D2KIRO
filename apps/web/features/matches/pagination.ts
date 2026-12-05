const PAGE_SIZE = 12;
export function paginateMatches<T>(items: T[], requestedPage: number) {
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const page = Math.max(1, Math.min(pages, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1));
  const start = (page - 1) * PAGE_SIZE;
  return { page, pages, start, items: items.slice(start, start + PAGE_SIZE) };
}
