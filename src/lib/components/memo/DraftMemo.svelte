<!--
  ドラフトメモコンポーネント
  外部で作成されたドラフトメモを表示し、ユーザーに承認・拒否の選択肢を提供
-->
<script lang="ts">
import { draftMemoStore } from '$lib/stores/draft-memo.svelte';
import { tick } from 'svelte';
import type { DraftMemo as DraftMemoType } from '@prisma/client';

let {
  draftMemo,
  onApprove,
  onReject,
} = $props<{
  draftMemo: DraftMemoType;
  onApprove?: () => void;
  onReject?: () => void;
}>();

// 編集可能なコンテンツ用の状態
let editedContent = $state(draftMemo.content);

// テキストエリアのDOM参照
let textarea: HTMLTextAreaElement;

// ユーザーが編集を行ったかどうかのフラグ
let hasUserEdited = $state(false);

// draftMemoのcontentが更新されたらeditedContentを初期化（ユーザーが編集していない場合のみ）
$effect(() => {
  if (!hasUserEdited || !draftMemoStore.isEditing(draftMemo.id)) {
    editedContent = draftMemo.content;
    hasUserEdited = false;
  }
  if (textarea) {
    adjustTextareaHeight();
  }
});

// テキストエリアの高さを動的に調整
async function adjustTextareaHeight() {
  if (textarea) {
    await tick();
    // 最初に高さをリセット
    textarea.style.height = 'auto';
    // スクロールの高さに合わせて高さを調整（最大300px）
    const newHeight = Math.min(textarea.scrollHeight, 300);
    textarea.style.height = `${newHeight}px`;
  }
}

// 入力時に高さ調整と編集状態の管理
function handleInput() {
  adjustTextareaHeight();
  if (!hasUserEdited) {
    hasUserEdited = true;
    draftMemoStore.setEditing(draftMemo.id);
  }
}

// 承認ボタンのクリックハンドラ
async function handleApprove() {
  draftMemoStore.setNotEditing(draftMemo.id);
  const success = await draftMemoStore.approveDraftMemo(draftMemo.id, editedContent);
  if (success) {
    onApprove?.();
  }
}

// 拒否ボタンのクリックハンドラ
async function handleReject() {
  draftMemoStore.setNotEditing(draftMemo.id);
  const success = await draftMemoStore.rejectDraftMemo(draftMemo.id);
  if (success) {
    onReject?.();
  }
}

// メモタイプのアイコンを取得
function getTypeIcon(type: string) {
  switch (type) {
    case 'assistant':
      return `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="11" width="18" height="10" rx="2"></rect>
          <circle cx="12" cy="5" r="2"></circle>
          <path d="M12 7v4"></path>
          <line x1="8" y1="16" x2="8" y2="16"></line>
          <line x1="16" y1="16" x2="16" y2="16"></line>
        </svg>`;
    case 'api':
      return `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="16 18 22 12 16 6"></polyline>
          <polyline points="8 6 2 12 8 18"></polyline>
        </svg>`;
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
        </svg>`;
  }
}

// 作成日時のフォーマット
function formatDate(dateString: string | Date) {
  const date = new Date(dateString);
  return date.toLocaleString('ja-JP', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
</script>

<div class="rounded-lg p-4 mb-4 bg-blue-50 dark:bg-blue-900 dark:bg-opacity-10 shadow-md border border-blue-200 dark:border-blue-700 relative">
  <div class="flex items-center mb-3">
    <!-- タイプアイコン -->
    <div class="flex-shrink-0 mr-3 text-blue-600 dark:text-blue-400">
      {@html getTypeIcon(draftMemo.type)}
    </div>

    <!-- ヘッダー情報 -->
    <div class="flex-1">
      <div class="flex items-center space-x-2">
        <span class="text-sm font-medium text-blue-800 dark:text-blue-200">
          {draftMemo.type === 'assistant' ? 'アシスタント' : draftMemo.type}
        </span>
        <span class="text-xs text-gray-500 dark:text-gray-400">
          {formatDate(draftMemo.createdAt)}
        </span>
        <!-- ドラフトバッジ -->
        <div class="flex items-center gap-1 bg-blue-200 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-full text-xs font-medium">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="w-3 h-3"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
          </svg>
          <span>ドラフトメモ</span>
        </div>
        {#if draftMemo.isRememo}
          <span class="px-2 py-1 text-xs bg-purple-100 dark:bg-purple-800 text-purple-800 dark:text-purple-200 rounded-full">
            ReMemo
          </span>
        {/if}
      </div>
    </div>
  </div>

  <!-- メタデータ表示 -->
  {#if draftMemo.metadata}
    <div class="mb-3 p-2 bg-blue-100 dark:bg-blue-800 dark:bg-opacity-20 rounded text-xs">
      <details>
        <summary class="cursor-pointer text-blue-700 dark:text-blue-300 font-medium">メタデータ</summary>
        <pre class="mt-2 text-blue-600 dark:text-blue-400 overflow-x-auto">{JSON.stringify(draftMemo.metadata, null, 2)}</pre>
      </details>
    </div>
  {/if}

  <!-- コンテンツ編集（常時編集可能） -->
  <div class="mb-4">
    <textarea
      bind:this={textarea}
      bind:value={editedContent}
      oninput={handleInput}
      class="w-full p-3 border border-blue-300 dark:border-blue-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none min-h-[2.5rem] max-h-[300px]"
      rows="1"
      placeholder="メモの内容を編集..."
    ></textarea>
  </div>

  <!-- アクションボタン -->
  <div class="flex items-center justify-end space-x-2">
    {#if draftMemoStore.error}
      <div class="flex-1 text-red-600 dark:text-red-400 text-sm">
        {draftMemoStore.error}
      </div>
    {/if}

    <button
      onclick={handleApprove}
      disabled={draftMemoStore.isLoading}
      class="px-4 py-2 text-sm font-medium text-white bg-green-600 dark:bg-green-500 rounded-md hover:bg-green-700 dark:hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {draftMemoStore.isLoading ? '処理中...' : '承認'}
    </button>

    <button
      onclick={handleReject}
      disabled={draftMemoStore.isLoading}
      class="px-4 py-2 text-sm font-medium text-white bg-red-600 dark:bg-red-500 rounded-md hover:bg-red-700 dark:hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      拒否
    </button>
  </div>
</div>
