<script lang="ts">
import { tick } from 'svelte';
import { userStore } from '$lib/stores/user.svelte';
import { memoStore } from '$lib/stores/memo.svelte';
import MemoList from '$lib/components/memo/MemoList.svelte';
import MemoInput from '$lib/components/memo/MemoInput.svelte';
import type { Memo } from '@prisma/client';

// プロップス定義
let {
  channelId = '',
  channelName = '一般',
  onToggleContextSidebar,
} = $props<{
  channelId?: string;
  channelName?: string;
  onToggleContextSidebar?: () => void;
}>();

// メモの数と選択されたメモ
let memoCount = $derived<number>(memoStore.memoCount);
let selectedMemo = $derived<Memo | null>(memoStore.selectedMemo);

// 編集中のメモとReMemo元のメモ
let editingMemo = $state<Memo | null>(null);
let reMemoOriginal = $state<Memo | null>(null);

// ユーザー情報
let userId = $derived<string | null>(userStore.currentUser?.id || null);

// メモ数の警告しきい値
const MEMO_COUNT_WARNING_THRESHOLD = 200;

// 検索結果から選択されたメモが変更された場合、そのメモにスクロール
$effect(() => {
  if (selectedMemo) {
    scrollToMemo(selectedMemo.id, true);
  }
});

// 新しいメモが作成された時のイベントハンドラ
async function handleMemoSubmit(memo: Memo, keepEditing: boolean = false) {
  console.log('New memo created:', memo.id);
  await tick();

  // レンダリング完了を確実に待ってからスクロール
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      scrollToMemo(memo.id);
    });
  });

  if (keepEditing) {
    // 編集モードを維持する場合、作成されたメモを編集対象に設定
    editingMemo = memo;
  }
}

// メモ編集のハンドラ
async function handleMemoEdit(memo: Memo) {
  editingMemo = memo;
  reMemoOriginal = null; // 編集モードになったらReMemoモードはキャンセル
  await tick();
  scrollToMemo(memo.id);
}

// ReMemo作成のハンドラ
async function handleReMemo(memo: Memo) {
  reMemoOriginal = memo;
  editingMemo = null; // ReMemoモードになったら編集モードはキャンセル
  await tick();
  scrollToMemo(memo.id);
}

// メモ更新のハンドラ
async function handleMemoUpdate(memo: Memo) {
  console.log('Memo updated:', memo.id);
  await tick();
  scrollToMemo(memo.id);
}

// メモ編集やReMemoキャンセルのハンドラ
function handleMemoEditCancel() {
  editingMemo = null;
  reMemoOriginal = null;
}

// メモ間のジャンプ処理
function handleJumpToMemo(memoId: string) {
  console.log('MainContent: メモへのジャンプリクエスト', memoId);
  // 直接スクロール機能を使用
  scrollToMemo(memoId, true);
}

// トグルサイドバーイベント用関数
function toggleSidebar() {
  const event = new CustomEvent('toggle-sidebar');
  window.dispatchEvent(event);
}

// トグルコンテキストサイドバー関数
function toggleContextSidebar() {
  if (onToggleContextSidebar) {
    onToggleContextSidebar();
  } else {
    // 後方互換性のため、イベントディスパッチも維持
    const event = new CustomEvent('toggle-context-sidebar');
    window.dispatchEvent(event);
  }
}

// 指定したIDのメモまでスクロール
function scrollToMemo(memoId: string, highlight: boolean = false) {
  const memoElement = document.querySelector(`[data-memo-id="memo-${memoId}"]`) as HTMLElement;
  if (!memoElement) return;

  // スクロールコンテナを動的に取得
  const listContainer = memoElement.closest('[role="listbox"]')
    || memoElement.closest('.overflow-y-auto') as HTMLElement;
  if (!listContainer) return;

  const offset = 10;

  // 実際の表示位置を取得（flex-col-reverseでも正確）
  const memoRect = memoElement.getBoundingClientRect();
  const containerRect = listContainer.getBoundingClientRect();

  const visibleTop = containerRect.top + offset;
  const visibleBottom = containerRect.bottom - offset;
  const containerHeight = containerRect.height - (offset * 2);
  const memoHeight = memoRect.height;

  let scrollDelta = 0;

  if (memoRect.top < visibleTop) {
    // 上側に隠れている → topを表示
    scrollDelta = memoRect.top - visibleTop;
  } else if (memoRect.bottom > visibleBottom) {
    // 下側に隠れている場合の処理
    if (memoHeight > containerHeight) {
      // メモが表示領域より大きい場合 → topを優先表示
      scrollDelta = memoRect.top - visibleTop;
    } else {
      // メモが表示領域に収まる場合 → bottomを表示
      scrollDelta = memoRect.bottom - visibleBottom;
    }
  }

  if (scrollDelta !== 0) {
    listContainer.scrollBy({
      top: scrollDelta,
      behavior: 'smooth',
    });
  }

  // highlight=trueの場合のみハイライト効果を適用
  if (highlight) {
    memoElement.classList.add('highlight-memo');
    setTimeout(() => {
      memoElement.classList.remove('highlight-memo');
    }, 2000);
  }
}
</script>

