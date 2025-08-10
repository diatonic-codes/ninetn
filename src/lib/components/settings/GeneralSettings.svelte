<script lang="ts">
import { onMount } from 'svelte';
import { userStore } from '$lib/stores/user.svelte';
import DataDirectorySettings from './DataDirectorySettings.svelte';

let userName = $state('');
let isSaving = $state(false);
let message = $state('');

onMount(async () => {
  await userStore.loadCurrentUser();
  if (userStore.currentUser) {
    userName = userStore.currentUser.name;
  }
});

async function saveUserName() {
  if (!userName.trim()) {
    message = 'ユーザー名を入力してください';
    return;
  }

  isSaving = true;
  message = '';

  const success = await userStore.updateUserName(userName.trim());

  if (success) {
    message = '保存しました';
    setTimeout(() => {
      message = '';
    }, 3000);
  } else {
    message = userStore.error || '保存に失敗しました';
  }

  isSaving = false;
}

function handleKeydown(event: KeyboardEvent) {
  // 日本語入力の変換中は処理しない
  if (event.key === 'Enter' && !event.isComposing) {
    saveUserName();
  }
}
</script>

<div class="p-4 bg-white dark:bg-gray-800 rounded-lg shadow">
  <h2 class="text-xl font-semibold mb-4 text-gray-900 dark:text-white">一般設定</h2>

  <div class="space-y-4">
    <div>
      <label for="userName" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
        ユーザー名
      </label>

      {#if userStore.loading}
        <div class="flex items-center">
          <div class="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
          <span class="ml-2 text-sm text-gray-500">読み込み中...</span>
        </div>
      {:else}
        <div class="flex gap-2 items-start">
          <input
            id="userName"
            type="text"
            bind:value={userName}
            onkeydown={handleKeydown}
            placeholder="ユーザー名を入力してください"
            class="
              w-full max-w-md px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md
              bg-white dark:bg-gray-700 text-gray-900 dark:text-white
              focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
            "
            disabled={isSaving}
          />
          <button
            onclick={saveUserName}
            disabled={isSaving || !userName.trim()}
            class="
              px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700
              disabled:opacity-50 disabled:cursor-not-allowed
              focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
              whitespace-nowrap
            "
          >
            {isSaving ? '保存中...' : '保存'}
          </button>
        </div>
      {/if}

      <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
        アプリ内で表示されるあなたの名前です。いつでも変更できます。
      </p>
    </div>

    {#if message}
      <div
        class={`p-3 rounded-md text-sm ${
          message.includes('失敗')
            ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400'
            : 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400'
        }`}
      >
        {message}
      </div>
    {/if}

    <!-- データ保存先設定 -->
    <div class="pt-6 border-t border-gray-200 dark:border-gray-700">
      <DataDirectorySettings />
    </div>
  </div>
</div>
