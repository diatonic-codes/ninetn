<script lang="ts">
import type { Folder } from '@prisma/client';
import { folderStore } from '$lib/stores/folder.svelte';
import { channelStore } from '$lib/stores/channel.svelte';
import { draftMemoStore } from '$lib/stores/draft-memo.svelte';
import { dragDropStore } from '$lib/stores/drag-drop.svelte';
import ChannelItem from '../channel/ChannelItem.svelte';
import FolderContextMenu from './FolderContextMenu.svelte';
import FolderItem from './FolderItem.svelte';

// Props
let { folder, level = 0, onEdit, onEditChannel, userId } = $props<{
  folder: Folder;
  level?: number;
  onEdit?: (folder: Folder) => void;
  onEditChannel?: (channel: any) => void;
  userId: string;
}>();

// 子フォルダ
let childFolders = $derived.by<Folder[]>(() => folderStore.getFoldersSorted(folder.id));
let childChannels = $derived.by<any[]>(() => channelStore.getChannelsByFolderId(folder.id));

// 子要素の展開・折りたたみ
let isExpanded = $derived.by<boolean>(() => folderStore.expandedFolderIds.includes(folder.id));

// ドラッグ関連の状態
let isDragging = $state(false);
let isDropTarget = $state(false);
let showContextMenu = $state(false);
let contextMenuPosition = $state({ x: 0, y: 0 });
let confirmDelete = $state(false);
let isDeleting = $state(false);

// クリック時の処理
function toggleFolder(event: MouseEvent) {
  // ドラッグ開始後のクリックは無視
  if (isDragging) return;

  // 展開状態を切り替え
  folderStore.toggleFolderExpanded(folder.id);
  // テキスト選択を防止（ドラッグ中でなければ）
  if (!dragDropStore.isDragging) {
    event.preventDefault();
  }
}

// コンテキストメニュー表示
function handleMenuToggle(event: MouseEvent) {
  event.stopPropagation();
  event.preventDefault();

  contextMenuPosition = { x: event.clientX, y: event.clientY };
  showContextMenu = true;
}

// コンテキストメニューを閉じる
function handleMenuClose() {
  showContextMenu = false;
}

// フォルダ編集ハンドラ
function handleEdit(folder: Folder) {
  if (onEdit) {
    onEdit(folder);
  }
}

// 削除確認ダイアログ表示
function handleDeleteClick() {
  showContextMenu = false;
  confirmDelete = true;
}

// 削除のキャンセル
function cancelDelete(e: Event) {
  e.stopPropagation();
  confirmDelete = false;
}

// 削除の実行
async function confirmDeleteFolder(e: Event) {
  e.stopPropagation();
  try {
    isDeleting = true;
    await folderStore.deleteFolder(folder.id);
  } catch (error) {
    console.error('フォルダ削除エラー:', error);
  } finally {
    isDeleting = false;
    confirmDelete = false;
  }
}

// チャンネル編集ハンドラ
function handleEditChannel(channel: any) {
  if (onEditChannel) {
    onEditChannel(channel);
  }
}

// ドラッグ開始
function handleDragStart(event: DragEvent) {
  if (!event.dataTransfer) return;

  event.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'folder',
      item: folder,
    }),
  );
  event.dataTransfer.effectAllowed = 'move';

  // 小さなカスタムドラッグイメージを作成
  const miniElement = document.createElement('div');
  miniElement.style.cssText = `
      position: absolute;
      top: -9999px;
      left: -9999px;
      background: rgba(59, 130, 246, 0.8);
      color: white;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      max-width: 120px;
      overflow: hidden;
      text-overflow: ellipsis;
    `;
  miniElement.textContent = folder.name;

  document.body.appendChild(miniElement);

  // 小さなドラッグイメージを設定
  event.dataTransfer.setDragImage(miniElement, 60, 12);

  // クリーンアップ
  setTimeout(() => {
    if (document.body.contains(miniElement)) {
      document.body.removeChild(miniElement);
    }
  }, 0);

  isDragging = true;
  dragDropStore.setDraggedItem('folder', folder);
}

// ドラッグ終了
function handleDragEnd() {
  isDragging = false;
  dragDropStore.clearDraggedItem();
}

