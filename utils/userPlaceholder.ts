export const resolvePlayerName = (playerName?: string): string => {
  const name = String(playerName || '').trim();
  return name || '玩家';
};

export const replaceUserPlaceholders = (text: string, playerName?: string): string => {
  if (typeof text !== 'string' || !text) return text || '';
  const resolvedName = resolvePlayerName(playerName);
  return text
    .replace(/{{\s*user\s*}}/gi, resolvedName)
    .replace(/{{\s*player\s*}}/gi, resolvedName)
    .replace(/<玩家>/g, resolvedName);
};

export const replaceUserPlaceholdersDeep = <T>(value: T, playerName?: string): T => {
  if (typeof value === 'string') {
    return replaceUserPlaceholders(value, playerName) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => replaceUserPlaceholdersDeep(item, playerName)) as T;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    Object.entries(record).forEach(([key, item]) => {
      result[key] = replaceUserPlaceholdersDeep(item, playerName);
    });
    return result as T;
  }
  return value;
};
