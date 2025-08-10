<script lang="ts">
// メモ入力コンポーネント
// ユーザーがメモを入力し送信するためのコンポーネント
import { onMount, tick } from 'svelte';
import { memoStore } from '$lib/stores/memo.svelte';
import { memoInputStateStore } from '$lib/stores/memo-input-state.svelte';
import { browser } from '$app/environment';
import type { Memo } from '@prisma/client';

// プロパティ定義
let {
  userId = '',
  channelId = '',
  placeholder = 'メモを入力...',
  autofocus = true,
  initialContent = '', // 初期コンテンツを追加（ReMemo用）
  memoToEdit = null, // 編集対象のメモ
  originalMemo = null, // ReMemo元メモ
  onSubmit,
  onUpdate,
  onCancel,
} = $props<{
  userId?: string;
  channelId?: string;
  placeholder?: string;
  autofocus?: boolean;
  initialContent?: string; // ReMemo用の初期コンテンツ
  memoToEdit?: Memo | null;
  originalMemo?: Memo | null; // ReMemoの元メモ
  onSubmit?: (memo: Memo, keepEditing?: boolean) => void;
  onUpdate?: (memo: Memo) => void;
  onCancel?: () => void;
}>();

// ローカル状態
let content = $state('');
let isSubmitting = $state(false);
let error = $state<string | null>(null);
let isEditing = $derived(!!memoToEdit);
let isReMemo = $derived(!!originalMemo);
let mode = $derived(isEditing ? 'edit' : isReMemo ? 'rememo' : 'create');

// チャンネルが変更されたときに入力状態を復元
// memoToEdit、originalMemo、initialContentが変更されたときに内容を更新
$effect(() => {
  if (channelId && !isEditing && !isReMemo) {
    // 通常のメモ作成モードの場合のみ入力状態を復元
    const savedContent = memoInputStateStore.getInputContent(channelId);
    content = savedContent;
  } else if (memoToEdit) {
    content = memoToEdit.content;
  } else if (originalMemo) {
    content = originalMemo.content;
  } else if (initialContent) {
    content = initialContent;
  }

  if (textarea) {
    textarea.focus();
    adjustTextareaHeight();
  }
});

// テキストエリアのDOM参照
let textarea: HTMLTextAreaElement;

