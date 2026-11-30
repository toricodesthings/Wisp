export class ScrollRail {
    hasMore = $state(false);
    thumbTop = $state(0);
    thumbHeight = $state(0);
    scrolling = $state(false);

    private el: HTMLElement | undefined;
    private timer = 0;
    private readonly inset: number;

    constructor(inset = 10) {
        this.inset = inset;
    }

    update = () => {
        const el = this.el;
        if (!el) return;
        const { scrollTop, clientHeight, scrollHeight } = el;
        this.hasMore = scrollTop + clientHeight < scrollHeight - 2;
        if (scrollHeight <= clientHeight + 2) {
            this.thumbHeight = 0;
            return;
        }
        const track = Math.max(1, clientHeight - this.inset);
        this.thumbHeight = Math.max(28, Math.round((clientHeight / scrollHeight) * track));
        const maxScroll = Math.max(1, scrollHeight - clientHeight);
        this.thumbTop = Math.round((scrollTop / maxScroll) * (track - this.thumbHeight));
    };

    onScroll = () => {
        this.update();
        this.scrolling = true;
        clearTimeout(this.timer);
        this.timer = window.setTimeout(() => (this.scrolling = false), 500);
    };

    attach = (el: HTMLElement) => {
        this.el = el;
        this.update();
        const ro = new ResizeObserver(this.update);
        ro.observe(el);
        const mo = new MutationObserver(this.update);
        mo.observe(el, { childList: true });
        return () => {
            ro.disconnect();
            mo.disconnect();
            clearTimeout(this.timer);
        };
    };
}
