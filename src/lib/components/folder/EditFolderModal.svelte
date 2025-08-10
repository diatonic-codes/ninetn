<script lang="ts">
import { folderStore } from '$lib/stores/folder.svelte';
import type { Folder } from '@prisma/client';
import Modal from '../ui/Modal.svelte';

// Props
let { folder, isOpen, onClose } = $props<{
  folder: Folder | null;
  isOpen: boolean;
  onClose: (updated: boolean) => void;
}>();

// フォーム状態
let folderName = $state('');
let parentFolderId = $state<string | null>(null);
let submitting = $state(false);
let error = $state<string | null>(null);

// 利用可能なフォルダ
let availableFolders = $derived.by<Folder[]>(() => {
  if (folder) {
    // 自分自身のIDを除外した親フォルダ候補を取得
    const folders = folderStore.folders.filter((f) => f.id !== folder.id);
    // サブフォルダは親フォルダにできない（循環参照防止）
    const childFolderIds = getChildFolderIds(folder.id);
    return folders.filter((f) => !childFolderIds.includes(f.id));
  }
  return [];
});

// モーダルが開かれたときにフォーム状態を初期化
$effect(() => {
  if (isOpen && folder) {
    folderName = folder.name;
    parentFolderId = folder.parentId;
    error = null;
  }
});

// フォルダ更新処理
async function handleUpdateFolder() {
  if (!folder) return;
  if (!folderName.trim()) {
    error = 'フォルダ名を入力してください';
    return;
  }

  submitting = true;
  error = null;

  try {
    // フォルダの更新
    const updatedFolder = await folderStore.updateFolder(folder.id, {
      name: folderName.trim(),
      parentId: parentFolderId,
    });

    if (updatedFolder) {
      // 更新成功
      onClose(true);
    } else {
      error = 'フォルダの更新に失敗しました';
    }
  } catch (err) {
    console.error('フォルダ更新エラー:', err);
    error = err instanceof Error ? err.message : '不明なエラーが発生しました';
  } finally {
    submitting = false;
  }
}

// キャンセル処理
function handleCancel() {
  error = null;
  onClose(false);
}

// 子フォルダのIDを全て取得する（循環参照チェック用）
function getChildFolderIds(folderId: string): string[] {
  const result: string[] = [];

  // 直接の子フォルダを取得
  const directChildren = folderStore.folders.filter((f) => f.parentId === folderId);

  // 子フォルダのIDを追加
  for (const child of directChildren) {
    result.push(child.id);
    // 孫フォルダも再帰的に取得
    result.push(...getChildFolderIds(child.id));
  }

  return result;
}
</script>

<Modal {isOpen} onClose={handleCancel} title="フォルダを編集">
  {#if folder}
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
          placeholder="フォルダ名"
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
        onclick={handleUpdateFolder}
        disabled={submitting}
      >
        {submitting ? '保存中...' : '保存'}
      </button>
    </div>
  {/if}
</Modal>
