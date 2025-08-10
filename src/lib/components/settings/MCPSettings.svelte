<script lang="ts">
import { onMount } from 'svelte';
import Modal from '$lib/components/ui/Modal.svelte';
import { mcpStore, type MCPServerConfig } from '$lib/stores/mcp.svelte';

// ストアから状態を取得
let loading = $derived(mcpStore.loading);
let message = $derived(mcpStore.message || mcpStore.error || '');
let showAddModal = $state(false);

// フォーム用の状態
let editingServer = $state<{
  name: string;
  type: 'stdio' | 'sse' | 'streamable_http';
  command: string;
  args: string[];
  env: Record<string, string>;
  url: string;
  headers: Record<string, string>;
}>({
  name: '',
  type: 'stdio',
  // stdio用フィールド
  command: '',
  args: [],
  env: {},
  // sse/streamable_http用フィールド
  url: '',
  headers: {},
});

// 設定を読み込み
onMount(async () => {
  if (!mcpStore.isInitialized) {
    await mcpStore.loadConfig();
  }
});

function openAddModal() {
  editingServer = {
    name: '',
    type: 'stdio',
    // stdio用フィールド
    command: '',
    args: [],
    env: {},
    // sse/streamable_http用フィールド
    url: '',
    headers: {},
  };
  // フォーム状態をリセット
  argsText = '';
  envEntries = [];
  headerEntries = [];
  showAddModal = true;
}

function openEditModal(serverName: string) {
  const server = mcpStore.getServerConfig(serverName);
  if (!server) return;

  editingServer = {
    name: serverName,
    type: server.type || 'stdio',
    // stdio用フィールド
    command: server.command || '',
    args: server.args || [],
    env: server.env || {},
    // sse/streamable_http用フィールド
    url: server.url || '',
    headers: server.headers || {},
  };
  // フォーム状態に変換
  argsText = arrayToText(editingServer.args);
  envEntries = objectToEntries(editingServer.env);
  headerEntries = objectToEntries(editingServer.headers);
  showAddModal = true;
}

function closeModal() {
  showAddModal = false;
  editingServer = {
    name: '',
    type: 'stdio',
    // stdio用フィールド
    command: '',
    args: [],
    env: {},
    // sse/streamable_http用フィールド
    url: '',
    headers: {},
  };
  // フォーム状態もリセット
  argsText = '';
  envEntries = [];
  headerEntries = [];
  // エラーとメッセージをクリア
  mcpStore.clearAll();
}

async function handleSaveServer() {
  if (!editingServer.name) {
    return;
  }

  // typeに応じた必須フィールドのバリデーション
  if (editingServer.type === 'stdio') {
    if (!editingServer.command) {
      return;
    }
  } else {
    if (!editingServer.url) {
      return;
    }
  }

  // フォーム状態から配列・オブジェクトに変換
  const args = textToArray(argsText);
  const env = entriesToObject(envEntries);
  const headers = entriesToObject(headerEntries);

  // サーバー設定を構築
  const serverConfig: MCPServerConfig = {
    type: editingServer.type as 'stdio' | 'sse' | 'streamable_http',
  };

  if (editingServer.type === 'stdio') {
    serverConfig.command = editingServer.command;
    if (args.length > 0) {
      serverConfig.args = args;
    }
    if (Object.keys(env).length > 0) {
      serverConfig.env = env;
    }
  } else {
    serverConfig.url = editingServer.url;
    if (Object.keys(headers).length > 0) {
      serverConfig.headers = headers;
    }
  }

  // 編集モードかどうかで処理を分岐
  const isEdit = mcpStore.getServerConfig(editingServer.name) !== null;
  let success: boolean;

  if (isEdit) {
    success = await mcpStore.updateServer(editingServer.name, serverConfig);
  } else {
    success = await mcpStore.addServer(editingServer.name, serverConfig);
  }

  if (success) {
    closeModal();
  }
}

async function removeServer(serverName: string) {
  if (confirm(`MCPサーバー「${serverName}」を削除しますか？`)) {
    await mcpStore.removeServer(serverName);
  }
}

