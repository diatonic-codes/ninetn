<script lang="ts">
import { onMount } from 'svelte';
import { userStore } from '$lib/stores/user.svelte';
import { settingsStore } from '$lib/stores/settings.svelte';
import ThemeToggle from '../ui/ThemeToggle.svelte';
import FolderList from '../folder/FolderList.svelte';
import CreateChannelModal from '../channel/CreateChannelModal.svelte';
import EditChannelModal from '../channel/EditChannelModal.svelte';
import CreateFolderModal from '../folder/CreateFolderModal.svelte';
import EditFolderModal from '../folder/EditFolderModal.svelte';
import SearchModal from '../search/SearchModal.svelte';
import type { Channel, Folder, Memo } from '@prisma/client';
import { goto } from '$app/navigation';

// ユーザー関連の状態
let userId = $state<string | null>(null);
let isLoadingUser = $state(true);

// リサイズ関連の状態
let isResizing = $state(false);
let startX = $state(0);
let startWidth = $state(0);

// 最小・最大幅の定数
const MIN_WIDTH = 200;
const MAX_WIDTH = 400;

// 設定ストアから幅を取得
let sidebarWidth = $derived(settingsStore.settings.appearance.navigationSidebarWidth);

// モーダル状態
let showCreateChannelModal = $state(false);
let showCreateFolderModal = $state(false);
let showSearchModal = $state(false);
let channelToEdit = $state<Channel | null>(null);
let folderToEdit = $state<Folder | null>(null);

// プロップス定義
let {
  isOpen = true,
  isMobile = false,
  onClose,
  onMemoSelect,
} = $props<{
  isOpen?: boolean;
  isMobile?: boolean;
  onClose?: () => void;
  onMemoSelect?: (memo: Memo) => void;
}>();

// コンポーネントマウント時にデフォルトユーザーを読み込む
onMount(async () => {
  try {
    const user = await userStore.loadCurrentUser();
    if (user) {
      userId = user.id;
    }
  } finally {
    isLoadingUser = false;
  }
});

// サイドバー閉じる関数
function closeSidebar() {
  if (onClose) onClose();
}

// チャンネル関連
function handleCreateChannelClick() {
  showCreateChannelModal = true;
}

function handleCreateChannelModalClose() {
  showCreateChannelModal = false;
}

function handleEditChannelModalClose() {
  channelToEdit = null;
}

function handleEditChannel(channel: Channel) {
  channelToEdit = channel;
}

// フォルダ関連
function handleCreateFolderClick() {
  showCreateFolderModal = true;
}

function handleCreateFolderModalClose() {
  showCreateFolderModal = false;
}

function handleEditFolderModalClose() {
  folderToEdit = null;
}

function handleEditFolder(folder: Folder) {
  folderToEdit = folder;
}

// 設定ページに遷移
function handleSettingsClick() {
  goto('/settings');
  // モバイル表示の場合はサイドバーを閉じる
  if (isMobile && onClose) {
    onClose();
  }
}

// 検索関連
function handleSearchClick() {
  showSearchModal = true;
}

function handleSearchModalClose() {
  showSearchModal = false;
}

function handleSearchResultSelect(memo: Memo) {
  // 検索結果のメモがクリックされた時の処理
  if (onMemoSelect) {
    onMemoSelect(memo);
  }

  // モバイル表示の場合はサイドバーを閉じる
  if (isMobile && onClose) {
    onClose();
  }

  // 検索モーダルを閉じる
  showSearchModal = false;
}

// 外部から検索モーダルを開くためのメソッド
export function openSearchModal() {
  showSearchModal = true;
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

  // 右方向のドラッグなので、clientXからstartXを引く
  const deltaX = e.clientX - startX;
  const newWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, startWidth + deltaX));

  // 設定ストア経由で幅を更新
  settingsStore.updateSetting('appearance.navigationSidebarWidth', newWidth);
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
    flex h-full border-r bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white
    {isMobile ? 'fixed inset-y-0 left-0 z-40 shadow-lg transition-all duration-300 ease-in-out transform' : 'relative'}
    {isOpen && isMobile ? 'translate-x-0' : ''}
    {!isOpen && isMobile ? '-translate-x-full' : ''}
    {isOpen ? '' : 'w-0'}
  "
  style={`width: ${isOpen ? sidebarWidth + 'px' : '0'}`}
