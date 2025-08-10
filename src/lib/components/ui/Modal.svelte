<script lang="ts">
import { onMount, onDestroy } from 'svelte';
import { browser } from '$app/environment';

// Props
let {
  isOpen,
  onClose,
  title,
  maxWidth = 'max-w-md',
  children,
  footer,
} = $props<{
  isOpen: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children?: import('svelte').Snippet;
  footer?: import('svelte').Snippet;
}>();

// ESCキーでモーダルを閉じる
function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && isOpen) {
    onClose();
  }
}

// モーダルが表示されている間はスクロールを無効にする
onMount(() => {
  if (browser) {
    document.addEventListener('keydown', handleKeydown);
    if (isOpen) {
      document.body.classList.add('overflow-hidden');
    }
  }
});

// モーダルが閉じられたらスクロールを有効に戻す
onDestroy(() => {
  if (browser) {
    document.removeEventListener('keydown', handleKeydown);
    document.body.classList.remove('overflow-hidden');
  }
});

// モーダルの表示状態が変更されたらスクロールの状態も変更する
$effect(() => {
  if (browser) {
    if (isOpen) {
      document.body.classList.add('overflow-hidden');
    } else {
      document.body.classList.remove('overflow-hidden');
    }
  }
});

// モーダル外のオーバーレイをクリックするとモーダルを閉じる
function handleOverlayClick(event: MouseEvent) {
  if (event.target === event.currentTarget) {
    onClose();
  }
}
</script>

{#if isOpen}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
    onclick={handleOverlayClick}
    onkeydown={(e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }}
    role="dialog"
    tabindex="-1"
    aria-modal="true"
    aria-labelledby="modal-title"
  >
    <div class="relative w-full {maxWidth} p-6 rounded-lg shadow-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white">
      <!-- ヘッダー部分 -->
      <div class="flex items-center justify-between mb-4">
        <h3 id="modal-title" class="text-lg font-medium">{title}</h3>
        <button
          type="button"
          class="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
          onclick={onClose}
          aria-label="閉じる"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- コンテンツ部分 -->
      <div>
        {@render children?.()}
      </div>

      <!-- フッター部分（オプション） -->
      {#if footer}
        <div class="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          {@render footer()}
        </div>
      {/if}
    </div>
  </div>
{/if}
