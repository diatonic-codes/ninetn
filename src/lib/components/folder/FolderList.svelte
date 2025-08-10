<script lang="ts">
import { onMount } from 'svelte';
import { folderStore } from '$lib/stores/folder.svelte';
import { channelStore } from '$lib/stores/channel.svelte';
import { dragDropStore } from '$lib/stores/drag-drop.svelte';
import type { Folder } from '@prisma/client';
import type { Channel } from '@prisma/client';
import FolderItem from './FolderItem.svelte';
import ChannelItem from '../channel/ChannelItem.svelte';
import PinnedChannelList from '../channel/PinnedChannelList.svelte';

// Props
let { userId, onEdit, onEditChannel } = $props<{
  userId: string;
  onEdit?: (folder: Folder) => void;
  onEditChannel?: (channel: Channel) => void;
}>();

// マウント時の処理
onMount(async () => {
  // フォルダ階層を読み込み
  await folderStore.loadFolders(userId);

  // すべてのチャンネルを読み込み
  await channelStore.loadChannels(userId);

  // 展開状態を復元
  folderStore.restoreExpandedState();

  // アクティブチャンネルを復元
  channelStore.restoreActiveChannel();
});

// フォルダ編集ハンドラ
function handleEditFolder(folder: Folder) {
  if (onEdit) {
    onEdit(folder);
  }
}

// チャンネル編集ハンドラ
function handleEditChannel(channel: Channel) {
  if (onEditChannel) {
    onEditChannel(channel);
  }
}

let rootFolders = $derived.by<Folder[]>(() => folderStore.folders.filter((folder) => !folder.parentId).sort((a, b) => a.name.localeCompare(b.name)));
let rootChannels = $derived.by<Channel[]>(() => channelStore.channels.filter((channel) => !channel.folderId).sort((a, b) => a.name.localeCompare(b.name)));

// ルートドロップゾーンの状態
let isRootDropTarget = $state(false);

// ルートドロップゾーンのドラッグオーバー
function handleRootDragOver(event: DragEvent) {
  // ドラッグターゲットがフォルダやチャンネル要素の場合は無視
  const target = event.target as HTMLElement;
  if (target.closest('[draggable="true"]')) {
    return;
  }

  event.preventDefault();
  if (!event.dataTransfer) return;

  // ドラッグ中でない場合は無視
  if (!dragDropStore.isDragging) return;

  event.dataTransfer.dropEffect = 'move';
  isRootDropTarget = true;
}

// ルートドロップゾーンのドラッグリーブ
function handleRootDragLeave() {
  isRootDropTarget = false;
}

// ルートドロップゾーンのドロップ
async function handleRootDrop(event: DragEvent) {
  // ドラッグターゲットがフォルダやチャンネル要素の場合は無視
  const target = event.target as HTMLElement;
  if (target.closest('[draggable="true"]')) {
    return;
  }

  event.preventDefault();
  isRootDropTarget = false;

  if (!event.dataTransfer || !dragDropStore.draggedItem) return;

  try {
    const data = JSON.parse(event.dataTransfer.getData('application/json'));

    if (data.type === 'folder') {
      // フォルダをルートレベルに移動
      await dragDropStore.dropItemToRoot(data.item, 'folder');
    } else if (data.type === 'channel') {
      // チャンネルをルートレベルに移動
      await dragDropStore.dropItemToRoot(data.item, 'channel');
    }
  } catch (error) {
    console.error('ルートドロップ処理エラー:', error);
  }
}

// ルートドロップゾーンのクラス
let rootDropClasses = $derived.by(() => {
  const classes = ['transition-all', 'duration-200', 'border', 'rounded'];

  if (isRootDropTarget && dragDropStore.isDragging) {
    classes.push('bg-blue-50', 'dark:bg-blue-900/20', 'border-blue-400');
  } else {
    classes.push('border-transparent');
  }
  return classes.join(' ');
});
</script>

<div class="space-y-1">
  <!-- フォルダとチャンネルリスト -->
  <div class="min-h-32 pb-16">
    {#if folderStore.loading || channelStore.loading}
      <div class="flex justify-center p-2 text-sm text-gray-500 dark:text-gray-400">
        読み込み中...
      </div>
    {:else if folderStore.error}
      <div class="flex justify-center p-2 text-sm text-red-500">
        エラー: {folderStore.error}
      </div>
    {:else if rootFolders.length === 0 && rootChannels.length === 0}
      <div class="flex justify-center p-2 text-sm text-gray-500 dark:text-gray-400">
        フォルダとチャンネルがありません
      </div>
    {:else}
      <!-- ピン留めチャンネル（ルートドロップゾーンの外に配置） -->
      <PinnedChannelList onEditChannel={handleEditChannel} />

      <!-- ルートフォルダとチャンネル（ルートドロップゾーン） -->
      <div
        class={rootDropClasses}
        ondragover={handleRootDragOver}
        ondragleave={handleRootDragLeave}
        ondrop={handleRootDrop}
        role="region"
        aria-label="フォルダ・チャンネルドロップゾーン"
      >
        <!-- ルートフォルダ -->
        {#each rootFolders as folder (folder.id)}
          <FolderItem
            folder={folder}
            {userId}
            onEdit={handleEditFolder}
            onEditChannel={handleEditChannel}
          />
        {/each}

        <!-- フォルダに所属していないチャンネル（ルートチャンネル） -->
        {#each rootChannels as channel (channel.id)}
          <ChannelItem
            channel={channel}
            onEdit={handleEditChannel}
          />
        {/each}

        <!-- ルートドロップゾーン用の余白エリア -->
        <div class="h-20"></div>
      </div>
    {/if}
  </div>
</div>
