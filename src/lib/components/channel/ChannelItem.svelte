<script lang="ts">
import { channelStore } from '$lib/stores/channel.svelte';
import { draftMemoStore } from '$lib/stores/draft-memo.svelte';
import { memoStore } from '$lib/stores/memo.svelte';
import { dragDropStore } from '$lib/stores/drag-drop.svelte';
import type { Channel } from '@prisma/client';
import ChannelContextMenu from './ChannelContextMenu.svelte';

// Props
let { channel, onEdit, level = 0 } = $props<{
  channel: Channel;
  onEdit: (channel: Channel) => void;
  level?: number;
}>();

// ローカル状態
let isDragOver = $state(false);
let isDropping = $state(false);
let isDragging = $state(false);
let isDropTarget = $state(false);
let showContextMenu = $state(false);
let contextMenuPosition = $state({ x: 0, y: 0 });
let confirmDelete = $state(false);
let isDeleting = $state(false);
let showCopyToast = $state(false);

// アクティブチャンネルかどうか判定
function isActive() {
  return channelStore.activeChannelId === channel.id;
}

// チャンネルクリック時の処理
function handleChannelClick(event: MouseEvent) {
  // ドラッグ開始後のクリックは無視
  if (isDragging) return;

  channelStore.setActiveChannel(channel.id);
  // テキスト選択を防止（ドラッグ中でなければ）
  if (!dragDropStore.isDragging) {
    event.preventDefault();
  }
}

// ピン留めトグル処理
async function handleTogglePin(channel: Channel) {
  await channelStore.togglePinned(channel.id, !channel.isPinned);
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
async function confirmDeleteChannel(e: Event) {
  e.stopPropagation();
  try {
    isDeleting = true;
    await channelStore.deleteChannel(channel.id);
  } catch (error) {
    console.error('チャンネル削除エラー:', error);
  } finally {
    isDeleting = false;
    confirmDelete = false;
  }
}

// チャンネルIDをクリップボードにコピー
async function copyToClipboard(text: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      // フォールバック: document.execCommand を使用
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
    showCopyToast = true;
    // 2秒後にトーストを非表示
    setTimeout(() => {
      showCopyToast = false;
    }, 2000);
  } catch (error) {
    console.error('チャンネルIDのコピーに失敗しました:', error);
  }
}

// チャンネルIDコピーのハンドラー
async function handleCopyId() {
  showContextMenu = false;
  await copyToClipboard(channel.id);
}

// アクティブ状態に応じたクラスを生成
function getActiveClasses() {
  if (isActive()) {
    return 'bg-blue-50 dark:bg-blue-900 dark:bg-opacity-20 text-blue-700 dark:text-blue-300';
  }
  return 'hover:bg-gray-200 dark:hover:bg-gray-700';
}

// ドラッグオーバー時のクラスを生成
function getDragOverClasses() {
  if (isDragOver) {
    return 'bg-green-100 dark:bg-green-900/30 border-green-400 dark:border-green-500';
  }
  return 'border-transparent';
}

// ドロップ中のクラスを生成
function getDroppingClasses() {
  if (isDropping) {
    return 'opacity-50';
  }
  return '';
}

// ドラッグオーバー時の処理
function handleDragOver(e: DragEvent) {
  e.preventDefault();

  if (!e.dataTransfer) return;

  // dragDropStore経由でメモドラッグかチェック
  if (dragDropStore.isDragging && dragDropStore.getDraggedItemType() === 'memo') {
    e.dataTransfer.dropEffect = 'move';
    isDragOver = true;
  }
}

// ドラッグリーブ時の処理
function handleDragLeave(e: DragEvent) {
  // 子要素への移動ではない場合のみフラグをクリア
  if (!e.currentTarget || !e.relatedTarget) {
    isDragOver = false;
    return;
  }

  const target = e.currentTarget as HTMLElement;
  const related = e.relatedTarget as HTMLElement;

  if (!target.contains(related)) {
    isDragOver = false;
  }
}

// ドロップ時の処理
async function handleDrop(e: DragEvent) {
  e.preventDefault();
  isDragOver = false;

  if (!e.dataTransfer) return;

  try {
    isDropping = true;

    if (dragDropStore.isDragging && dragDropStore.getDraggedItemType() === 'memo') {
      const draggedItem = dragDropStore.draggedItem;
      if (draggedItem && draggedItem.type === 'memo') {
        try {
          const memo = draggedItem.item as any; // Memo型にキャスト
          await dragDropStore.dropMemoToChannel(memo, channel.id);

          // 成功時は現在のチャンネルのメモ一覧を再読み込み
          if (channelStore.activeChannelId) {
            await memoStore.loadMemosByChannel(channelStore.activeChannelId);
          }
        } catch (error) {
          console.error('メモの移動に失敗しました:', error instanceof Error ? error.message : error);
        }
      }
      return;
    }
  } catch (error) {
    console.error('ドロップ処理エラー:', error);
  } finally {
    isDropping = false;
  }
}

// チャンネルドラッグ開始
function handleChannelDragStart(event: DragEvent) {
  if (!event.dataTransfer) return;

  event.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'channel',
      item: channel,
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
  miniElement.textContent = channel.name;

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
  dragDropStore.setDraggedItem('channel', channel);
}