async function openConfigDirectory() {
  await mcpStore.openConfigDirectory();
}

// フォーム用の状態（配列・オブジェクト編集用）
let argsText = $state('');
let envEntries = $state<Array<{ key: string; value: string }>>([]);
let headerEntries = $state<Array<{ key: string; value: string }>>([]);

// 配列・オブジェクトと表示形式間の変換関数
function arrayToText(arr: string[]): string {
  return arr.join(' ');
}

function textToArray(text: string): string[] {
  return text.split(' ').map((item) => item.trim()).filter((item) => item);
}

function objectToEntries(obj: Record<string, string>): Array<{ key: string; value: string }> {
  return Object.entries(obj).map(([key, value]) => ({ key, value }));
}

function entriesToObject(entries: Array<{ key: string; value: string }>): Record<string, string> {
  const result: Record<string, string> = {};
  entries.forEach(({ key, value }) => {
    if (key.trim() && value.trim()) {
      result[key.trim()] = value.trim();
    }
  });
  return result;
}

// エントリ管理関数
function addEnvEntry() {
  envEntries = [...envEntries, { key: '', value: '' }];
}

function removeEnvEntry(index: number) {
  envEntries = envEntries.filter((_, i) => i !== index);
}

function addHeaderEntry() {
  headerEntries = [...headerEntries, { key: '', value: '' }];
}

function removeHeaderEntry(index: number) {
  headerEntries = headerEntries.filter((_, i) => i !== index);
}

let serverEntries = $derived(mcpStore.serverEntries);
let isFormValid = $derived(
  editingServer.name
    && (editingServer.type === 'stdio' ? editingServer.command : editingServer.url),
);
</script>

