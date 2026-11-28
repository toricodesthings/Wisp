<script lang="ts">
    type Props = {
        uid: string;
        softBlur?: number;
        wideSoft?: boolean;
    };
    let { uid, softBlur = 3.8, wideSoft = true }: Props = $props();
</script>

<filter id="{uid}-bloom" x="-80%" y="-80%" width="260%" height="260%">
    <feGaussianBlur stdDeviation="3.5" />
</filter>
{#if wideSoft}
    <filter id="{uid}-soft" x="-10%" y="-150%" width="120%" height="400%">
        <feGaussianBlur stdDeviation={softBlur} />
    </filter>
{:else}
    <filter id="{uid}-soft" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation={softBlur} />
    </filter>
{/if}