// ドラッグオーバー
function handleDragOver(event: DragEvent) {
  event.preventDefault();
  event.stopPropagation();
  if (!event.dataTransfer) return;

  // フォルダまたはチャンネルのドラッグの場合のみハイライト表示
  if (
    dragDropStore.isDragging
    && (dragDropStore.getDraggedItemType() === 'folder' || dragDropStore.getDraggedItemType() === 'channel')
  ) {
    event.dataTransfer.dropEffect = 'move';
    isDropTarget = true;
    dragDropStore.setDropTarget(folder.id);
  } else {
    // メモドラッグの場合：ドロップ不可を示すがアニメーションは有効にする
    event.dataTransfer.dropEffect = 'none';
  }
}

// ドラッグ離脱
function handleDragLeave() {
  // フォルダまたはチャンネルのドラッグの場合のみ処理
  if (
    dragDropStore.isDragging
    && (dragDropStore.getDraggedItemType() === 'folder' || dragDropStore.getDraggedItemType() === 'channel')
  ) {
    isDropTarget = false;
    dragDropStore.setDropTarget(null);
  }
}

// ドロップ
async function handleDrop(event: DragEvent) {
  // フォルダまたはチャンネルのドラッグの場合のみ処理
  if (
    !dragDropStore.isDragging
    || !(dragDropStore.getDraggedItemType() === 'folder' || dragDropStore.getDraggedItemType() === 'channel')
  ) {
    // メモドラッグの場合：event.preventDefault()を呼ばずにreturnして
    // ブラウザのデフォルトアニメーション（元の位置に戻る）を有効にする
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  isDropTarget = false;
  dragDropStore.setDropTarget(null);

  if (!event.dataTransfer) return;

  try {
    const data = JSON.parse(event.dataTransfer.getData('application/json'));

    if (data.type === 'folder' && data.item.id !== folder.id) {
      // フォルダをこのフォルダの子として移動
      if (dragDropStore.canDrop('folder', folder)) {
        try {
          await dragDropStore.dropItemIntoFolder(data.item, folder);
        } catch (dropError) {
          console.error('フォルダの移動に失敗しました:', dropError instanceof Error ? dropError.message : dropError);
        }
      }
    } else if (data.type === 'channel') {
      // チャンネルをこのフォルダに移動
      try {
        await dragDropStore.dropItemIntoFolder(data.item, folder);
      } catch (dropError) {
        console.error('チャンネルの移動に失敗しました:', dropError instanceof Error ? dropError.message : dropError);
      }
    }
  } catch (error) {
    console.error('ドロップ処理エラー:', error);
  }
}

// このフォルダ内にドラフトメモが存在するかどうか
let hasDraftMemos = $derived(draftMemoStore.hasFolderDrafts(folder.id, channelStore.getChannelsByFolderId.bind(channelStore)));

// ドラッグ中のTailwindクラス
let dragClasses = $derived.by(() => {
  const classes = ['relative', 'transition-all', 'duration-200', 'border', 'rounded'];
  if (isDragging || dragDropStore.isDraggingItem(folder.id)) {
    classes.push('opacity-50', 'rotate-1');
  }
  if (isDropTarget) {
    classes.push('bg-blue-50', 'dark:bg-blue-900/20', 'border-blue-400');
  } else {
    classes.push('border-transparent');
  }
  return classes.join(' ');
});
</script>

<div class={dragClasses}>
  <!-- フォルダヘッダー -->
  <div
    class="flex items-center px-1.5 py-0.5 rounded cursor-pointer group select-none hover:bg-gray-200 dark:hover:bg-gray-700"
    draggable="true"
    ondragstart={handleDragStart}
    ondragend={handleDragEnd}
    ondragover={handleDragOver}
    ondragleave={handleDragLeave}
    ondrop={handleDrop}
    onclick={toggleFolder}
    onkeydown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        // キーボードイベントの場合は合成MouseEventを作成
        const syntheticEvent = new MouseEvent('click');
        toggleFolder(syntheticEvent);
      }
    }}
    role="button"
    tabindex="0"
    aria-label={`フォルダ: ${folder.name}を${isExpanded ? '折りたたむ' : '展開する'}`}
    style={`padding-left: ${(level * 12) + 8}px`}
  >
    <!-- 展開/折りたたみアイコン -->
    <span class="flex-shrink-0 mr-1.5 w-3 h-3 text-gray-500 dark:text-gray-400">
      <svg
        viewBox="0 0 8 8"
        fill="currentColor"
        style={`transform: rotate(${isExpanded ? '90deg' : '0deg'}); transition: transform 0.15s ease`}
      >
        <path d="M2 0L7 4L2 8V0Z" />
      </svg>
    </span>

    <!-- フォルダ名 -->
    <span class="flex-1 truncate text-sm text-gray-800 dark:text-gray-200">
      {folder.name}
    </span>

    <!-- ドラフトメモ存在マーク -->
    {#if hasDraftMemos}
      <span
        class="inline-flex items-center justify-center w-1.5 h-1.5 rounded-full bg-pink-400 dark:bg-pink-500 mr-1"
        title="ドラフトメモあり"
      ></span>
    {/if}

    <!-- 操作ボタン (常に表示スペースを確保するが、ホバー時のみ表示) -->
    <span class="w-5 h-5 flex items-center justify-center">
      <button
        class="p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600"
        onclick={handleMenuToggle}
        aria-label="フォルダを編集"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-3 h-3">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M12 6.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 12.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 18.75a.75.75 0 110-1.5.75.75 0 010 1.5z"
          />
        </svg>
      </button>
    </span>
  </div>

  <!-- 子要素 (展開時のみ表示) -->
  {#if isExpanded}
    <div>
      <!-- サブフォルダを表示 -->
      {#each childFolders as childFolder (childFolder.id)}
        <FolderItem
          folder={childFolder}
          {userId}
          level={level + 1}
          onEdit={onEdit}
          onEditChannel={onEditChannel}
        />
      {/each}

      <!-- フォルダ内のチャンネルを表示 -->
      {#each childChannels as channel (channel.id)}
        <ChannelItem
          channel={channel}
          level={level + 1}
          onEdit={handleEditChannel}
        />
      {/each}

      <!-- 子要素がない場合 -->
      {#if childFolders.length === 0 && childChannels.length === 0}
        <div
          class="py-1 px-2 text-xs select-none text-gray-400 dark:text-gray-500"
          style={`padding-left: ${(level * 12) + 28}px`}
        >
          このフォルダは空です
        </div>
      {/if}
    </div>
  {/if}
</div>

<!-- コンテキストメニュー -->
{#if showContextMenu}
  <FolderContextMenu
    {folder}
    position={contextMenuPosition}
    onClose={handleMenuClose}
    onEdit={handleEdit}
    onDelete={handleDeleteClick}
  />
{/if}

<!-- 削除確認ダイアログ -->
{#if confirmDelete}
  <div
    class="fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm z-50"
    role="dialog"
    aria-modal="true"
    tabindex="-1"
    onclick={(e) => {
      e.stopPropagation();
      cancelDelete(e);
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') cancelDelete(e);
    }}
  >
    <div class="w-full max-w-md p-6 rounded-xl shadow-xl bg-white dark:bg-gray-800" role="document">
      <h3 class="text-lg font-medium mb-2 text-gray-900 dark:text-gray-100">
        フォルダを削除しますか？
      </h3>

      <p class="mb-4 text-gray-600 dark:text-gray-300">
        フォルダ「<span class="font-medium">{folder.name}</span>」内のすべてのサブフォルダ、チャンネル、メモも削除されます。この操作は元に戻せません。
      </p>

      <div class="flex justify-end space-x-3">
        <button
          onclick={cancelDelete}
          class="px-4 py-2 rounded transition-colors bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300"
        >
          キャンセル
        </button>

        <button
          onclick={confirmDeleteFolder}
          disabled={isDeleting}
          class="px-4 py-2 rounded flex items-center justify-center min-w-[5rem] transition-colors text-white bg-red-600 dark:bg-red-700 hover:bg-red-700 dark:hover:bg-red-800 {isDeleting ? 'opacity-70 cursor-not-allowed' : ''}"
        >
          {#if isDeleting}
            <svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path
                class="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              >
              </path>
            </svg>
            削除中...
          {:else}
            削除する
          {/if}
        </button>
      </div>
    </div>
  </div>
{/if}