<div class="space-y-6">
  <div class="flex items-center justify-between">
    <h2 class="text-xl font-semibold text-gray-900 dark:text-white">MCP設定</h2>
    <div class="flex space-x-4">
      {#if typeof window !== 'undefined' && window.electronAPI?.shell}
        <button
          onclick={openConfigDirectory}
          class="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 underline underline-offset-2 transition-colors"
          disabled={loading}
          title="mcp.jsonファイルが格納されているフォルダを開きます"
        >
          mcp.jsonの保存場所を開く
        </button>
      {/if}
      <button
        onclick={openAddModal}
        class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        disabled={loading}
      >
        MCPサーバーを追加
      </button>
    </div>
  </div>

  <!-- メッセージ表示 -->
  {#if message}
    <div class="p-3 rounded-lg {message.startsWith('エラー') ? 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'}">
      {message}
    </div>
  {/if}

  <!-- サーバー一覧 -->
  <div class="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
    {#if loading}
      <div class="p-6 text-center text-gray-500">読み込み中...</div>
    {:else if serverEntries.length === 0}
      <div class="p-6 text-center text-gray-500">
        MCPサーバーが設定されていません
      </div>
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-gray-50 dark:bg-gray-700">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                サーバー名
              </th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                タイプ
              </th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                設定
              </th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                操作
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200 dark:divide-gray-600">
            {#each serverEntries as [name, server] (name)}
              <tr>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white font-medium">
                  {name}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                  <span
                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-800 dark:text-blue-100"
                  >
                    {(server as any).type || 'stdio'}
                  </span>
                </td>
                <td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">
                  <div class="font-mono text-xs bg-gray-100 dark:bg-gray-700 p-2 rounded">
                    {#if (server as any).type === 'stdio'}
                      {(server as any).command} {(server as any).args?.join(' ') || ''}
                    {:else}
                      {(server as any).url}
                    {/if}
                  </div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm space-x-2">
                  <button
                    onclick={() => openEditModal(name)}
                    class="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300"
                    disabled={loading}
                  >
                    編集
                  </button>
                  <button
                    onclick={() => removeServer(name)}
                    class="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
                    disabled={loading}
                  >
                    削除
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>

  <!-- サーバー追加/編集モーダル -->
  <Modal
    isOpen={showAddModal}
    onClose={closeModal}
    title={editingServer.name ? 'MCPサーバーを編集' : 'MCPサーバーを追加'}
    maxWidth="max-w-lg"
  >
    <div class="space-y-4">
      <!-- サーバー名 -->
      <div>
        <label for="server-name" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          サーバー名
        </label>
        <input
          id="server-name"
          type="text"
          bind:value={editingServer.name}
          class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
          placeholder="例: filesystem"
        />
      </div>

      <!-- タイプ選択 -->
      <div>
        <label for="server-type" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          タイプ
        </label>
        <select
          id="server-type"
          bind:value={editingServer.type}
          class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
        >
          <option value="stdio">stdio</option>
          <option value="sse">sse</option>
          <option value="streamable_http">streamable_http</option>
        </select>
      </div>

      {#if editingServer.type === 'stdio'}
        <!-- stdio用フィールド -->
        <div>
          <label for="server-command" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            コマンド
          </label>
          <input
            id="server-command"
            type="text"
            bind:value={editingServer.command}
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
            placeholder="例: npx"
          />
        </div>

        <div>
          <label for="server-args" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            引数 (半角スペース区切り)
          </label>
          <input
            id="server-args"
            type="text"
            bind:value={argsText}
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
            placeholder="例: -y @modelcontextprotocol/server-filesystem /path/to/directory"
          />
        </div>

        <div>
          <div class="flex items-center justify-between mb-2">
            <span class="block text-sm font-medium text-gray-700 dark:text-gray-300">
              環境変数
            </span>
            <button
              type="button"
              onclick={addEnvEntry}
              class="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              + 変数を追加
            </button>
          </div>
          <div class="space-y-2">
            {#each envEntries as entry, index (entry.key + '_' + index)}
              <div class="flex gap-2 items-center">
                <input
                  type="text"
                  bind:value={entry.key}
                  placeholder="キー"
                  class="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white text-sm"
                />
                <span class="text-gray-500">=</span>
                <input
                  type="text"
                  bind:value={entry.value}
                  placeholder="値"
                  class="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white text-sm"
                />
                <button
                  type="button"
                  onclick={() => removeEnvEntry(index)}
                  class="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 text-sm px-1 py-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                  title="この環境変数を削除"
                >
                  ×
                </button>
              </div>
            {/each}
            {#if envEntries.length === 0}
              <div class="text-sm text-gray-500 italic">環境変数はありません</div>
            {/if}
          </div>
        </div>
      {:else}
        <!-- sse/streamable_http用フィールド -->
        <div>
          <label for="server-url" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            URL
          </label>
          <input
            id="server-url"
            type="url"
            bind:value={editingServer.url}
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
            placeholder="例: https://example.com/mcp"
          />
        </div>

        <div>
          <div class="flex items-center justify-between mb-2">
            <span class="block text-sm font-medium text-gray-700 dark:text-gray-300">
              ヘッダー
            </span>
            <button
              type="button"
              onclick={addHeaderEntry}
              class="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              + ヘッダーを追加
            </button>
          </div>
          <div class="space-y-2">
            {#each headerEntries as entry, index (entry.key + '_' + index)}
              <div class="flex gap-2 items-center">
                <input
                  type="text"
                  bind:value={entry.key}
                  placeholder="ヘッダー名"
                  class="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white text-sm"
                />
                <span class="text-gray-500">:</span>
                <input
                  type="text"
                  bind:value={entry.value}
                  placeholder="値"
                  class="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white text-sm"
                />
                <button
                  type="button"
                  onclick={() => removeHeaderEntry(index)}
                  class="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 text-sm px-1 py-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                  title="このヘッダーを削除"
                >
                  ×
                </button>
              </div>
            {/each}
            {#if headerEntries.length === 0}
              <div class="text-sm text-gray-500 italic">ヘッダーはありません</div>
            {/if}
          </div>
        </div>
      {/if}
    </div>

    {#snippet footer()}
      <div class="flex justify-end space-x-3">
        <button
          onclick={closeModal}
          class="px-4 py-2 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          キャンセル
        </button>
        <button
          onclick={handleSaveServer}
          disabled={!isFormValid}
          class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          保存
        </button>
      </div>
    {/snippet}
  </Modal>
</div>
