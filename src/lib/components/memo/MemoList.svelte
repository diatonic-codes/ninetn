<script lang="ts">
// メモリスト表示コンポーネント
// チャンネル内のメモ一覧を表示するためのコンポーネント
import { browser } from '$app/environment';
import { onMount } from 'svelte';
import { memoStore } from '$lib/stores/memo.svelte';
import { userStore } from '$lib/stores/user.svelte';
import { draftMemoStore } from '$lib/stores/draft-memo.svelte';
import MemoItem from './MemoItem.svelte';
import DraftMemo from './DraftMemo.svelte';
import type { Memo } from '@prisma/client';

// プロパティ定義
let {
  channelId = '',
  autoScrollToBottom = true,
  editingMemo = null,
  onEdit,
  onReMemo,
  onJumpToMemo,
} = $props<{
  channelId?: string;
  autoScrollToBottom?: boolean;
  editingMemo?: Memo | null;
  onEdit?: (memo: Memo) => void;
  onReMemo?: (memo: Memo) => void;
  onJumpToMemo?: (memoId: string) => void;
}>();

let memos = $derived<Memo[]>(memoStore.memos);

// ユーザー名を取得
let userName = $derived(userStore.currentUser?.name || 'ユーザー');

// 現在のチャンネルのpendingドラフトメモを取得
let channelDraftMemos = $derived(
  draftMemoStore.draftMemos.filter((draft) => draft.channelId === channelId && draft.approvalStatus === 'pending'),
);

// ローカル状態
let isLoading = $state(false);
let error = $state<string | null>(null);
let listContainer: HTMLDivElement;
let isInitialLoad = $state(true);

// 無限スクロール用の状態
let loadMoreButton = $state<HTMLElement | null>(null);
let intersectionObserver: IntersectionObserver;

// グローバルな選択状態を使用
let selectedMemoId = $derived(memoStore.selectedMemoId);

// キーボードイベントハンドラ
function handleKeyDown(event: KeyboardEvent) {
  // 入力フィールドにフォーカスがある場合はスキップ
  const activeElement = document.activeElement;
  if (
    activeElement && (
      activeElement.tagName === 'INPUT'
      || activeElement.tagName === 'TEXTAREA'
      || activeElement.getAttribute('contenteditable') === 'true'
    )
  ) {
    return;
  }

  // 「e」キーが押された場合、選択されたメモを編集モードにする
  if (event.key === 'e' && selectedMemoId) {
    event.preventDefault();
    const selectedMemo = memos.find((memo) => memo.id === selectedMemoId);
    if (selectedMemo && onEdit) {
      onEdit(selectedMemo);
    }
  }

  // 上下矢印キーでメモ選択
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();

    const visibleMemos = memos.filter((memo) => !memo.isHidden);
    if (visibleMemos.length === 0) return;

    let currentIndex = -1;
    if (selectedMemoId) {
      currentIndex = visibleMemos.findIndex((memo) => memo.id === selectedMemoId);
    }

    // 何も選択されていない場合の初期選択
    if (currentIndex === -1) {
      if (event.key === 'ArrowUp') {
        // 上矢印：最初のメモを選択
        memoStore.selectMemo(visibleMemos[0].id);
      } else {
        // 下矢印：最初のメモを選択
        memoStore.selectMemo(visibleMemos[0].id);
      }
    } else {
      if (event.key === 'ArrowUp') {
        // 上矢印：次のメモを選択（最後で止まる）
        const nextIndex = Math.min(currentIndex + 1, visibleMemos.length - 1);
        memoStore.selectMemo(visibleMemos[nextIndex].id);
      } else {
        // 下矢印：前のメモを選択（最初で止まる）
        const prevIndex = Math.max(currentIndex - 1, 0);
        memoStore.selectMemo(visibleMemos[prevIndex].id);
      }
    }
  }
}

// コンポーネントマウント時にキーボードイベントリスナーを追加
onMount(() => {
  if (browser) {
    document.addEventListener('keydown', handleKeyDown);

    // Intersection Observer の初期化
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && memoStore.hasMore && !memoStore.loadingMore && channelId) {
            memoStore.loadMoreMemos(channelId);
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '100px',
      },
    );

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (intersectionObserver) {
        intersectionObserver.disconnect();
      }
    };
  }
});

// メモを取得
async function loadMemos() {
  if (!browser || !channelId) return;

  try {
    isLoading = true;
    error = null;

    // メモストアからメモを読み込み
    await memoStore.loadMemosByChannel(channelId);
    // メモストアの状態を監視
    isLoading = false;
    isInitialLoad = false;

    // 初回読み込み時に一番下にスクロール
    if (autoScrollToBottom) {
      setTimeout(scrollToBottom, 100);
    }
  } catch (e) {
    error = e instanceof Error ? e.message : '不明なエラーが発生しました';
    console.error('メモ読み込みエラー:', e);
    isLoading = false;
  }
}

// メモを削除した時の処理
function handleDelete() {
  // メモが削除されても特に何もする必要なし
  // (memoStoreが状態を管理するため)
}

// メモをクリックした時の処理
function handleMemoClick(memo: Memo) {
  // 選択状態を反転させない - 常に選択する
  memoStore.selectMemo(memo.id);
}

// メモの編集モードに切り替える
function handleEdit(memo: Memo) {
  if (onEdit) {
    onEdit(memo);
  }
  // ReMemomo初期化
}

// ReMemo作成モードに切り替える
function handleReMemo(memo: Memo) {
  if (onReMemo) {
    // 親コンポーネントに通知
    onReMemo(memo);
  }
  // ReMemomo設定
  editingMemo = null;
}