// チャンネルドラッグ終了
function handleChannelDragEnd() {
  isDragging = false;
  dragDropStore.clearDraggedItem();
}

// チャンネル並び替え用のドラッグオーバー
function handleChannelDragOver(event: DragEvent) {
  event.preventDefault();
  event.stopPropagation();
  if (!event.dataTransfer) return;

  // チャンネルまたはフォルダのドラッグかチェック
  const dragData = event.dataTransfer.types.includes('application/json');
  if (!dragData) return;

  event.dataTransfer.dropEffect = 'move';
  isDropTarget = true;
  dragDropStore.setDropTarget(channel.id);
}

// チャンネル並び替え用のドラッグリーブ
function handleChannelDragLeave() {
  isDropTarget = false;
  dragDropStore.setDropTarget(null);
}

// このチャンネルにドラフトメモが存在するかどうか
let hasDraftMemos = $derived(draftMemoStore.hasChannelDrafts(channel.id));

// ドラッグ中のTailwindクラス
let dragClasses = $derived.by(() => {
  const classes = ['relative', 'transition-all', 'duration-200'];
  if (isDragging || dragDropStore.isDraggingItem(channel.id)) {
    classes.push('opacity-50', 'rotate-1');
  }
  if (isDropTarget) {
    classes.push('bg-blue-50', 'dark:bg-blue-900/20', 'border-blue-400');
  }
  return classes.join(' ');
});
</script>

<div
  class="flex items-center justify-between px-1.5 py-0.5 rounded-md cursor-pointer group select-none border {getActiveClasses()} {getDragOverClasses()} {getDroppingClasses()} {dragClasses}"
  draggable="true"
  ondragstart={handleChannelDragStart}
  ondragend={handleChannelDragEnd}
  onclick={handleChannelClick}
  onkeydown={(e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      // キーボードイベントの場合は合成MouseEventを作成
      const syntheticEvent = new MouseEvent('click');
      handleChannelClick(syntheticEvent);
    }
  }}
  ondragover={(e) => {
    // ドラッグアイテムの種類に応じて適切なハンドラーを使用
    if (dragDropStore.isDragging && dragDropStore.getDraggedItemType() === 'memo') {
      // メモドラッグの場合
      handleDragOver(e);
    } else if (dragDropStore.isDragging) {
      // チャンネル/フォルダドラッグの場合
      handleChannelDragOver(e);
    }
  }}
  ondragleave={(e) => {
    if (dragDropStore.isDragging && dragDropStore.getDraggedItemType() === 'memo') {
      // メモドラッグの場合
      handleDragLeave(e);
    } else if (dragDropStore.isDragging) {
      // チャンネル/フォルダドラッグの場合
      handleChannelDragLeave();
    }
  }}
  ondrop={handleDrop}
  role="button"
  tabindex="0"
  aria-label={channel.name}
  style={`padding-left: ${(level * 12) + 8}px`}
>
  <div class="flex items-center space-x-2 overflow-hidden">
    <!-- チャンネルアイコン (本のアイコン) -->
    <span class="flex-shrink-0 w-3 h-3">
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
        />
      </svg>
    </span>

    <!-- チャンネル名 (最大幅いっぱいまで表示して長すぎたら省略) -->
    <span class="truncate text-sm">{channel.name}</span>
  </div>

  <!-- 右端のマーク群 -->
  <div class="flex items-center space-x-1">
    <!-- ドラフトメモ存在マーク -->
    {#if hasDraftMemos}
      <span
        class="inline-flex items-center justify-center w-1.5 h-1.5 rounded-full bg-pink-400 dark:bg-pink-500"
        title="ドラフトメモあり"
      ></span>
    {/if}

    <!-- 編集ボタン (ハンバーガーメニュー) - 常に表示スペースを確保 -->
    <span class="w-5 h-5 flex items-center justify-center">
      <button
        type="button"
        class="p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
        onclick={handleMenuToggle}
        aria-label="チャンネル設定"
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
</div>

<!-- コンテキストメニュー -->
{#if showContextMenu}
  <ChannelContextMenu
    {channel}
    position={contextMenuPosition}
    onClose={handleMenuClose}
    onPin={handleTogglePin}
    onEdit={onEdit}
    onDelete={handleDeleteClick}
    onCopyId={handleCopyId}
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
        チャンネルを削除しますか？
      </h3>

      <p class="mb-4 text-gray-600 dark:text-gray-300">
        チャンネル「<span class="font-medium">{channel.name}</span>」内のすべてのメモも削除されます。この操作は元に戻せません。
      </p>

      <div class="flex justify-end space-x-3">
        <button
          onclick={cancelDelete}
          class="px-4 py-2 rounded transition-colors bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300"
        >
          キャンセル
        </button>

        <button
          onclick={confirmDeleteChannel}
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

<!-- コピー成功トースト -->
{#if showCopyToast}
  <div class="fixed top-4 right-4 z-50 transform transition-all duration-300 ease-in-out">
    <div class="bg-green-500 dark:bg-green-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center space-x-2">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      <span class="text-sm font-medium">
        チャンネルIDをコピーしました
      </span>
    </div>
  </div>
{/if}
