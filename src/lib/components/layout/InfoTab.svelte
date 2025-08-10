<script lang="ts">
import type { Memo, Attachment } from '@prisma/client';
import { memoStore } from '$lib/stores/memo.svelte';
import { SvelteSet } from 'svelte/reactivity';

// 拡張されたアタッチメント型
interface EnrichedAttachment extends Attachment {
  extractedText?: string | null;
  hasThumbnail?: boolean;
  thumbnailPath?: string | null;
}

// プロパティ定義
let {
  selectedMemo = null,
} = $props<{
  selectedMemo?: Memo | null;
}>();

// 状態管理
let attachments = $state<EnrichedAttachment[]>([]);
let originalMemo = $state<Memo | null>(null);
let relatedMemos = $state<Memo[]>([]);
let isLoadingAttachments = $state(false);
let isLoadingRelated = $state(false);
let expandedAttachments = new SvelteSet<string>();

// selectedMemoが変更されたときにデータを取得
$effect(() => {
  if (selectedMemo) {
    loadMemoDetails(selectedMemo);
  } else {
    // メモが選択されていない場合はクリア
    attachments = [];
    originalMemo = null;
    relatedMemos = [];
  }
});

/**
 * メモの詳細情報を読み込む
 */
async function loadMemoDetails(memo: Memo) {
  // アタッチメントを読み込む
  if (memo.hasAttachment) {
    await loadAttachments(memo.id);
  } else {
    attachments = [];
  }

  // ReMemoの場合、元メモを読み込む
  if (memo.isRememo && memo.originalId) {
    await loadOriginalMemo(memo.originalId);
  } else {
    originalMemo = null;
  }

  // このメモから派生したReMemoを読み込む
  await loadRelatedMemos(memo.id);
}

/**
 * アタッチメント一覧を取得
 */
async function loadAttachments(memoId: string) {
  isLoadingAttachments = true;
  try {
    const result = await memoStore.loadMemoAttachments(memoId);
    attachments = result;
  } catch (error) {
    console.error('アタッチメント取得エラー:', error);
    attachments = [];
  } finally {
    isLoadingAttachments = false;
  }
}

/**
 * 元メモを取得
 */
async function loadOriginalMemo(originalId: string) {
  try {
    const memo = await memoStore.fetchMemo(originalId);
    originalMemo = memo;
  } catch (error) {
    console.error('元メモ取得エラー:', error);
    originalMemo = null;
  }
}

/**
 * 関連メモ（このメモから派生したReMemo）を取得
 */
async function loadRelatedMemos(memoId: string) {
  isLoadingRelated = true;
  try {
    const result = await memoStore.loadRelatedMemos(memoId);
    relatedMemos = result;
  } catch (error) {
    console.error('関連メモ取得エラー:', error);
    relatedMemos = [];
  } finally {
    isLoadingRelated = false;
  }
}

/**
 * 日付をフォーマットする
 */
