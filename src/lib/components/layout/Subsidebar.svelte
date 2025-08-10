<script lang="ts">
import AssistantTab from '$lib/components/assistant/AssistantTab.svelte';
import InfoTab from './InfoTab.svelte';
import { settingsStore } from '$lib/stores/settings.svelte';
import { browser } from '$app/environment';
import type { Memo } from '@prisma/client';

// プロパティ定義
let {
  isOpen = false,
  isMobile = false,
  channelId = '',
  selectedMemo = null,
  onClose,
  onMessageSaved,
} = $props<{
  isOpen?: boolean;
  isMobile?: boolean;
  channelId?: string;
  selectedMemo?: Memo | null;
  onClose?: () => void;
  onMessageSaved?: (content: string) => void;
}>();

// タブ状態 - localStorageから復元
const getStoredActiveTab = (): string => {
  if (!browser) return 'assistant';
  return localStorage.getItem('ninetn-subsidebar-active-tab') || 'assistant';
};

let activeTab = $state(getStoredActiveTab());

// リサイズ関連の状態
let isResizing = $state(false);
let startX = $state(0);
let startWidth = $state(0);

// 最小・最大幅の定数
const MIN_WIDTH = 200;
const MAX_WIDTH = 600;

// 設定ストアから幅を取得
let sidebarWidth = $derived(settingsStore.settings.appearance.subSidebarWidth);

// サイドバー閉じる関数
function closeSidebar() {
  if (onClose) onClose();
}

// タブ切り替え
function switchTab(tab: string) {
  activeTab = tab;

  // localStorageに保存
  if (browser) {
    localStorage.setItem('ninetn-subsidebar-active-tab', tab);
  }
}

// リサイズ開始
function startResize(e: MouseEvent) {
  if (isMobile) return;

  isResizing = true;
  startX = e.clientX;
  startWidth = sidebarWidth;

  // ユーザー選択を無効にする
  document.body.style.userSelect = 'none';
  document.body.style.cursor = 'col-resize';

  // グローバルマウスイベントリスナーを追加
  document.addEventListener('mousemove', handleResize);
  document.addEventListener('mouseup', stopResize);

  e.preventDefault();
}

// リサイズ中
function handleResize(e: MouseEvent) {
  if (!isResizing) return;

  // 左方向のドラッグなので、startXから引く
  const deltaX = startX - e.clientX;
  const newWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, startWidth + deltaX));

  // 設定ストア経由で幅を更新
  settingsStore.updateSetting('appearance.subSidebarWidth', newWidth);
}

// リサイズ終了
function stopResize() {
  isResizing = false;

  // スタイルを元に戻す
  document.body.style.userSelect = '';
  document.body.style.cursor = '';

  // イベントリスナーを削除
  document.removeEventListener('mousemove', handleResize);
  document.removeEventListener('mouseup', stopResize);
}
</script>

<aside
  class="
    flex h-full bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700
    {isMobile ? 'fixed inset-y-0 right-0 z-40 shadow-lg transition-all duration-300 ease-in-out transform' : 'relative'}
    {isOpen && isMobile ? 'translate-x-0' : ''}
    {!isOpen && isMobile ? 'translate-x-full' : ''}
    {isOpen ? '' : 'w-0'}
  "
  style={`width: ${isOpen ? sidebarWidth + 'px' : '0'}`}
>
  <!-- リサイズハンドル -->
  {#if isOpen && !isMobile}
    <div
      class="w-1 bg-transparent hover:bg-blue-300 dark:hover:bg-blue-600 cursor-col-resize transition-colors duration-200 relative group"
      onmousedown={startResize}
      aria-hidden="true"
    >
      <!-- 視覚的なインジケーター -->
      <div class="absolute inset-y-0 left-0 w-1 bg-gray-300 dark:bg-gray-600 opacity-0 group-hover:opacity-100 transition-opacity duration-200"></div>
    </div>
  {/if}

  <!-- メインコンテンツ -->
  <div class="flex flex-col flex-1 overflow-hidden">
    {#if isOpen}
      <!-- タブヘッダー -->
      <div class="flex border-b border-gray-200 dark:border-gray-700">
        <button
          type="button"
          onclick={() => switchTab('info')}
          class="
            flex-1 px-4 py-3 text-sm font-medium border-b-2 transition-colors {
            activeTab === 'info'
            ? 'border-blue-500 text-blue-600 dark:text-blue-400'
            : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }
          "
        >
          情報
        </button>
        <button
          type="button"
          onclick={() => switchTab('assistant')}
          class="
            flex-1 px-4 py-3 text-sm font-medium border-b-2 transition-colors {
            activeTab === 'assistant'
            ? 'border-blue-500 text-blue-600 dark:text-blue-400'
            : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }
          "
        >
          アシスタント
        </button>
        <button
          type="button"
          onclick={closeSidebar}
          class="px-3 py-3 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
          aria-label="サイドバーを閉じる"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <!-- タブコンテンツ -->
      <div class="flex-1 overflow-hidden">
        {#if activeTab === 'info'}
          <InfoTab {selectedMemo} />
        {:else if activeTab === 'assistant'}
          <AssistantTab {channelId} {onMessageSaved} />
        {/if}
      </div>
    {/if}
  </div>
</aside>

{#if isMobile && isOpen}
  <div
    class="fixed inset-0 bg-black/50 backdrop-blur-sm z-30"
    onclick={closeSidebar}
    onkeydown={(e) => e.key === 'Escape' && closeSidebar()}
    role="button"
    tabindex="0"
    aria-label="サイドバーを閉じる"
  >
  </div>
{/if}
