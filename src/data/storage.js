export const STORAGE_KEY = "hushPrototype";

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mergeState(base, saved) {
  for (const [key, value] of Object.entries(saved)) {
    if (!Object.hasOwn(base, key)) continue;
    const defaultValue = base[key];
    if (Array.isArray(defaultValue)) {
      if (Array.isArray(value)) base[key] = value;
    } else if (isRecord(defaultValue)) {
      if (isRecord(value)) base[key] = mergeState(defaultValue, value);
    } else if (typeof value === typeof defaultValue) {
      base[key] = value;
    }
  }
  return base;
}

export function loadState(defaults, storage = window.localStorage) {
  let serialized;
  try {
    serialized = storage.getItem(STORAGE_KEY);
  } catch (error) {
    throw new Error(`Browser storage is unavailable: ${error.message}`, { cause: error });
  }
  if (serialized === null) return structuredClone(defaults);

  let saved;
  try {
    saved = JSON.parse(serialized);
  } catch {
    throw new Error("Saved HUSH data is unreadable. It has not been overwritten.");
  }
  if (!isRecord(saved)) throw new Error("Saved HUSH data has an invalid format. It has not been overwritten.");
  return mergeState(structuredClone(defaults), saved);
}

export function persistState(state, storage = window.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    throw new Error(`Could not save HUSH data in this browser: ${error.message}`, { cause: error });
  }
}

export function clearState(storage = window.localStorage) {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch (error) {
    throw new Error(`Could not clear HUSH data in this browser: ${error.message}`, { cause: error });
  }
}
