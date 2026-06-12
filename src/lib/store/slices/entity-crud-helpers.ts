export function updateById<T extends { id: string }>(
  items: T[],
  id: string,
  updates: Partial<T>,
): T[] {
  return items.map((item) => (item.id === id ? { ...item, ...updates } : item));
}

export function removeById<T extends { id: string }>(items: T[], id: string): T[] {
  return items.filter((item) => item.id !== id);
}

export function addItem<T>(items: T[], item: T, prepend = false): T[] {
  return prepend ? [item, ...items] : [...items, item];
}
