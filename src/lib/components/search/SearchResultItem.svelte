<script lang="ts">
// 検索結果項目コンポーネント
// 検索結果の各メモ項目を表示する
import type { Memo } from '@prisma/client';
import { formatRelativeTime } from '$lib/utils/date-formatter';
import { channelStore } from '$lib/stores/channel.svelte';

// プロパティ定義
let {
  memo,
  query = '',
  onClick,
  highlightMatches = true,
} = $props<{
  memo: Memo;
  query?: string;
  onClick?: (memo: Memo) => void;
  highlightMatches?: boolean;
}>();

// ローカル状態
let created = $derived(formatRelativeTime(memo.createdAt));
let channelName = $state('');
let truncatedContent = $derived(truncateContent(memo.content, 150));
let highlightedContent = $derived(
  highlightMatches && query ? highlightMatchingText(truncatedContent, query) : truncatedContent,
);

// 内容をトリミングする関数
function truncateContent(content: string, maxLength: number): string {
  if (content.length <= maxLength) return content;
  return content.substring(0, maxLength) + '...';
}

// マッチするテキストをハイライトする関数
function highlightMatchingText(text: string, searchQuery: string): string {
  if (!searchQuery.trim()) return text;

  // 検索語句をエスケープして正規表現に変換
  const escapedQuery = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escapedQuery})`, 'gi');

  // マッチする部分をハイライトタグで囲む（クラス名は変更しないこと）
  return text.replace(regex, '<mark class="highlight">$1</mark>');
}

// チャンネル名の取得
async function loadChannelName() {
  if (!memo?.channelId) {
    channelName = 'チャンネル';
    return;
  }

  try {
    // チャンネルストアから直接チャンネル名を取得
    const channel = channelStore.channels.find((ch) => ch.id === memo.channelId);

    if (channel) {
      channelName = channel.name;
    } else {
      // チャンネルが見つからない場合はAPIから取得を試みる
      // FIXME: fetchはstoreの中で使用すべき
      const response = await fetch(`/api/channels/${memo.channelId}`);
      if (response.ok) {
        const data = await response.json();
        channelName = data.channel?.name || 'チャンネル';
      } else {
        channelName = 'チャンネル';
      }
    }
  } catch (error) {
    console.error('チャンネル名の取得に失敗しました:', error);
    channelName = 'チャンネル';
  }
}

// コンポーネントの初期化時にチャンネル名を取得
$effect(() => {
  if (memo?.channelId) {
    loadChannelName();
  }
});

// 検索結果項目クリックハンドラ
function handleClick() {
  if (onClick) onClick(memo);
}
</script>

<div
  class="
    search-result-item p-3 mb-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer
    border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800
    transition-colors duration-150
  "
  onclick={handleClick}
  onkeydown={(e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  }}
  role="button"
  tabindex="0"
  aria-label="検索結果を選択"
>
  <div class="flex justify-between items-center mb-1">
    <!-- メモタイプとチャンネル -->
    <div class="flex items-center">
      <!-- メモタイプアイコン -->
      {#if memo.type === 'user'}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="w-4 h-4 mr-1 text-gray-500 dark:text-gray-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
        </svg>
      {:else if memo.type === 'assistant'}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="w-4 h-4 mr-1 text-purple-500 dark:text-purple-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
        </svg>
      {:else if memo.type === 'rememo'}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="w-4 h-4 mr-1 text-orange-500 dark:text-orange-400"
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
      {/if}

      <!-- チャンネル名 -->
      <span class="text-xs font-medium text-gray-500 dark:text-gray-400">
        {channelName}
      </span>
    </div>

    <!-- 作成日時 -->
    <span class="text-xs text-gray-400 dark:text-gray-500">{created}</span>
  </div>

  <!-- メモ内容 -->
  <div class="text-sm text-gray-700 dark:text-gray-300 mt-1">
    {@html highlightedContent}
  </div>
</div>

<style>
:global(.highlight) {
  background-color: rgba(255, 213, 86, 0.4);
  font-weight: 500;
  border-radius: 2px;
  padding: 0 1px;
}

:global(.dark) :global(.highlight) {
  background-color: rgba(255, 213, 86, 0.2);
}
</style>
