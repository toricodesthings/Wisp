export function watchUndo(expiresAt: () => number | undefined, onExpire: () => void) {
    $effect(() => {
        const at = expiresAt();
        if (at === undefined) return;
        const id = window.setTimeout(onExpire, Math.max(0, at - Date.now()) + 10);
        return () => clearTimeout(id);
    });
}
