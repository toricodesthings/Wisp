// A new undo window replaces the pending expiry.
export function undoTimer(expire: () => void) {
    let id = 0;
    return (expiresAt: number | undefined) => {
        clearTimeout(id);
        if (expiresAt !== undefined) id = window.setTimeout(expire, Math.max(0, expiresAt - Date.now()) + 10);
    };
}