<div class="flex flex-col h-full w-full border-r bg-gray-200 dark:bg-gray-900 border-gray-200 dark:border-gray-700">
  <!-- ヘッダー -->
  <header class="flex items-center justify-between h-16 px-6 border-b shadow-sm bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 shadow-gray-100 dark:shadow-gray-900 text-gray-900 dark:text-white">
    <div class="flex items-center gap-2">
      <!-- モバイル表示用のメニューボタン -->
      <button
        type="button"
        class="p-2 mr-2 block md:hidden rounded-full bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600"
        aria-label="メニューを開く"
        onclick={toggleSidebar}
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-6 h-6">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
        </svg>
      </button>

      <!-- チャンネル名 -->
      <div class="font-semibold text-lg flex items-center">
        <span class="mr-2 text-blue-600">
          #
        </span>
        <span>{channelName}</span>
        {#if channelId}
          <div class="flex items-center ml-4 text-sm {memoCount > MEMO_COUNT_WARNING_THRESHOLD ? 'text-orange-600 dark:text-orange-400' : 'text-gray-500 dark:text-gray-400'}">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4 mr-1">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
              />
            </svg>
            <span
              class="relative"
              title={memoCount > MEMO_COUNT_WARNING_THRESHOLD
              ? 'メモの数が多くなっています。AIの性能を維持するため、新しいチャンネルの作成を検討してください。'
              : ''}
            >
              {memoCount}
            </span>
          </div>
        {/if}
      </div>
    </div>

    <!-- ヘッダー右側アクション -->
    <div class="flex items-center gap-2">
      <button
        type="button"
        class="p-2 rounded-full bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 hover:text-blue-600 dark:hover:text-blue-400"
        aria-label="サイドバーを表示"
        onclick={toggleContextSidebar}
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-6 h-6">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"
          />
        </svg>
      </button>
    </div>
  </header>

  <!-- メモタイムライン -->
  <div class="flex-1 overflow-hidden flex flex-col" id="memo-list-container">
    {#if channelId}
      <!-- メモリスト表示 -->
      <MemoList
        channelId={channelId || undefined}
        autoScrollToBottom={true}
        editingMemo={editingMemo}
        onEdit={handleMemoEdit}
        onReMemo={handleReMemo}
        onJumpToMemo={handleJumpToMemo}
      />
    {:else}
      <!-- チャンネルが選択されていない場合のメッセージ -->
      <div class="flex-1 flex items-center justify-center p-6 text-center">
        <div class="text-gray-500 dark:text-gray-400">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.5"
            stroke="currentColor"
            class="w-16 h-16 mx-auto mb-4 opacity-50"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155"
            />
          </svg>
          <h2 class="text-xl font-semibold mb-2">チャンネルを選択してください</h2>
          <p>左側のサイドバーからチャンネルを選択すると、メモが表示されます</p>
        </div>
      </div>
    {/if}
  </div>

  <!-- 入力エリア -->
  {#if channelId && userId}
    <div class="border-t bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
      <MemoInput
        channelId={channelId}
        userId={userId}
        placeholder={editingMemo ? 'メモを編集...' : reMemoOriginal ? 'ReMemoを作成...' : 'メモを入力...'}
        memoToEdit={editingMemo}
        originalMemo={reMemoOriginal}
        onSubmit={handleMemoSubmit}
        onUpdate={handleMemoUpdate}
        onCancel={handleMemoEditCancel}
      />
    </div>
  {/if}
</div>

<style>
/* 選択されたメモの強調表示用スタイル */
:global(.highlight-memo) {
  animation: pulse 2s ease-in-out;
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.5);
  z-index: 10;
  position: relative;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.7);
    background-color: rgba(59, 130, 246, 0.1);
  }
  70% {
    box-shadow: 0 0 0 6px rgba(59, 130, 246, 0);
    background-color: rgba(59, 130, 246, 0.05);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(59, 130, 246, 0);
    background-color: transparent;
  }
}
</style>
