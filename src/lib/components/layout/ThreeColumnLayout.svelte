<script lang="ts">
import { onMount } from 'svelte';
import { browser } from '$app/environment';
import { theme } from '$lib/stores/theme.svelte';
import { channelStore } from '$lib/stores/channel.svelte';
import { memoStore } from '$lib/stores/memo.svelte';
import { settingsStore } from '$lib/stores/settings.svelte';
import NavigationSidebar from './NavigationSidebar.svelte';
import MainContent from './MainContent.svelte';
import Subsidebar from './Subsidebar.svelte';
import type { Memo } from '@prisma/client';

// レスポンシブ状態
let isMobile = $state(false);
let sidebarOpen = $state(true);
let subSidebarVisible = $state(settingsStore.settings.appearance.subSidebarVisible);

// アクティブチャンネル情報
let activeChannelId = $derived<string | null>(channelStore.activeChannelId);
let activeChannelName = $derived.by<string>(() => {
  if (activeChannelId) {
    const channel = channelStore.channels.find((ch) => ch.id === activeChannelId);
    if (channel) {
      return channel.name;
    }
  }
  return '';
});

// 選択されたメモ（memoStoreから取得）
let selectedMemo = $derived<Memo | null>(memoStore.selectedMemo);

// メディアクエリ
let mobileMediaQuery: MediaQueryList;

// サイドバーの開閉
function toggleSidebar() {
  sidebarOpen = !sidebarOpen;
}

// コンテキストサイドバーの開閉
function toggleContextSidebar() {
  subSidebarVisible = !subSidebarVisible;
  // 状態を設定ストアに保存
  settingsStore.updateSetting('appearance.subSidebarVisible', subSidebarVisible);
}

// サイドバーを閉じる
function closeSidebar() {
  if (isMobile) {
    sidebarOpen = false;
  }
}

// コンテキストサイドバーを閉じる
function closeContextSidebar() {
  subSidebarVisible = false;
  // 状態を設定ストアに保存
  settingsStore.updateSetting('appearance.subSidebarVisible', false);
}

// 検索結果のメモを選択した時の処理
function handleMemoSelect(memo: Memo) {
  selectedMemo = memo;

  // メモのチャンネルがアクティブチャンネルと異なる場合、チャンネルを切り替える
  if (memo.channelId !== activeChannelId) {
    channelStore.setActiveChannel(memo.channelId);
  }
}

// NavigationSidebarのref
let navigationSidebarRef = $state<any>(null);

// キーボードショートカットの処理
function handleKeyDown(event: KeyboardEvent) {
  // Cmd+F (Mac) または Ctrl+F (Windows/Linux) で検索モーダルを開く
  if ((event.metaKey || event.ctrlKey) && event.key === 'f') {
    event.preventDefault();
    // NavigationSidebarの検索モーダルを開く
    navigationSidebarRef?.openSearchModal();
  }
}

// ウィンドウサイズの変更を検知
function handleResize() {
  if (browser) {
    isMobile = window.innerWidth < 768; // md breakpoint

    // モバイルでない場合はサイドバーを開く
    if (!isMobile) {
      sidebarOpen = true;
    }
  }
}

// イベントリスナーの設定
onMount(() => {
  if (browser) {
    // テーマ初期化
    theme.initialize();

    // 初期サイズを確認
    handleResize();

    // リサイズイベント
    window.addEventListener('resize', handleResize);

    // カスタムイベント
    window.addEventListener('toggle-sidebar', toggleSidebar);
    window.addEventListener('toggle-context-sidebar', toggleContextSidebar);

    // キーボードイベント
    window.addEventListener('keydown', handleKeyDown);

    // メディアクエリ
    mobileMediaQuery = window.matchMedia('(max-width: 767px)');
    mobileMediaQuery.addEventListener('change', handleResize);

    // クリーンアップ
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('toggle-sidebar', toggleSidebar);
      window.removeEventListener('toggle-context-sidebar', toggleContextSidebar);
      window.removeEventListener('keydown', handleKeyDown);
      mobileMediaQuery?.removeEventListener('change', handleResize);
    };
  }
});
</script>

<div class="flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white">
  <!-- ナビゲーションサイドバー -->
  <NavigationSidebar
    bind:this={navigationSidebarRef}
    isOpen={sidebarOpen}
    isMobile={isMobile}
    onClose={closeSidebar}
    onMemoSelect={handleMemoSelect}
  />

  <!-- メインコンテンツ -->
  <div class="flex-1 flex overflow-hidden">
    <MainContent
      channelId={activeChannelId || ''}
      channelName={activeChannelName}
      onToggleContextSidebar={toggleContextSidebar}
    />
  </div>

  <!-- サブサイドバー（AIアシスタント・情報タブ） -->
  {#if subSidebarVisible}
    <Subsidebar
      isOpen={subSidebarVisible}
      isMobile={isMobile}
      channelId={activeChannelId || ''}
      selectedMemo={selectedMemo}
      onClose={closeContextSidebar}
      onMessageSaved={(content) => {
        // AIアシスタントからのメッセージをメモとして保存
        console.log('AIメッセージをメモとして保存:', content);
      }}
    />
  {/if}
</div>
