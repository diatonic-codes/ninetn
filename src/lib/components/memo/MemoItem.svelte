<script lang="ts">
// メモ表示コンポーネント
// 単一のメモを表示するためのコンポーネント
import { memoStore } from '$lib/stores/memo.svelte';
import { dragDropStore } from '$lib/stores/drag-drop.svelte';
import { formatDate } from '$lib/utils/date-formatter';
import { onMount } from 'svelte';
import MarkdownRenderer from './MarkdownRenderer.svelte';
import type { Memo } from '@prisma/client';

// プロパティ定義
let {
  memo, // メモデータ
  userName = 'ユーザー', // ユーザー名
  showActions = true, // アクションボタンを表示するか
  isSelected = false, // 選択状態か
  enableEdit = true, // 編集可能にするか
  isEditing = false, // 編集中かどうか
  onEdit,
  onReMemo,
  onDelete,
  onClick,
  onJumpToMemo,
} = $props<{
  memo: Memo;
  userName?: string;
  showActions?: boolean;
  isSelected?: boolean;
  enableEdit?: boolean;
  isEditing?: boolean;
  onEdit?: (memo: Memo) => void;
  onReMemo?: (memo: Memo) => void;
  onDelete?: (memo: Memo) => void;
  onClick?: (memo: Memo) => void;
  onJumpToMemo?: (memoId: string) => void;
}>();

// ローカル状態
let showActionMenu = $state(false);
let isDeleting = $state(false);
let confirmDelete = $state(false);
let showCopyToast = $state(false);
let copyType = $state<'content' | 'id'>('content'); // コピータイプを追跡
let isDragging = $state(false); // ドラッグ中かどうか

// 元メモで、ReMemo済みの場合は折りたたむ
// Arrays not defined in API responseがnull/undefinedの可能性があるためチェック
// eslint-disable-next-line svelte/prefer-writable-derived
let isCollapsed = $state(false);

// rememosが存在し、長さが0より大きいかをチェック
let hasReMemo = $derived.by(() => Array.isArray(memo.rememos) && memo.rememos.length > 0);

// フォールド状態を初期化
onMount(() => {
  if (hasReMemo) {
    isCollapsed = true;
  }
});

$effect(() => {
  // メモの内容が変更された場合、折りたたみ状態をリセット
  isCollapsed = hasReMemo;
});

// メモタイプに応じたスタイルを設定
function getMemoTypeColor() {
  // // ReMemo(isRememo=true)の場合の特別スタイル
  // if (memo.isRememo) {
  //   return {
  //     accent: 'border-orange-400 dark:border-orange-500',
  //     bg: 'bg-orange-50 dark:bg-orange-900/70 dark:bg-opacity-10',
  //   };
  // }

  // 通常のメモタイプによるスタイル
  switch (memo.type) {
    case 'user':
      return {
        accent: 'border-gray-400 dark:border-gray-600',
        bg: 'bg-white dark:bg-gray-800',
        icon: 'text-indigo-500 dark:text-indigo-400',
      };
    case 'assistant':
      return {
        accent: 'border-gray-400 dark:border-gray-600',
        bg: 'bg-white dark:bg-gray-800',
        icon: 'text-teal-500 dark:text-teal-400',
        // accent: 'border-blue-400 dark:border-blue-500',
        // bg: 'bg-blue-50 dark:bg-blue-900 dark:bg-opacity-10',
      };
    case 'api':
      return {
        accent: 'border-gray-400 dark:border-gray-600',
        bg: 'bg-white dark:bg-gray-800',
        // accent: 'border-green-400 dark:border-green-600',
        // bg: 'bg-green-50 dark:bg-green-900 dark:bg-opacity-10',
      };
    default:
      return {
        accent: 'border-gray-400 dark:border-gray-600',
        bg: 'bg-white dark:bg-gray-800',
      };
  }
}

// メモタイプに応じたアイコンを返す
function getMemoTypeIcon() {
  switch (memo.type) {
    case 'user':
      return {
        svg:
          `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>`,
        label: userName,
      };
    case 'assistant':
      return {
        svg:
          `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="11" width="18" height="10" rx="2"></rect>
            <circle cx="12" cy="5" r="2"></circle>
            <path d="M12 7v4"></path>
            <line x1="8" y1="16" x2="8" y2="16"></line>
            <line x1="16" y1="16" x2="16" y2="16"></line>
          </svg>`,
        label: 'アシスタント',
      };
    default:
      return {
        svg:
          `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="16" y1="13" x2="8" y2="13"></line>
            <line x1="16" y1="17" x2="8" y2="17"></line>
            <polyline points="10 9 9 9 8 9"></polyline>
          </svg>`,
        label: 'メモ',
      };
  }
}

