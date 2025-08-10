<script>
import { onMount } from 'svelte';

let currentDirectory = '';
let isLoading = false;
let message = '';
let messageType = 'info'; // 'info', 'success', 'error'

// Electron APIが利用可能かチェック
const isElectron = typeof window !== 'undefined' && 'electronAPI' in window;

// デバッグ用ログ
console.log('DataDirectorySettings debug:');
console.log('- typeof window:', typeof window);
console.log('- window defined:', typeof window !== 'undefined');
console.log('- electronAPI in window:', typeof window !== 'undefined' && 'electronAPI' in window);
console.log('- window.electronAPI:', typeof window !== 'undefined' ? window.electronAPI : 'window undefined');
console.log('- isElectron:', isElectron);

onMount(async () => {
  if (isElectron) {
    await loadCurrentDirectory();
  }
});

async function loadCurrentDirectory() {
  try {
    isLoading = true;
    const directory = await window.electronAPI?.dataDirectory.get();
    currentDirectory = directory || '未設定';
  } catch (error) {
    console.error('Failed to load current directory:', error);
    currentDirectory = 'エラー';
  } finally {
    isLoading = false;
  }
}

async function selectNewDirectory() {
  try {
    isLoading = true;
    message = '';

    const selectedDirectory = await window.electronAPI?.dataDirectory.select();

    if (selectedDirectory) {
      await loadCurrentDirectory();
      message = `データディレクトリを変更しました: ${selectedDirectory}`;
      messageType = 'success';

      // メッセージボックスで再起動通知
      setTimeout(async () => {
        try {
          await window.electronAPI?.app.showMessageBox({
            type: 'info',
            title: 'データディレクトリ変更完了',
            message: 'データディレクトリの変更が完了しました。\n変更を適用するためにアプリケーションを再起動します。',
            buttons: ['再起動する'],
          });

          await window.electronAPI?.app.restart();
        } catch (error) {
          console.error('Failed to show message box or restart:', error);
          isLoading = false;
        }
      }, 500);
    } else {
      message = 'ディレクトリの選択がキャンセルされました';
      messageType = 'info';
      isLoading = false;
    }
  } catch (error) {
    console.error('Failed to select directory:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    message = `ディレクトリの選択に失敗しました: ${errorMessage}`;
    messageType = 'error';
    isLoading = false;
  }
}

function getMessageClass() {
  switch (messageType) {
    case 'success':
      return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
    case 'error':
      return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
    default:
      return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800';
  }
}
</script>

<div class="space-y-4">
  <div>
    <h3 class="text-lg font-medium text-gray-900 dark:text-gray-100 mb-4">
      データ保存先設定
    </h3>

    {#if !isElectron}
      <div class="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
        <p class="text-yellow-700 dark:text-yellow-300">
          この機能はElectronアプリでのみ利用可能です。
        </p>
      </div>
    {:else}
      <div class="space-y-4">
        <!-- 現在のディレクトリ表示 -->
        <div>
          <h4 class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            現在のデータ保存先
          </h4>
          <div class="p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
            {#if isLoading}
              <span class="text-gray-500 dark:text-gray-400">読み込み中...</span>
            {:else}
              <span class="font-mono text-sm text-gray-900 dark:text-gray-100">
                {currentDirectory}
              </span>
            {/if}
          </div>
        </div>

        <!-- 説明 -->
        <div class="text-sm text-gray-600 dark:text-gray-400">
          <p>
            データベース（ninetn.db）とアタッチメントファイルが保存されるディレクトリです。 変更後はアプリケーションが再起動されます。
          </p>
        </div>

        <!-- アクションボタン -->
        <div class="flex gap-3">
          <button
            onclick={selectNewDirectory}
            disabled={isLoading}
            class="
              px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700
              disabled:opacity-50 disabled:cursor-not-allowed
              focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
              whitespace-nowrap
            "
          >
            {isLoading ? '処理中...' : 'ディレクトリを変更'}
          </button>
        </div>

        <!-- メッセージ表示 -->
        {#if message}
          <div class="p-3 rounded-md text-sm {getMessageClass()}">
            {message}
          </div>
        {/if}
      </div>
    {/if}
  </div>
</div>
