<script lang="ts">
import LLMSettings from '$lib/components/settings/LLMSettings.svelte';
import PromptSettings from '$lib/components/settings/PromptSettings.svelte';
import GeneralSettings from '$lib/components/settings/GeneralSettings.svelte';
import MCPSettings from '$lib/components/settings/MCPSettings.svelte';
import LicenseViewer from '$lib/components/settings/LicenseViewer.svelte';
import { goto } from '$app/navigation';

// タブ管理
const tabs = [
  { id: 'general', label: '一般設定' },
  { id: 'llm', label: 'LLMモデル' },
  { id: 'prompts', label: 'プロンプト設定' },
  { id: 'mcp', label: 'MCP設定' },
  { id: 'licenses', label: 'ライセンス情報' },
  // { id: 'appearance', label: '表示設定' },
  // { id: 'advanced', label: '詳細設定' }
];

let activeTab = $state('general');

function setActiveTab(id: string) {
  activeTab = id;
}

function navigateToHome() {
  goto('/');
}
</script>

<div class="container mx-auto p-4 text-gray-900 dark:text-white">
  <div class="flex justify-between items-center mb-6">
    <div class="flex items-center">
      <button
        onclick={navigateToHome}
        class="mr-3 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        aria-label="ホームに戻る"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
        </svg>
      </button>
      <h1 class="text-3xl font-bold">設定</h1>
    </div>
  </div>

  <!-- タブナビゲーション -->
  <div class="border-b border-gray-200 dark:border-gray-700 mb-6">
    <nav class="flex space-x-4" aria-label="設定タブ">
      {#each tabs as tab (tab.id)}
        <button
          onclick={() => setActiveTab(tab.id)}
          class={`py-2 px-4 text-center border-b-2 font-medium text-sm ${
            activeTab === tab.id
              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
          }`}
        >
          {tab.label}
        </button>
      {/each}
    </nav>
  </div>

  <!-- タブコンテンツ -->
  <div>
    {#if activeTab === 'llm'}
      <LLMSettings />
    {:else if activeTab === 'prompts'}
      <PromptSettings />
    {:else if activeTab === 'general'}
      <GeneralSettings />
    {:else if activeTab === 'mcp'}
      <MCPSettings />
    {:else if activeTab === 'licenses'}
      <LicenseViewer />
    {:else if activeTab === 'appearance'}
      <div class="p-4 bg-white dark:bg-gray-800 rounded-lg shadow">
        <p>表示設定は準備中です...</p>
      </div>
    {:else if activeTab === 'advanced'}
      <div class="p-4 bg-white dark:bg-gray-800 rounded-lg shadow">
        <p>詳細設定は準備中です...</p>
      </div>
    {/if}
  </div>
</div>
