const HOUR = 3_600_000;
const MINUTE = 60_000;

/** `visited`: the person just went to Mistwood, so the picture or the consent may have changed. */
export function dueForRefresh(a: { now: number; checkedAt: number; onProfile: boolean; visited: boolean }): boolean {
    return a.visited || a.now - a.checkedAt > (a.onProfile ? MINUTE : HOUR);
}

/** One sentence for a failed sign-in; `null` when the person cancelled it themselves. */
export function signInFailure(error: unknown): string | null {
    const message = String(error);
    if (message.includes("cancelled")) return null;
    if (message.includes("access_denied")) return "You didn't allow Wisp on Mistwood.";
    if (message.includes("timed out")) return "Sign-in took too long.";
    if (message.includes("ports busy")) return "Close the app using port 47831 or 47832, then try again.";
    if (message.includes("not set up")) return "This version of Wisp can't sign in to Mistwood yet.";
    return "Couldn't sign in. Check your connection.";
}
