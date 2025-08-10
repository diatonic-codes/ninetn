<script lang="ts">
import type { Channel } from '@prisma/client';
import { onMount } from 'svelte';

// Props
let {
  channel,
  position,
  onClose,
  onPin,
  onEdit,
  onDelete,
  onCopyId,
} = $props<{
  channel: Channel;
  position: { x: number; y: number };
  onClose: () => void;
  onPin: (channel: Channel) => void;
  onEdit: (channel: Channel) => void;
  onDelete: (channel: Channel) => void;
  onCopyId: () => void;
}>();

let menuElement: HTMLDivElement;

// メニューが表示されたら外側クリックでクローズ
onMount(() => {
  function handleClickOutside(event: MouseEvent) {
    if (menuElement && !menuElement.contains(event.target as Node)) {
      onClose();
    }
  }

  // 少し遅延してイベントリスナーを追加（メニューを開いたクリックイベントを回避）
  setTimeout(() => {
    document.addEventListener('click', handleClickOutside);
  }, 10);

  return () => {
    document.removeEventListener('click', handleClickOutside);
  };
});

// メニュー項目のクリックハンドラー
function handlePin(event: MouseEvent) {
  event.stopPropagation();
  onPin(channel);
  onClose();
}

function handleEdit(event: MouseEvent) {
  event.stopPropagation();
  onEdit(channel);
  onClose();
}

function handleDelete(event: MouseEvent) {
  event.stopPropagation();
  onDelete(channel);
  onClose();
}

function handleCopyId(event: MouseEvent) {
  event.stopPropagation();
  onCopyId();
  onClose();
}

// メニューの位置調整
let menuStyle = $derived.by(() => {
  const maxWidth = window.innerWidth - 200; // メニュー幅を考慮
  const maxHeight = window.innerHeight - 150; // メニュー高さを考慮

  const x = Math.min(position.x, maxWidth);
  const y = Math.min(position.y, maxHeight);

  return `left: ${x}px; top: ${y}px;`;
});
</script>

<div
  bind:this={menuElement}
  class="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-md shadow-lg py-1 min-w-48"
  style={menuStyle}
>
  <!-- ピン留めメニュー項目 -->
  <button
    type="button"
    class="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
    onclick={handlePin}
  >
    {#if channel.isPinned}
      <!-- ピン留め済み - 赤いピンアイコン -->
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="2"
        class="w-4 h-4 text-red-500 transform rotate-45"
      >
        <circle cx="12" cy="8" r="4" />
        <line x1="12" y1="12" x2="12" y2="22" />
      </svg>
      <span>ピン留めを解除</span>
    {:else}
      <!-- 未ピン留め - 薄いピンアイコン -->
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        class="w-4 h-4 text-gray-500 transform rotate-45"
      >
        <circle cx="12" cy="8" r="4" />
        <line x1="12" y1="12" x2="12" y2="22" />
      </svg>
      <span>ピン留めする</span>
    {/if}
  </button>

  <!-- 編集メニュー項目 -->
  <button
    type="button"
    class="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
    onclick={handleEdit}
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke-width="1.5"
      stroke="currentColor"
      class="w-4 h-4 text-gray-600 dark:text-gray-400"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"
      />
    </svg>
    <span>編集</span>
  </button>

  <!-- チャンネルIDをコピーメニュー項目 -->
  <button
    type="button"
    class="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
    onclick={handleCopyId}
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      class="w-4 h-4 text-gray-600 dark:text-gray-400"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
    </svg>
    <span>チャンネルIDをコピー</span>
  </button>

  <!-- 区切り線 -->
  <div class="border-t border-gray-200 dark:border-gray-600 my-1"></div>

  <!-- 削除メニュー項目 -->
  <button
    type="button"
    class="w-full px-3 py-2 text-left text-sm hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2 text-red-600 dark:text-red-400"
    onclick={handleDelete}
  >
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4">
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
      />
    </svg>
    <span>削除</span>
  </button>
</div>
