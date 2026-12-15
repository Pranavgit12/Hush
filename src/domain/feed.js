export function selectFeedItems(feed, filter, query) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return feed.filter((item) => {
    const matchesType = filter === "all" || filter === "latest" || item.type === filter;
    const searchable = `${item.title} ${item.body} ${item.topic} ${item.audience}`.toLocaleLowerCase();
    return matchesType && (!normalizedQuery || searchable.includes(normalizedQuery));
  });
}
