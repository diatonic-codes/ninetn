<script lang="ts">
import { onMount } from 'svelte';

interface LicenseInfo {
  name: string;
  version: string;
  licenses: string;
  publisher?: string;
  description?: string;
  licenseText?: string;
}

let licenses: Record<string, LicenseInfo> = $state({});
let loading = $state(true);
let error = $state<string | null>(null);
let selectedLicense = $state<string | null>(null);

// アルファベット順のライセンス一覧
let sortedLicenses = $derived.by((): [string, LicenseInfo][] => {
  return Object.entries(licenses).sort((a, b) => a[1].name.localeCompare(b[1].name));
});

onMount(async () => {
  try {
    const response = await fetch('/licenses-detailed.json');
    if (!response.ok) {
      throw new Error('ライセンス情報の読み込みに失敗しました');
    }
    const data = await response.json();

    // データを整理
    licenses = Object.fromEntries(
      Object.entries(data).map(([key, value]: [string, any]) => {
        return [key, {
          name: value.name || key.split('@')[0],
          version: value.version || 'Unknown',
          licenses: value.licenses || 'Unknown',
          publisher: value.publisher || undefined,
          description: value.description || undefined,
          licenseText: value.licenseText || undefined,
        }];
      }),
    );

    loading = false;
  } catch (err) {
    error = err instanceof Error ? err.message : 'エラーが発生しました';
    loading = false;
  }
});

function getLicenseColor(licenseType: string): string {
  const colors: Record<string, string> = {
    'MIT': 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    'Apache-2.0': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    'BSD-2-Clause': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    'BSD-3-Clause': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    'ISC': 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200',
    'Unknown': 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200',
  };
  return colors[licenseType] || 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
}

function toggleLicenseText(packageName: string) {
  selectedLicense = selectedLicense === packageName ? null : packageName;
}
</script>

<div class="p-6 bg-white dark:bg-gray-800 rounded-lg shadow-sm">
  <h2 class="text-2xl font-bold mb-6 text-gray-900 dark:text-white">ライセンス情報</h2>

  {#if loading}
    <div class="flex items-center justify-center py-8">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      <span class="ml-2 text-gray-600 dark:text-gray-400">読み込み中...</span>
    </div>
  {:else if error}
    <div class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
      <p class="text-red-800 dark:text-red-200">{error}</p>
    </div>
  {:else}
    <!-- ライセンス一覧 -->
    <div class="space-y-3">
      <h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-4">
        使用ライブラリ一覧
      </h3>

      {#each sortedLicenses as [packageName, info] (packageName)}
        <div class="border border-gray-200 dark:border-gray-600 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
          <div class="flex justify-between items-center">
            <div class="flex-1">
              <div class="flex items-center gap-2">
                <h4 class="font-semibold text-gray-900 dark:text-white">{info.name}</h4>
                <span class="text-sm text-gray-500 dark:text-gray-400">v{info.version}</span>
                <span class={`px-2 py-1 rounded-full text-xs font-medium ${getLicenseColor(info.licenses)}`}>
                  {info.licenses}
                </span>
              </div>
            </div>

            <div class="flex gap-2">
              {#if info.licenseText}
                <button
                  onclick={() => toggleLicenseText(packageName)}
                  class="text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-300 text-sm"
                >
                  {selectedLicense === packageName ? 'ライセンスを隠す' : 'ライセンス詳細'}
                </button>
              {/if}
            </div>
          </div>

          {#if selectedLicense === packageName && info.licenseText}
            <div class="mt-2">
              {#if info.description}
                <p class="text-sm text-gray-600 dark:text-gray-400 mb-2">{info.description}</p>
              {/if}

              {#if info.publisher}
                <p class="text-sm text-gray-500 dark:text-gray-500 mb-3">作者: {info.publisher}</p>
              {/if}

              <div class="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg border-gray-200 dark:border-gray-600 border">
                <pre class="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap overflow-x-auto">{info.licenseText}</pre>
              </div>
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>