function formatDate(date: Date | string) {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return dateObj.toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * URLを開く
 */
function openUrl(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * ファイルサイズをフォーマットする
 */
function formatFileSize(bytes: number | null): string {
  if (!bytes) return '不明';

  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

/**
 * アタッチメントのテキスト展開/折りたたみを切り替える
 */
function toggleTextExpansion(attachmentId: string) {
  if (expandedAttachments.has(attachmentId)) {
    expandedAttachments.delete(attachmentId);
  } else {
    expandedAttachments.add(attachmentId);
  }
}

/**
 * mimeType に応じたアイコンを取得する
 */
function getFileTypeIcon(mimeType: string | null): { icon: string; color: string } {
  if (!mimeType) {
    return {
      icon:
        `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14,2 14,8 20,8"></polyline></svg>`,
      color: 'text-gray-500',
    };
  }

  const lowerType = mimeType.toLowerCase();

  // HTML/Web
  if (lowerType.includes('text/html') || lowerType.includes('application/xhtml')) {
    return {
      icon:
        `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M2 12h20"></path><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`,
      color: 'text-blue-500',
    };
  }

  // PDF
  if (lowerType.includes('application/pdf')) {
    return {
      icon:
        `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14,2 14,8 20,8"></polyline></svg>`,
      color: 'text-red-500',
    };
  }

  // 画像
  if (lowerType.includes('image/')) {
    return {
      icon:
        `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="9" cy="9" r="2"></circle><path d="M21 15l-3.086-3.086a2 2 0 0 0-2.828 0L6 21"></path></svg>`,
      color: 'text-green-500',
    };
  }

  // JSON, CSV, Markdown, テキスト (統一されたテキストアイコン)
  if (
    lowerType.includes('application/json')
    || lowerType.includes('text/')
  ) {
    return {
      icon:
        `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14,2 14,8 20,8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>`,
      color: 'text-gray-600',
    };
  }

  // デフォルト（バイナリファイル等）
  return {
    icon:
      `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14,2 14,8 20,8"></polyline></svg>`,
    color: 'text-gray-500',
  };
}
</script>

<div class="flex flex-col h-full bg-gray-50 dark:bg-gray-800">
  {#if selectedMemo}
    <div class="flex-1 overflow-y-auto p-4 space-y-6">
      <!-- メモ基本情報 -->
      <div class="bg-white dark:bg-gray-900 rounded-lg p-4 shadow-sm">
        <h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-3">
          メモ情報
        </h3>
        <dl class="space-y-2">
          <div class="flex justify-between">
            <dt class="text-sm text-gray-500 dark:text-gray-400">作成日時:</dt>
            <dd class="text-sm text-gray-900 dark:text-white">{formatDate(selectedMemo.createdAt)}</dd>
          </div>
          <div class="flex justify-between">
            <dt class="text-sm text-gray-500 dark:text-gray-400">タイプ:</dt>
            <dd class="text-sm text-gray-900 dark:text-white">
              <span class="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full text-xs">
                {selectedMemo.type}
              </span>
            </dd>
          </div>
          {#if selectedMemo.isRememo}
            <div class="flex justify-between">
              <dt class="text-sm text-gray-500 dark:text-gray-400">ReMemo:</dt>
              <dd class="text-sm text-green-600 dark:text-green-400">はい</dd>
            </div>
          {/if}
          {#if selectedMemo.hasAttachment}
            <div class="flex justify-between">
              <dt class="text-sm text-gray-500 dark:text-gray-400">アタッチメント:</dt>
              <dd class="text-sm text-blue-600 dark:text-blue-400">あり</dd>
            </div>
          {/if}
        </dl>
      </div>

      <!-- 元メモ情報（ReMemoの場合） -->
      {#if selectedMemo.isRememo && originalMemo}
        <div class="bg-white dark:bg-gray-900 rounded-lg p-4 shadow-sm">
          <h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-3">
            元メモ
          </h3>
          <div class="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
            <p class="text-sm text-gray-600 dark:text-gray-300 mb-2">
              {formatDate(originalMemo.createdAt)}
            </p>
            <p class="text-sm text-gray-900 dark:text-white line-clamp-3">
              {originalMemo.content}
            </p>
          </div>
        </div>
      {/if}

      <!-- アタッチメント一覧 -->
      {#if selectedMemo.hasAttachment}
        <div class="bg-white dark:bg-gray-900 rounded-lg p-4 shadow-sm">
          <h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-3">
            アタッチメント
          </h3>

          {#if isLoadingAttachments}
            <div class="flex items-center justify-center py-4">
              <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
              <span class="ml-2 text-sm text-gray-500 dark:text-gray-400">読み込み中...</span>
            </div>
          {:else if attachments.length === 0}
            <p class="text-sm text-gray-500 dark:text-gray-400">アタッチメントがありません</p>
          {:else}
            <div class="space-y-3">
              {#each attachments as attachment (attachment.id)}
                {@const fileIcon = getFileTypeIcon(attachment.mimeType)}
                <div class="border border-gray-200 dark:border-gray-700 rounded-lg p-3">
                  <!-- タイトル行（アイコン・リンクボタン付き） -->
                  <div class="flex items-start justify-between mb-2">
                    <div class="flex items-center flex-1 min-w-0">
                      <!-- ファイルタイプアイコン -->
                      <div class="flex-shrink-0 mr-2 {fileIcon.color}">
                        {@html fileIcon.icon}
                      </div>
                      <!-- タイトル -->
                      <h4 class="text-sm font-bold text-gray-900 dark:text-white leading-relaxed truncate">
                        {attachment.title || 'タイトルなし'}
                      </h4>
                    </div>
                    <!-- 外部リンクボタン -->
                    {#if attachment.source && attachment.type === 'web'}
                      <button
                        onclick={() => openUrl(attachment.source!)}
                        class="ml-2 flex-shrink-0 p-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                        title="リンクを開く"
                        aria-label="リンクを開く"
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
                          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                        </svg>
                      </button>
                    {/if}
                  </div>

                  <!-- 画像・サムネイル表示 -->
                  {#if attachment.mimeType && attachment.mimeType.toLowerCase().includes('image/')}
                    <!-- 画像ファイルの場合：実際の画像を表示 -->
                    <div class="mb-3">
                      <img
                        src="/api/attachments/{attachment.id}/content"
                        alt={attachment.title || '画像'}
                        class="max-w-full max-h-48 object-contain rounded border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800"
                        loading="lazy"
                        onerror={(e) => {
                          const target = e.target as HTMLImageElement;
                          if (target) {
                            target.style.display = 'none';
                            const nextElement = target.nextElementSibling as HTMLElement;
                            if (nextElement) {
                              nextElement.style.display = 'block';
                            }
                          }
                        }}
                      />
                      <!-- エラー時のフォールバック表示 -->
                      <div class="hidden p-4 bg-gray-100 dark:bg-gray-700 rounded border border-gray-200 dark:border-gray-600 text-center">
                        <div class="text-gray-500 dark:text-gray-400">
                          <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            class="mx-auto mb-2"
                          >
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                            <circle cx="9" cy="9" r="2"></circle>
                            <path d="M21 15l-3.086-3.086a2 2 0 0 0-2.828 0L6 21"></path>
                          </svg>
                          <p class="text-xs">画像を読み込めません</p>
                        </div>
                      </div>
                    </div>
                  {:else if attachment.hasThumbnail}
                    <!-- 非画像ファイルでサムネイルがある場合 -->
                    <div class="mb-3">
                      <img
                        src="/api/attachments/{attachment.id}/thumbnail"
                        alt="サムネイル"
                        class="max-w-full max-h-32 object-contain rounded border border-gray-200 dark:border-gray-600"
                        loading="lazy"
                      />
                    </div>
                  {/if}

                  <!-- テキスト内容表示 -->
                  {#if attachment.extractedText}
                    <div class="mb-3">
                      <div class="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 rounded p-2">
                        {#if expandedAttachments.has(attachment.id)}
                          <!-- 全文表示 -->
                          <p class="text-xs leading-relaxed">{attachment.extractedText}</p>
                          <button
                            onclick={() => toggleTextExpansion(attachment.id)}
                            class="mt-2 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 text-xs underline"
                          >
                            折りたたむ
                          </button>
                        {:else}
                          <!-- 冒頭のみ表示 -->
                          <p class="text-xs leading-relaxed">
                            {attachment.extractedText.slice(0, 200)}
                            {#if attachment.extractedText.length > 200}...{/if}
                          </p>
                          {#if attachment.extractedText.length > 200}
                            <button
                              onclick={() => toggleTextExpansion(attachment.id)}
                              class="mt-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 text-xs underline"
                            >
                              続きを読む
                            </button>
                          {/if}
                        {/if}
                      </div>
                    </div>
                  {/if}

                  <!-- メタ情報 -->
                  <div class="flex items-center space-x-4 text-xs text-gray-400 dark:text-gray-200">
                    <span class="px-2 py-1 bg-teal-100 dark:bg-teal-800 rounded-full">
                      {attachment.type}
                    </span>
                    {#if attachment.size}
                      <span>{formatFileSize(attachment.size)}</span>
                    {/if}
                  </div>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {/if}

      <!-- 関連メモ（派生ReMemo） -->
      {#if relatedMemos.length > 0}
        <div class="bg-white dark:bg-gray-900 rounded-lg p-4 shadow-sm">
          <h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-3">
            関連メモ ({relatedMemos.length}件)
          </h3>

          {#if isLoadingRelated}
            <div class="flex items-center justify-center py-4">
              <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
              <span class="ml-2 text-sm text-gray-500 dark:text-gray-400">読み込み中...</span>
            </div>
          {:else}
            <div class="space-y-3">
              {#each relatedMemos as relatedMemo (relatedMemo.id)}
                <div class="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                  <p class="text-xs text-gray-500 dark:text-gray-400 mb-1">
                    {formatDate(relatedMemo.createdAt)}
                  </p>
                  <p class="text-sm text-gray-900 dark:text-white line-clamp-3">
                    {relatedMemo.content}
                  </p>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
    </div>
  {:else}
    <!-- メモが選択されていない場合 -->
    <div class="flex-1 flex items-center justify-center">
      <div class="text-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="48"
          height="48"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="mx-auto text-gray-400 dark:text-gray-500 mb-3"
        >
          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path>
          <polyline points="14,2 14,8 20,8"></polyline>
        </svg>
        <p class="text-gray-500 dark:text-gray-400 text-sm">
          メモを選択して詳細情報を表示
        </p>
      </div>
    </div>
  {/if}
</div>

<style>
.line-clamp-3 {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
