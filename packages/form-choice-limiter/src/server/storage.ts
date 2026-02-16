import type { StorageAdapter } from "@extend-addons/shared";

/**
 * Production storage using Apps Script PropertiesService.
 * In tests, use createMockStorage() instead.
 */
export function createPropertiesStorage(): StorageAdapter {
  const props = PropertiesService.getScriptProperties();
  return {
    get: (key: string) => props.getProperty(key),
    set: (key: string, value: string) => props.setProperty(key, value),
    delete: (key: string) => props.deleteProperty(key),
  };
}
