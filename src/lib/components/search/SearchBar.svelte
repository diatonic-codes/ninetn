<script lang="ts">
// 検索バーコンポーネント
// 検索クエリの入力と送信を処理するコンポーネント
import { browser } from '$app/environment';

// プロパティ定義
let {
  value = '',
  placeholder = 'メモを検索...',
  onSearch,
  onClear,
  autofocus = false,
} = $props<{
  value?: string;
  placeholder?: string;
  onSearch?: (query: string) => void;
  onClear?: () => void;
  autofocus?: boolean;
}>();

// ローカル状態
let searchInput: HTMLInputElement;

// コンポーネントがマウントされた後に実行
$effect(() => {
  if (browser && autofocus && searchInput) {
    setTimeout(() => searchInput.focus(), 0);
  }
});

// フォーム送信イベントハンドラ
function handleSubmit(e: Event) {
  e.preventDefault();
  if (value.trim() && onSearch) {
    onSearch(value.trim());
  }
}

// 検索クリアイベントハンドラ
function handleClear() {
  value = '';
  if (onClear) {
    onClear();
  }
  if (searchInput) {
    searchInput.focus();
  }
}

// 入力イベントハンドラ
function handleInput() {
  // 入力が空になったら、クリア関数を呼び出す
  if (value === '' && onClear) {
    onClear();
  }
}

// キーダウンイベントハンドラ
function handleKeyDown(event: KeyboardEvent) {
  // Escキーで検索をクリア
  if (event.key === 'Escape') {
    handleClear();
    event.preventDefault();
  }
}
</script>

<form
  class="relative w-full"
  onsubmit={handleSubmit}
>
  <div class="relative">
    <!-- 検索アイコン -->
    <div class="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-gray-500 dark:text-gray-400">
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
        <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
      </svg>
    </div>

    <!-- 検索入力フィールド -->
    <input
      type="search"
      bind:this={searchInput}
      bind:value={value}
      oninput={handleInput}
      onkeydown={handleKeyDown}
      class="
        block w-full p-2.5 pl-10 pr-10 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600
        rounded-lg text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400
        focus:ring-primary-500 focus:border-primary-500 dark:focus:ring-primary-500 dark:focus:border-primary-500
      "
      placeholder={placeholder}
      autocomplete="off"
    />

    <!-- クリアボタン（検索文字がある場合のみ表示） -->
    {#if value}
      <button
        type="button"
        class="
          absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 dark:text-gray-400
          hover:text-gray-800 dark:hover:text-gray-200
        "
        onclick={handleClear}
        aria-label="検索をクリア"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    {/if}
  </div>

  <!-- 非表示の送信ボタン（Enter キーで検索できるようにするため） -->
  <button type="submit" class="hidden">検索</button>
</form>

<style>
/* 検索フィールドの clear ボタンを非表示にする（独自のクリアボタンを使用するため） */
input[type="search"]::-webkit-search-cancel-button {
  -webkit-appearance: none;
  appearance: none;
  display: none;
}
</style>