// メモの編集を開始
function handleEdit(e: Event) {
  e.stopPropagation();
  showActionMenu = false;
  if (onEdit) onEdit(memo);
}

// ReMemo作成を開始
function handleReMemo(e: Event) {
  e.stopPropagation();
  showActionMenu = false;
  if (onReMemo) onReMemo(memo);
}

// メモ削除の確認
function handleDeleteClick(e: Event) {
  e.stopPropagation();
  showActionMenu = false;
  confirmDelete = true;
}

// メモ削除のキャンセル
function cancelDelete(e: Event) {
  e.stopPropagation();
  confirmDelete = false;
}

// メモ削除の実行
async function confirmDeleteMemo(e: Event) {
  e.stopPropagation();
  try {
    isDeleting = true;
    const success = await memoStore.deleteMemo(memo.id);
    if (success && onDelete) {
      onDelete(memo);
    }
  } catch (error) {
    console.error('メモ削除エラー:', error);
  } finally {
    isDeleting = false;
    confirmDelete = false;
  }
}

// クリップボードコピーの共通処理
async function copyToClipboard(text: string, type: 'content' | 'id') {
  try {
    await navigator.clipboard.writeText(text);
    copyType = type;
    showCopyToast = true;
    // 2秒後にトーストを非表示
    setTimeout(() => {
      showCopyToast = false;
    }, 2000);
  } catch (error) {
    console.error(`${type === 'content' ? 'メモ内容' : 'ID'}のクリップボードへのコピーに失敗しました:`, error);
    // フォールバック: テキストエリアを使った古い方法
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      copyType = type;
      showCopyToast = true;
      // 2秒後にトーストを非表示
      setTimeout(() => {
        showCopyToast = false;
      }, 2000);
    } catch (fallbackError) {
      console.error(`${type === 'content' ? 'メモ内容' : 'ID'}のフォールバックコピーも失敗しました:`, fallbackError);
    }
  }
}

// メモ内容をクリップボードにコピー
async function handleCopy(e: Event) {
  e.stopPropagation();
  showActionMenu = false;
  await copyToClipboard(memo.content, 'content');
}

// メモIDをクリップボードにコピー
async function handleCopyId(e: Event) {
  e.stopPropagation();
  showActionMenu = false;
  await copyToClipboard(memo.id, 'id');
}

// アクションメニューの外側をクリックした時に閉じる
function handleClickOutside(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (!target.closest('.action-menu') && !target.closest('.action-button')) {
    showActionMenu = false;
  }
}

// アクションメニューの表示状態を切り替え
function toggleActionMenu(e: Event) {
  e.stopPropagation();
  showActionMenu = !showActionMenu;

  if (showActionMenu) {
    // メニューを開いたらドキュメント全体にクリックイベントリスナーを追加
    setTimeout(() => {
      document.addEventListener('click', handleClickOutside);
    }, 0);
  } else {
    // メニューを閉じたらイベントリスナーを削除
    document.removeEventListener('click', handleClickOutside);
  }
}

// 折りたたみ状態の切り替え
function toggleCollapse(e: Event) {
  e.stopPropagation();
  isCollapsed = !isCollapsed;
}

// 他のメモへジャンプ
function handleJumpToMemo(memoId: string, e: Event) {
  e.stopPropagation();
  console.log('MemoItem: ジャンプリクエスト', memoId);
  if (onJumpToMemo) {
    onJumpToMemo(memoId);
  } else {
    console.warn('MemoItem: onJumpToMemo関数が設定されていません');
  }
}

// シークレット状態をトグル
async function toggleSecret(e: Event) {
  e.stopPropagation();
  try {
    const newIsSecret = !memo.isSecret;
    await memoStore.updateMemo(memo.id, { isSecret: newIsSecret });
    // メモのisSecretフラグを更新（リアクティブ更新）
    memo.isSecret = newIsSecret;
  } catch (error) {
    console.error('シークレット状態の更新エラー:', error);
  }
}

