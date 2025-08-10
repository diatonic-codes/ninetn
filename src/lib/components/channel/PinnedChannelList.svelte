<script lang="ts">
import { channelStore } from '$lib/stores/channel.svelte';
import ChannelItem from './ChannelItem.svelte';
import type { Channel } from '@prisma/client';

// Props
let { onEditChannel } = $props<{
  onEditChannel?: (channel: Channel) => void;
}>();

// ピン留めチャンネル一覧
let pinnedChannels = $derived(channelStore.getPinnedChannels());

// チャンネル編集ハンドラ
function handleEditChannel(channel: Channel) {
  if (onEditChannel) {
    onEditChannel(channel);
  }
}
</script>

{#if pinnedChannels.length > 0}
  <div class="mb-4">
    <div class="px-2 py-1 text-xs font-medium text-gray-500 dark:text-gray-400 flex items-center gap-2">
      <!-- ピンアイコン -->
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="2"
        class="w-3 h-3 text-red-500 transform rotate-45"
      >
        <circle cx="12" cy="8" r="4" />
        <line x1="12" y1="12" x2="12" y2="22" />
      </svg>
      Pinned
    </div>

    <div class="space-y-0.5">
      {#each pinnedChannels as channel (channel.id)}
        <ChannelItem
          {channel}
          level={0}
          onEdit={handleEditChannel}
        />
      {/each}
    </div>

    <!-- セパレータ -->
    <div class="my-1 border-t border-gray-300 dark:border-gray-700"></div>
  </div>
{/if}