>
  <!-- メインコンテンツ -->
  <div class="flex flex-col flex-1 h-full overflow-hidden">
    <!-- ヘッダー -->
    <div class="flex items-center justify-between p-4 h-16 border-b border-gray-200 dark:border-gray-700">
      <!-- アプリロゴ -->
      <div class="font-bold text-xl">
        <span class="text-blue-600 dark:text-blue-400">Nine</span><span>tn</span>
      </div>

      {#if isMobile}
        <button
          type="button"
          class="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800"
          onclick={closeSidebar}
          aria-label="サイドバーを閉じる"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      {/if}
    </div>

    <!-- セクションヘッダー -->
    <div class="flex items-center justify-between p-4 pt-2 pb-2 border-b border-gray-200 dark:border-gray-700">
      <h2 class="text-sm font-semibold text-gray-800 dark:text-gray-300">
        チャンネル
      </h2>

      <!-- 作成ボタンコンテナ -->
      <div class="flex items-center gap-1">
        <!-- 新規フォルダ作成ボタン -->
        <button
          class="p-1 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded relative"
          onclick={handleCreateFolderClick}
          aria-label="新規フォルダを作成"
          title="新規フォルダを作成"
        >
          <!-- フォルダアイコン -->
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M3.75 9.776c.112-.017.227-.026.344-.026h15.812c.117 0 .232.009.344.026m-16.5 0a2.25 2.25 0 00-1.883 2.542l.857 6a2.25 2.25 0 002.227 1.932H19.05a2.25 2.25 0 002.227-1.932l.857-6a2.25 2.25 0 00-1.883-2.542m-16.5 0V6A2.25 2.25 0 016 3.75h3.879a1.5 1.5 0 011.06.44l2.122 2.12a1.5 1.5 0 001.06.44H18A2.25 2.25 0 0120.25 9v.776"
            />
          </svg>
          <!-- 小さなプラスアイコンをオーバーレイ -->
          <div class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="4"
              stroke="currentColor"
              class="w-2 h-2 text-gray-700 dark:text-gray-300"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </div>
        </button>

        <!-- 新規チャンネル作成ボタン -->
        <button
          class="p-1 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded relative"
          onclick={handleCreateChannelClick}
          aria-label="新規チャンネルを作成"
          title="新規チャンネルを作成"
        >
          <!-- 本のアイコン -->
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
            />
          </svg>
          <!-- 小さなプラスアイコンをオーバーレイ -->
          <div class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="4"
              stroke="currentColor"
              class="w-2 h-2 text-gray-700 dark:text-gray-300"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </div>
        </button>
      </div>
    </div>

    <!-- コンテンツエリア -->
    <div class="flex-1 p-4 space-y-6 overflow-y-auto">
      {#if isLoadingUser}
        <div class="flex items-center justify-center py-4 text-sm text-gray-500">
          <svg class="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path
              class="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            >
            </path>
          </svg>
          読み込み中...
        </div>
      {:else if userId}
        <!-- フォルダとチャンネルの階層構造 -->
        <FolderList
          userId={userId}
          onEdit={handleEditFolder}
          onEditChannel={handleEditChannel}
        />
      {:else}
        <div class="py-4 text-sm text-center text-red-500">
          ユーザー情報の読み込みに失敗しました
        </div>
      {/if}
    </div>

    <!-- フッター -->
    <div class="p-4 border-t border-gray-200 dark:border-gray-700">
      <!-- セッティングと検索ボタン -->
      <div class="flex justify-between">
        <button
          type="button"
          class="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
          aria-label="設定"
          onclick={handleSettingsClick}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z"
            />
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>

        <button
          type="button"
          class="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
          aria-label="検索"
          onclick={handleSearchClick}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
        </button>

        <ThemeToggle />
      </div>
    </div>
  </div>

  <!-- リサイズハンドル -->
  {#if isOpen && !isMobile}
    <div
      class="w-1 bg-transparent hover:bg-blue-300 dark:hover:bg-blue-600 cursor-col-resize transition-colors duration-200 relative group"
      onmousedown={startResize}
      aria-hidden="true"
    >
      <!-- 視覚的なインジケーター -->
      <div class="absolute inset-y-0 right-0 w-1 bg-gray-300 dark:bg-gray-600 opacity-0 group-hover:opacity-100 transition-opacity duration-200"></div>
    </div>
  {/if}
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

<!-- モーダル -->
{#if userId}
  <CreateChannelModal
    isOpen={showCreateChannelModal}
    onClose={handleCreateChannelModalClose}
  />

  <CreateFolderModal
    isOpen={showCreateFolderModal}
    onClose={handleCreateFolderModalClose}
  />

  <!-- 検索モーダル -->
  <SearchModal
    isOpen={showSearchModal}
    onClose={handleSearchModalClose}
    onSelectResult={handleSearchResultSelect}
  />
{/if}

<EditChannelModal
  isOpen={!!channelToEdit}
  onClose={handleEditChannelModalClose}
  channel={channelToEdit}
/>

<EditFolderModal
  isOpen={!!folderToEdit}
  onClose={handleEditFolderModalClose}
  folder={folderToEdit}
/>