// コンポーネントがアンマウントされたときにイベントリスナーを削除
onMount(() => {
  return () => {
    document.removeEventListener('click', handleClickOutside);
  };
});

function handleClick() {
  if (onClick) onClick(memo);
}

// キーボードイベントハンドラ
function handleKeyDown(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    handleClick();
  }
}

// 選択状態に応じたクラスを生成する関数
function getSelectedClasses() {
  if (isSelected) {
    return 'border-2 border-blue-400 dark:border-blue-500 bg-blue-50 dark:bg-blue-900/20';
  }
  return 'border-2 border-transparent';
}

// 編集中状態に応じたクラスを生成する関数
function getEditingClasses() {
  if (isEditing) {
    return 'bg-pink-100 dark:bg-pink-900';
  }
  return '';
}

// シャドウクラスを生成する関数
function getShadowClasses() {
  return 'shadow-sm dark:shadow';
}

// 編集状態のBG色を取得する関数
function getEditingBgClass() {
  if (isEditing) {
    return 'bg-pink-200 dark:bg-pink-900/10';
  }
  // ReMemo済みの元メモの場合はグレー背景を適用
  if (hasReMemo) {
    return 'bg-gray-300 dark:bg-gray-800/20';
  }
  return getMemoTypeColor().bg;
}

// ReMemo関連のクラスを取得
function getReMemoClasses() {
  if (hasReMemo) {
    return 'bg-gray-300 dark:bg-inherit';
    // return 'border-orange-300 dark:border-orange-900';
  }
  return '';
}

// ドラッグ開始時の処理
function handleDragStart(e: DragEvent) {
  if (!e.dataTransfer) return;

  isDragging = true;

  // dragDropStore にドラッグ情報を設定
  dragDropStore.setDraggedItem('memo', memo);

  // ブラウザのドラッグイベント連鎖に必要な最低限のデータ設定
  e.dataTransfer.setData('text/plain', memo.id);

  // ドラッグエフェクトを設定
  e.dataTransfer.effectAllowed = 'move';

  // カスタムドラッグゴーストを作成
  createDragGhost(e);
}

// カスタムドラッグゴーストを作成
function createDragGhost(e: DragEvent) {
  const dragGhost = document.createElement('div');
  const memoPreview = memo.content.slice(0, 30) + (memo.content.length > 30 ? '...' : '');

  dragGhost.innerHTML = `
      <div style="
        display: flex;
        align-items: center;
        padding: 8px 12px;
        background: white;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        font-size: 14px;
        max-width: 200px;
        gap: 8px;
        white-space: nowrap;
        overflow: hidden;
      ">
        <div style="
          width: 16px;
          height: 16px;
          flex-shrink: 0;
          color: ${memo.type === 'user' ? '#6366f1' : memo.type === 'assistant' ? '#14b8a6' : '#6b7280'};
        ">
          ${getMemoTypeIcon().svg}
        </div>
        <span style="
          overflow: hidden;
          text-overflow: ellipsis;
          color: #374151;
        ">${memoPreview}</span>
      </div>
    `;

  // ドラッグゴーストを画面外に一時的に配置
  dragGhost.style.position = 'absolute';
  dragGhost.style.top = '-1000px';
  dragGhost.style.left = '-1000px';
  dragGhost.style.pointerEvents = 'none';

  document.body.appendChild(dragGhost);

  // ドラッグイメージを設定
  if (e.dataTransfer) {
    e.dataTransfer.setDragImage(dragGhost, 10, 10);
  }

  // 少し遅延してから要素を削除
  setTimeout(() => {
    if (document.body.contains(dragGhost)) {
      document.body.removeChild(dragGhost);
    }
  }, 0);
}

// ドラッグ終了時の処理
function handleDragEnd() {
  isDragging = false;
  dragDropStore.clearDraggedItem();
}

// アクションメニューの位置を計算
function calculateMenuPosition() {
  if (typeof document === 'undefined') {
    return { top: 'auto', left: 'auto' };
  }

  const button = document.activeElement?.closest('.action-button');
  if (!button) {
    return { top: 'auto', left: 'auto' };
  }

  const rect = button.getBoundingClientRect();
  return {
    top: `${rect.bottom}px`,
    left: `${Math.max(5, rect.left - 120)}px`,
  };
}
</script>

