export interface MemoryStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
    clear(): void;
    key(index: number): string | null;
    readonly length: number;
    readonly data: Map<string, string>;
}

export function createMemoryStorage(initial: Record<string, string> = {}): MemoryStorage {
    const data = new Map<string, string>(Object.entries(initial));
    return {
        data,
        get length() {
            return data.size;
        },
        getItem(key: string) {
            return data.get(key) ?? null;
        },
        setItem(key: string, value: string) {
            data.set(key, String(value));
        },
        removeItem(key: string) {
            data.delete(key);
        },
        clear() {
            data.clear();
        },
        key(index: number) {
            return [...data.keys()][index] ?? null;
        },
    };
}