// コンポーネントがマウントされたとき
onMount(async () => {
  if (browser && autofocus && textarea) {
    // オートフォーカスが有効な場合、テキストエリアにフォーカスする
    textarea.focus();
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

// 入力時に高さ調整と状態保存
function handleInput() {
  adjustTextareaHeight();

  // 通常のメモ作成モードの場合のみ入力状態を保存
  if (channelId && !isEditing && !isReMemo) {
    memoInputStateStore.setInputContent(channelId, content);
  }
}

// キー押下時の処理
function handleKeyDown(event: KeyboardEvent) {
  // Escキーでキャンセル（編集モードまたはReMemoモードの場合）
  if (event.key === 'Escape') {
    event.preventDefault();
    if (isEditing || isReMemo) {
      handleCancel();
    }
    return;
  }

  // Ctrl+Enterキー押下で送信または更新
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    if (isEditing) {
      updateMemo();
    } else if (isReMemo) {
      createReMemo();
    } else {
      submitMemo();
    }
    return;
  }

  // Ctrl+S キー押下で内容を保存
  if (event.key === 's' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    if (isEditing && content.trim()) {
      updateMemo(true);
    } else if (isReMemo && content.trim()) {
      createReMemo(true);
    } else if (!isEditing && !isReMemo && content.trim()) {
      submitMemo(true);
    }
    return;
  }
}

// メモ送信処理
async function submitMemo(keepEditing = false) {
  if (!content.trim()) return;

  try {
    isSubmitting = true;
    error = null;

    // 通常のメモ作成モード
    if (!userId || !channelId) {
      error = 'ユーザーIDまたはチャンネルIDが指定されていません';
      return;
    }

    // メモデータの準備
    const memoData = {
      content: content.trim(),
      type: 'user',
      channelId,
      metadata: {},
      isHidden: false,
      isSecret: false,
      originalId: null,
      isRememo: false,
      hasAttachment: false,
    };

    // メモの作成
    const newMemo = await memoStore.createMemo(memoData);

    isSubmitting = false;

    if (newMemo && onSubmit) {
      // 親コンポーネントに通知（keepEditingフラグも渡す）
      onSubmit(newMemo, keepEditing);
      if (keepEditing) {
        if (textarea) {
          await tick();
          textarea.focus();
        }
      } else {
        // 編集モードを維持しない場合はキャンセル処理を呼び出す
        handleCancel();
      }
    } else {
      error = 'メモの作成に失敗しました';
    }
  } catch (e) {
    isSubmitting = false;
    error = e instanceof Error ? e.message : '不明なエラーが発生しました';
    console.error('メモ送信エラー:', e);
  }
}

// メモ更新処理
async function updateMemo(keepEditing = false) {
  if (!content.trim() || !memoToEdit) return;

  try {
    isSubmitting = true;
    error = null;

    // メモ更新処理
    const updatedMemo = await memoStore.updateMemo(memoToEdit.id, {
      content: content.trim(),
    });

    isSubmitting = false;

    if (updatedMemo) {
      // 更新成功時の処理
      if (onUpdate) onUpdate(updatedMemo);
      if (keepEditing) {
        if (textarea) {
          await tick();
          textarea.focus();
        }
      } else {
        // 編集モードを維持しない場合はキャンセル処理を呼び出す
        handleCancel();
      }
    } else {
      error = 'メモの更新に失敗しました';
    }
  } catch (e) {
    isSubmitting = false;
    error = e instanceof Error ? e.message : '不明なエラーが発生しました';
    console.error('メモ更新エラー:', e);
  }
}

// ReMemo作成処理
async function createReMemo(keepEditing = false) {
  if (!content.trim() || !originalMemo || !userId) return;

  try {
    isSubmitting = true;
    error = null;

    // ReMemo作成処理
    const reMemoResult = await memoStore.createReMemo(
      originalMemo.id,
      content.trim(),
      channelId,
    );

    if (reMemoResult) {
      // 作成成功時の処理
      if (onSubmit) {
        if (typeof onSubmit === 'function') {
          onSubmit(reMemoResult);
        }
      }
      if (!keepEditing) {
        // 編集モードを維持しない場合はキャンセル処理を呼び出す
        handleCancel();
      }
    } else {
      error = 'ReMemoの作成に失敗しました';
    }
  } catch (e) {
    error = e instanceof Error ? e.message : '不明なエラーが発生しました';
    console.error('ReMemo作成エラー:', e);
  } finally {
    isSubmitting = false;
  }
}

// キャンセル処理
function handleCancel() {
  content = ''; // 入力フィールドをクリア

  // 通常のメモ作成モードの場合、入力状態もクリア
  if (channelId) {
    memoInputStateStore.clearInputContent(channelId);
  }

  // テキストエリアの高さをリセット
  if (textarea) {
    textarea.style.height = 'auto';
  }

  // 親コンポーネントに通知
  if (onCancel) onCancel();
}

function clearError() {
  error = null;
}

function handleSubmit(e: Event) {
  e.preventDefault();
  if (isEditing) {
    updateMemo();
  } else if (isReMemo) {
    createReMemo();
  } else {
    submitMemo();
  }
}

// 操作モードに応じたラベルを取得
function getActionLabel() {
  switch (mode) {
    case 'edit':
      return '更新';
    case 'rememo':
      return 'ReMemo作成';
    default:
      return '保存';
  }
}

// 操作モードに応じたプレースホルダを取得
function getInputPlaceholder() {
  switch (mode) {
    case 'edit':
      return 'メモを編集...';
    case 'rememo':
      return 'ReMemoを作成...';
    default:
      return placeholder || 'メモを入力...';
  }
}
</script>

<!-- メモ入力エリア -->
<div class="w-full flex flex-col p-4 border-t bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
  <!-- エラー表示 -->
  {#if error}
    <div role="alert" class="flex justify-between items-center mb-2 p-2 rounded bg-red-100 dark:bg-red-900 dark:bg-opacity-30 text-red-800 dark:text-red-300">
      <span>{error}</span>
      <button onclick={clearError} class="text-xl font-semibold px-1" aria-label="エラーメッセージを閉じる">×</button>
    </div>
  {/if}

  <!-- ReMemoモード表示 -->
  {#if isReMemo && originalMemo}
    <div class="mb-3 px-4 py-2 rounded-lg bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 text-orange-800 dark:text-orange-300 flex items-center">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="w-5 h-5 mr-2"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M21 2v6h-6"></path>
        <path d="M3 12a9 9 0 0 1 15-6.7L21 8"></path>
        <path d="M3 22v-6h6"></path>
        <path d="M21 12a9 9 0 0 1-15 6.7L3 16"></path>
      </svg>
      <span>メモ <strong>#{originalMemo.id}</strong> のReMemoを作成中</span>
    </div>
  {/if}

  <!-- メモ入力フォーム -->
  <form onsubmit={handleSubmit} class="flex flex-col w-full rounded-lg shadow-sm border bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600">
    <textarea
      bind:this={textarea}
      bind:value={content}
      oninput={handleInput}
      onkeydown={handleKeyDown}
      rows="1"
      placeholder={getInputPlaceholder()}
      disabled={isSubmitting}
      class="w-full resize-none min-h-[2.5rem] max-h-[300px] border-none bg-transparent outline-none p-3 font-normal text-base text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400"
    ></textarea>

    <div class="flex items-center justify-between gap-4 px-3 py-2 border-t border-gray-200 dark:border-gray-600">
      <div class="flex-grow flex justify-end items-center">
        <div class="text-xs text-gray-500 dark:text-gray-400">
          {#if isEditing || isReMemo}
            Ctrl+Enter で{isEditing ? '更新' : 'ReMemo作成'} / ESC でキャンセル
          {:else}
            Ctrl+Enter で保存
          {/if}
        </div>

        {#if isEditing || isReMemo}
          <button
            type="button"
            onclick={handleCancel}
            class="ml-4 px-3 py-1.5 rounded text-md font-medium transition-colors bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300"
          >
            キャンセル
          </button>
        {/if}
      </div>

      <button
        type="submit"
        disabled={!content.trim() || isSubmitting}
        aria-label={getActionLabel()}
        class="flex justify-center items-center px-4 py-2 rounded text-white text-md font-medium transition-colors min-w-[2.5rem] min-h-[2.5rem] {!content.trim() || isSubmitting ? 'bg-gray-300 dark:bg-gray-600 cursor-not-allowed' : isReMemo ? 'bg-orange-600 dark:bg-orange-700 hover:bg-orange-700 dark:hover:bg-orange-800' : 'bg-blue-600 dark:bg-blue-700 hover:bg-blue-700 dark:hover:bg-blue-800'}"
      >
        {#if isSubmitting}
          <svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path
              class="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            >
            </path>
          </svg>
        {:else}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        {/if}
        <span class="ml-1">{getActionLabel()}</span>
      </button>
    </div>
  </form>
</div>
