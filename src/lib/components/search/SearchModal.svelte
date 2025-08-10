<script lang="ts">
// 検索モーダルコンポーネント
// 検索バーと検索結果を表示するためのモーダルウィンドウ
import { userStore } from '$lib/stores/user.svelte';
import { memoStore } from '$lib/stores/memo.svelte';
import SearchBar from './SearchBar.svelte';
import SearchResultItem from './SearchResultItem.svelte';
import Modal from '../ui/Modal.svelte';
import type { Memo } from '@prisma/client';

// プロパティ定義
let {
  isOpen = false,
  onClose,
  onSelectResult,
} = $props<{
  isOpen?: boolean;
  onClose?: () => void;
  onSelectResult?: (memo: Memo) => void;
}>();

// ローカル状態
let searchQuery = $state('');
let isSearching = $derived(memoStore.isSearching);
let searchResults = $derived(memoStore.searchResults);
let error = $state<string | null>(null);
let userId = $derived<string | null>(userStore.currentUser?.id || null);

// 検索クエリが変更されたときの処理
$effect(() => {
  if (isOpen && searchQuery.trim().length > 1) {
    performSearch();
  }
});

// 検索の実行
async function performSearch() {
  if (!userId) {
    error = 'ユーザーが認証されていません';
    return;
  }

  try {
    error = null;
    await memoStore.searchMemos(userId, searchQuery);
  } catch (e) {
    error = e instanceof Error ? e.message : '検索中にエラーが発生しました';
    console.error('検索エラー:', e);
  }
}

// 検索結果のクリア
function clearSearch() {
  searchQuery = '';
  memoStore.clearSearch();
  error = null;
}

// 検索結果の選択
function handleSelectResult(memo: Memo) {
  if (onSelectResult) {
    onSelectResult(memo);
  }
  if (onClose) {
    onClose();
  }
}

// モーダルが閉じられた時の処理
function handleClose() {
  if (onClose) {
    onClose();
  }
}

// モーダルの開閉状態が変更された時の処理
$effect(() => {
  if (isOpen) {
    // モーダルが開かれた時、検索結果は維持するが検索中状態はリセットする
    memoStore.isSearching = false;
  } else {
    // モーダルが閉じられた時に検索状態をリセット（オプション）
    // clearSearch(); // すべての検索状態をクリアする場合はコメントを外す
  }
});
</script>

<Modal {isOpen} onClose={handleClose} title="メモを検索" maxWidth="max-w-3xl">
  <!-- 検索バー -->
  <div class="mb-4 border-b border-gray-200 dark:border-gray-700 pb-4">
    <SearchBar
      value={searchQuery}
      onSearch={(query) => searchQuery = query}
      onClear={clearSearch}
      autofocus={true}
      placeholder="キーワードを入力して検索..."
    />
  </div>

  <!-- 検索結果 -->
  <div class="overflow-y-auto" style="max-height: 60vh">
    {#if error}
      <div class="bg-red-100 dark:bg-red-900 dark:bg-opacity-20 text-red-700 dark:text-red-300 p-3 rounded-lg mb-4">
        {error}
      </div>
    {/if}

    {#if isSearching}
      <div class="flex justify-center items-center p-8">
        <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    {:else if searchResults.length > 0}
      <div class="search-results">
        <div class="text-sm text-gray-500 dark:text-gray-400 mb-3">
          {searchResults.length}件の結果が見つかりました
        </div>

        {#each searchResults as result (result.id)}
          <SearchResultItem
            memo={result}
            query={searchQuery}
            onClick={handleSelectResult}
            highlightMatches={true}
          />
        {/each}
      </div>
    {:else if searchQuery.trim()}
      <div class="flex flex-col items-center justify-center p-8 text-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          class="w-12 h-12 text-gray-400 dark:text-gray-500 mb-3"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m6.75 12l-3-3m0 0l-3 3m3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
          />
        </svg>
        <p class="text-gray-500 dark:text-gray-400">
          '{searchQuery}' に一致する結果が見つかりませんでした
        </p>
      </div>
    {:else}
      <div class="flex flex-col items-center justify-center p-8 text-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          class="w-12 h-12 text-gray-400 dark:text-gray-500 mb-3"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
        </svg>
        <p class="text-gray-500 dark:text-gray-400">
          キーワードを入力して検索してください
        </p>
      </div>
    {/if}
  </div>

  {#snippet footer()}
    <div class="flex justify-between items-center w-full">
      <div class="text-xs text-gray-500 dark:text-gray-400">
        チャンネル内のメモを検索できます
      </div>
      <button
        onclick={handleClose}
        class="
          px-4 py-2 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600
          text-gray-700 dark:text-gray-200 rounded-md focus:outline-none
        "
      >
        閉じる
      </button>
    </div>
  {/snippet}
</Modal>
