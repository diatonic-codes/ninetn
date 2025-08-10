<script lang="ts">
import { folderStore } from '$lib/stores/folder.svelte';
import type { Folder } from '@prisma/client';
import Modal from '../ui/Modal.svelte';

// Props
let { isOpen, onClose } = $props<{
  isOpen: boolean;
  onClose: (created: boolean) => void;
}>();

let availableFolders = $derived<Folder[]>(folderStore.folders);

// フォーム状態
let folderName = $state('');
let parentFolderId = $state<string | null>(null);
let submitting = $state(false);
let error = $state<string | null>(null);

// フォルダ作成処理
async function handleCreateFolder() {
  if (!folderName.trim()) {
    error = 'フォルダ名を入力してください';
    return;
  }

  submitting = true;
  error = null;

  try {
    // フォルダの作成
    const newFolder = await folderStore.createFolder({
      name: folderName.trim(),
      parentId: parentFolderId,
    });

    if (newFolder) {
      // 作成成功
      folderName = '';
      parentFolderId = null;
      onClose(true);
    } else {
      error = 'フォルダの作成に失敗しました';
    }
  } catch (err) {
    console.error('フォルダ作成エラー:', err);
    error = err instanceof Error ? err.message : '不明なエラーが発生しました';
  } finally {
    submitting = false;
  }
}

// キャンセル処理
function handleCancel() {
  folderName = '';
  parentFolderId = null;
  error = null;
  onClose(false);
}
</script>

<Modal {isOpen} onClose={handleCancel} title="フォルダを作成">
  <div class="space-y-4">
    <!-- エラー表示 -->
    {#if error}
      <div class="p-2 text-sm text-center text-white bg-red-500 rounded">
        {error}
      </div>
    {/if}

    <!-- フォルダ名入力 -->
    <div>
      <label
        for="folder-name"
        class="block mb-1 text-sm font-medium text-gray-700 dark:text-gray-300"
      >
        フォルダ名
      </label>
      <input
        type="text"
        id="folder-name"
        bind:value={folderName}
        class="w-full px-3 py-2 border rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border-gray-300 dark:border-gray-700"
        placeholder="新しいフォルダ名"
        disabled={submitting}
      />
    </div>

    <!-- 親フォルダ選択 -->
    <div>
      <label
        for="parent-folder"
        class="block mb-1 text-sm font-medium text-gray-700 dark:text-gray-300"
      >
        親フォルダ (オプション)
      </label>
      <select
        id="parent-folder"
        bind:value={parentFolderId}
        class="w-full px-3 py-2 border rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border-gray-300 dark:border-gray-700"
        disabled={submitting}
      >
        <option value={null}>なし (ルートフォルダ)</option>
        {#each availableFolders as folder (folder.id)}
          <option value={folder.id}>{folder.name}</option>
        {/each}
      </select>
    </div>
  </div>

  <!-- ボタン -->
  <div class="flex justify-end gap-2 mt-6">
    <button
      type="button"
      class="px-4 py-2 text-sm font-medium border rounded bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700"
      onclick={handleCancel}
      disabled={submitting}
    >
      キャンセル
    </button>
    <button
      type="button"
      class="px-4 py-2 text-sm font-medium text-white border rounded bg-blue-600 dark:bg-blue-700 hover:bg-blue-700 dark:hover:bg-blue-800 border-blue-600 dark:border-blue-700"
      onclick={handleCreateFolder}
      disabled={submitting}
    >
      {submitting ? '作成中...' : '作成'}
    </button>
  </div>
</Modal>