<div
  onclick={handleClick}
  onkeydown={handleKeyDown}
  tabindex="0"
  role="button"
  class="relative transition-all duration-200 mb-3 group overflow-hidden focus:outline-none {getSelectedClasses()} {getShadowClasses()} {getEditingClasses()} {getReMemoClasses()} {isDragging ? 'opacity-30' : ''}"
  data-memo-id={`memo-${memo.id}`}
>
  <!-- メモコンテンツ -->
  <div class="pl-3 {getEditingBgClass()}">
    <!-- ドラッグハンドル（absolute配置） -->
    <div
      class="absolute left-1 cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-400 transition-colors opacity-0 group-hover:opacity-100"
      style="top: 28px; transform: translateY(-50%)"
      draggable="true"
      ondragstart={handleDragStart}
      ondragend={handleDragEnd}
      title="メモをドラッグして移動"
      role="button"
      tabindex="0"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="w-4 h-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="9" cy="12" r="1"></circle>
        <circle cx="9" cy="5" r="1"></circle>
        <circle cx="9" cy="19" r="1"></circle>
        <circle cx="15" cy="12" r="1"></circle>
        <circle cx="15" cy="5" r="1"></circle>
        <circle cx="15" cy="19" r="1"></circle>
      </svg>
    </div>

    <!-- メモヘッダー（元の状態に戻す） -->
    <div class="flex items-center px-3 py-3">
      <div class="flex-shrink-0 mr-3 {getMemoTypeColor().icon}">
        {@html getMemoTypeIcon().svg}
      </div>

      <div class="flex items-center space-x-3 flex-1">
        <span class="font-medium text-sm text-gray-700 dark:text-gray-300">
          {getMemoTypeIcon().label}
        </span>
        <span class="text-xs text-gray-500 dark:text-gray-400">
          {formatDate(memo.createdAt)}
        </span>

        <!-- isRememoの場合にReMemoバッジを表示 -->
        {#if memo.isRememo}
          <span class="flex items-center px-2 py-0.5 text-xs font-medium bg-orange-100 dark:bg-orange-800 text-orange-700 dark:text-orange-300 rounded-full">
            ReMemo
          </span>
        {/if}

        <!-- ReMemo済みの表示 -->
        {#if hasReMemo}
          <span class="flex items-center px-2 py-0.5 text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full">
            ReMemo済み
          </span>
          <button
            onclick={toggleCollapse}
            class="text-sm text-gray-600 dark:text-gray-400 hover:underline focus:outline-none"
          >
            {isCollapsed ? '表示' : '折りたたむ'}
          </button>
        {/if}

        <!-- シークレットアイコン（バッジの右隣） -->
        {#if showActions}
          <button
            onclick={toggleSecret}
            class="secret-button p-1 rounded-full transition-colors hover:bg-gray-100 dark:hover:bg-gray-700 {memo.isSecret ? 'text-green-600 dark:text-green-400' : 'text-gray-300 dark:text-gray-600'}"
            aria-label="シークレット設定"
            title={memo.isSecret ? 'シークレット解除' : 'シークレット設定'}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              <circle cx="12" cy="16" r="1"></circle>
              <path d="M12 17v2"></path>
            </svg>
          </button>
        {/if}
      </div>

      <!-- アクションボタン -->
      {#if !hasReMemo && showActions}
        <div class="relative flex-shrink-0">
          <button
            onclick={toggleActionMenu}
            class="action-button p-1.5 rounded-full transition-colors opacity-0 group-hover:opacity-100 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 {showActionMenu ? 'opacity-100' : ''}"
            aria-label="メモアクション"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="1"></circle>
              <circle cx="19" cy="12" r="1"></circle>
              <circle cx="5" cy="12" r="1"></circle>
            </svg>
          </button>

          <!-- アクションメニュー -->
          {#if showActionMenu}
            <div
              class="action-menu fixed border rounded-lg shadow-lg z-50 w-48 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700"
              style={`top: ${calculateMenuPosition().top}; left: ${calculateMenuPosition().left}`}
            >
              {#if enableEdit}
                <button
                  onclick={handleEdit}
                  class="flex items-center w-full px-4 py-2.5 text-left text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="w-4 h-4 mr-3"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                  </svg>
                  編集
                </button>
              {/if}

              <button
                onclick={handleReMemo}
                class="flex items-center w-full px-4 py-2.5 text-left text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="w-4 h-4 mr-3"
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
                ReMemo作成
              </button>

              <button
                onclick={handleCopy}
                class="flex items-center w-full px-4 py-2.5 text-left text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="w-4 h-4 mr-3"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
                メモをコピー
              </button>

              <button
                onclick={handleCopyId}
                class="flex items-center w-full px-4 py-2.5 text-left text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="w-4 h-4 mr-3"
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
                IDをコピー
              </button>

              <button
                onclick={handleDeleteClick}
                class="flex items-center w-full px-4 py-2.5 text-left text-sm border-t transition-colors border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 text-red-600 dark:text-red-400"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="w-4 h-4 mr-3"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  <line x1="10" y1="11" x2="10" y2="17"></line>
                  <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
                削除
              </button>
            </div>
          {/if}
        </div>
      {/if}
    </div>

    <!-- メモ内容（ReMemo済みの場合は折りたたみ可能） -->
    {#if !hasReMemo || !isCollapsed}
      <div class="px-3 pb-3 text-memo text-gray-900 dark:text-gray-100" draggable="false" style="user-select: text">
        <MarkdownRenderer markdown={memo.content} />
      </div>
    {/if}

    <!-- 元メモへのリンク（ReMemoの場合） -->
    {#if memo.isRememo && !isCollapsed && memo.originalId}
      <div class="flex items-center px-3 py-2 text-xs bg-opacity-50 rounded-b-lg text-gray-600 dark:text-gray-400">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="w-3 h-3 mr-2"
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
        元メモ:
        <button
          onclick={(e) => handleJumpToMemo(memo.originalId, e)}
          class="ml-1 hover:underline text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
        >
          #{memo.originalId}
        </button>
      </div>
    {/if}

    <!-- 派生メモへのリンク（ReMemo済みの場合） -->
    {#if hasReMemo && !isCollapsed && memo.rememos && memo.rememos.length > 0}
      <div class="flex items-center px-3 py-2 text-xs rounded-b-lg text-gray-600 dark:text-gray-400">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="w-3 h-3 mr-2"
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
        ReMemo先:
        {#each memo.rememos as rememo (rememo.id)}
          <button
            onclick={(e) => handleJumpToMemo(rememo.id, e)}
            class="ml-1 hover:underline text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
          >
            #{rememo.id}
          </button>
        {/each}
      </div>
    {/if}
  </div>
</div>

<!-- 削除確認ダイアログ -->
{#if confirmDelete}
  <div
    class="fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm z-50"
    role="dialog"
    aria-modal="true"
    tabindex="-1"
    onclick={(e) => {
      e.stopPropagation();
      cancelDelete(e);
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') cancelDelete(e);
    }}
  >
    <div class="w-full max-w-md p-6 rounded-xl shadow-xl bg-white dark:bg-gray-800" role="document">
      <h3 class="text-lg font-medium mb-2 text-gray-900 dark:text-gray-100">
        メモを削除しますか？
      </h3>

      <p class="mb-4 text-gray-600 dark:text-gray-300">
        この操作は元に戻せません。
      </p>

      <div class="flex justify-end space-x-3">
        <button
          onclick={cancelDelete}
          class="px-4 py-2 rounded transition-colors bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300"
        >
          キャンセル
        </button>

        <button
          onclick={confirmDeleteMemo}
          disabled={isDeleting}
          class="px-4 py-2 rounded flex items-center justify-center min-w-[5rem] transition-colors text-white bg-red-600 dark:bg-red-700 hover:bg-red-700 dark:hover:bg-red-800 {isDeleting ? 'opacity-70 cursor-not-allowed' : ''}"
        >
          {#if isDeleting}
            <svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path
                class="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              >
              </path>
            </svg>
            削除中...
          {:else}
            削除する
          {/if}
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- コピー成功トーストメッセージ -->
{#if showCopyToast}
  <div class="fixed top-4 right-4 z-50 transform transition-all duration-300 ease-in-out">
    <div class="bg-green-500 dark:bg-green-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center space-x-2">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      <span class="text-sm font-medium">
        {copyType === 'content' ? 'メモをクリップボードにコピーしました' : 'IDをクリップボードにコピーしました'}
      </span>
    </div>
  </div>
{/if}
