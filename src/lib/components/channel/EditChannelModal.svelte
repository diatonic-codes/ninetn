<script lang="ts">
import { channelStore } from '$lib/stores/channel.svelte';
import { folderStore } from '$lib/stores/folder.svelte';
import Modal from '../ui/Modal.svelte';
import type { Channel, Folder } from '@prisma/client';

// Props
let { isOpen, onClose, channel } = $props<{
  isOpen: boolean;
  onClose: () => void;
  channel: Channel | null;
}>();

// フォームの状態
let name = $state('');
let description = $state('');
let selectedFolderId = $state<string | null>(null);
let isSubmitting = $state(false);
let error = $state<string | null>(null);
let folders = $derived<Folder[]>(folderStore.folders);

// チャンネルが変更されたらフォーム値を更新
$effect(() => {
  if (channel) {
    name = channel.name;
    description = channel.description || '';
    selectedFolderId = channel.folderId;
  }
});

// モーダルを閉じる際にフォームをリセット
function handleClose() {
  name = '';
  description = '';
  selectedFolderId = null;
  error = null;
  isSubmitting = false;
  onClose();
}

// バリデーション
function validateForm() {
  if (!name.trim()) {
    error = 'チャンネル名を入力してください';
    return false;
  }

  if (name.length > 50) {
    error = 'チャンネル名は50文字以内で入力してください';
    return false;
  }

  if (description && description.length > 200) {
    error = '説明は200文字以内で入力してください';
    return false;
  }

  return true;
}

// チャンネル更新処理
async function handleSubmit() {
  if (!channel || !validateForm()) return;

  isSubmitting = true;
  error = null;

  try {
    const updatedChannel = await channelStore.updateChannel(channel.id, {
      name,
      description: description || null,
      folderId: selectedFolderId,
    });

    if (updatedChannel) {
      handleClose();
    } else {
      error = 'チャンネルの更新に失敗しました';
    }
  } catch (e) {
    error = e instanceof Error ? e.message : '不明なエラーが発生しました';
  } finally {
    isSubmitting = false;
  }
}
</script>

<Modal isOpen={isOpen && !!channel} onClose={handleClose} title="チャンネル設定">
  <!-- 編集フォーム -->
  <form
    onsubmit={(e) => {
      e.preventDefault();
      handleSubmit();
    }}
  >
    <div class="space-y-4">
      <!-- エラー表示 -->
      {#if error}
        <div class="p-3 rounded-md text-sm bg-red-100 text-red-700">
          {error}
        </div>
      {/if}

      <!-- チャンネル名 -->
      <div>
        <label for="edit-channel-name" class="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
          チャンネル名 <span class="text-red-500">*</span>
        </label>
        <input
          type="text"
          id="edit-channel-name"
          placeholder="チャンネル名を入力"
          class="w-full px-3 py-2 border rounded-md border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400"
          bind:value={name}
          maxlength="50"
          required
        />
        <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
          最大50文字まで
        </p>
      </div>

      <!-- フォルダ選択 -->
      <div>
        <label for="folder-select" class="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
          フォルダ
        </label>
        <select
          id="folder-select"
          class="w-full px-3 py-2 border rounded-md border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400"
          bind:value={selectedFolderId}
        >
          <option value={null}>なし (ルートレベル)</option>
          {#each folders as folder (folder.id)}
            <option value={folder.id}>{folder.name}</option>
          {/each}
        </select>
        <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
          チャンネルを配置するフォルダを選択
        </p>
      </div>

      <!-- 説明 -->
      <div>
        <label for="edit-channel-description" class="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">
          説明
        </label>
        <textarea
          id="edit-channel-description"
          placeholder="チャンネルの説明を入力（任意）"
          class="w-full px-3 py-2 border rounded-md border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400"
          rows="3"
          bind:value={description}
          maxlength="200"
        ></textarea>
        <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
          最大200文字まで
        </p>
      </div>
    </div>

    <!-- ボタン -->
    <div class="flex justify-end space-x-3 mt-6">
      <button
        type="button"
        class="px-4 py-2 border rounded-md border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
        onclick={handleClose}
        disabled={isSubmitting}
      >
        キャンセル
      </button>
      <button
        type="submit"
        class="px-4 py-2 rounded-md text-white bg-blue-600 dark:bg-blue-700 hover:bg-blue-700 dark:hover:bg-blue-800"
        disabled={isSubmitting}
      >
        {isSubmitting ? '保存中...' : '保存'}
      </button>
    </div>
  </form>
</Modal>