// 特定のメモにジャンプ
function handleJumpToMemo(memoId: string) {
  if (memoId) {
    console.log('MemoList: メモへのジャンプを処理', memoId);
    // 親コンポーネントのジャンプ関数があれば呼び出す
    if (onJumpToMemo) {
      onJumpToMemo(memoId);
    }
  }
}

// リストの一番下にスクロール
function scrollToBottom() {
  if (listContainer) {
    listContainer.scrollTop = listContainer.scrollHeight;
  }
}

function clearError() {
  error = null;
}

// MemoList の空白部分をクリックした時の処理
function handleListClick(event: MouseEvent) {
  // クリックされた要素がMemoItemまたはその子要素でない場合、選択を解除
  const target = event.target as HTMLElement;
  const memoItem = target.closest('[data-memo-id]');
  if (!memoItem) {
    memoStore.selectMemo(null);
  }
}

// キーボードイベントハンドラー（アクセシビリティ対応）
function handleListKeyDown(event: KeyboardEvent) {
  // Escキーが押された場合、選択を解除
  if (event.key === 'Escape') {
    event.preventDefault();
    memoStore.selectMemo(null);
  }
}

// チャンネルIDが変わった時にメモを再読み込み
$effect(() => {
  if (channelId) {
    loadMemos();
  }

  // 編集モードやReMemoモードをリセット
  editingMemo = null;
  // ReMemomo終了
});

// ボタンが表示されたらObserverに登録
$effect(() => {
  if (intersectionObserver && loadMoreButton) {
    intersectionObserver.observe(loadMoreButton);
  } else if (intersectionObserver) {
    intersectionObserver.disconnect();
  }
});
</script>

<div class="flex flex-col h-full overflow-hidden">
  {#if error}
    <div
      class="flex justify-between items-center px-4 py-3 mb-3 mx-3 rounded-lg shadow-md z-10 bg-red-50 dark:bg-red-900 dark:bg-opacity-20 text-red-800 dark:text-red-200"
      role="alert"
    >
      <p>{error}</p>
      <button onclick={clearError} class="ml-4 font-bold text-xl focus:outline-none hover:text-red-900 dark:hover:text-red-300">
        ×
      </button>
    </div>
  {/if}

  <div
    class="flex-1 overflow-y-auto p-4 flex flex-col-reverse space-y-reverse"
    bind:this={listContainer}
    onclick={handleListClick}
    onkeydown={handleListKeyDown}
    role="listbox"
    tabindex="0"
  >
    {#if isLoading && memos.length === 0 && channelDraftMemos.length === 0}
      <div class="flex flex-col items-center justify-center py-16 text-center mt-8">
        <div class="mb-4 relative w-12 h-12">
          <svg class="animate-spin absolute w-full h-full text-blue-500 dark:text-blue-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"></circle>
            <path
              class="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            >
            </path>
          </svg>
        </div>
        <p class="text-base font-medium text-gray-700 dark:text-gray-300">
          メモを読み込み中...
        </p>
      </div>
    {:else if memos.length === 0 && channelDraftMemos.length === 0}
      <div class="flex flex-col items-center justify-center py-16 text-center">
        <div class="mb-6 bg-opacity-10 p-6 rounded-full bg-gray-100 dark:bg-gray-700">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.5"
            stroke="currentColor"
            class="w-16 h-16 text-gray-400 dark:text-gray-500"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m6.75 12H9m1.5-12H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
            />
          </svg>
        </div>
        <p class="text-xl font-medium mb-1 text-gray-700 dark:text-gray-300">
          このチャンネルにはまだメモがありません
        </p>
        <p class="text-base max-w-sm mx-auto text-gray-500 dark:text-gray-400">
          最初のメモを作成しましょう
        </p>
      </div>
    {:else}
      <!-- pending状態のドラフトメモを表示 -->
      {#each channelDraftMemos as draftMemo (draftMemo.id)}
        <div class="transition-all duration-200">
          <DraftMemo
            {draftMemo}
            onApprove={() => loadMemos()}
            onReject={() => {}}
          />
        </div>
      {/each}

      {#each memos as memo (memo.id)}
        {#if !memo.isHidden}
          <div class="transition-all duration-200" class:animate-fade-in={!isInitialLoad}>
            <div class="overflow-hidden">
              <MemoItem
                memo={memo}
                userName={userName}
                isSelected={selectedMemoId === memo.id}
                isEditing={editingMemo && editingMemo.id === memo.id}
                onEdit={handleEdit}
                onReMemo={handleReMemo}
                onDelete={handleDelete}
                onClick={handleMemoClick}
                onJumpToMemo={handleJumpToMemo}
              />
            </div>
          </div>
        {/if}
      {/each}

      <!-- もっと読み込むボタン（無限スクロール対応） -->
      {#if memoStore.hasMore && memos.length > 0}
        <div class="mt-6 mb-2 flex justify-center">
          <button
            bind:this={loadMoreButton}
            onclick={() => memoStore.loadMoreMemos(channelId)}
            disabled={memoStore.loadingMore}
            class="px-3 py-1.5 text-xs text-gray-500 dark:text-gray-400 bg-transparent border border-gray-200 dark:border-gray-700 rounded-md hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 transition-colors duration-200"
          >
            {#if memoStore.loadingMore}
              <div class="w-3 h-3 border border-gray-400 border-t-transparent rounded-full animate-spin"></div>
              読み込み中...
            {:else}
              <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
              </svg>
              もっと読み込む
            {/if}
          </button>
        </div>
      {/if}
    {/if}
  </div>
</div>

<style>
/* フェードインアニメーション用のクラス */
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in {
  animation: fadeIn 0.3s ease-out;
}
</style>
