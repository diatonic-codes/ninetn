<script lang="ts">
import { onMount } from 'svelte';
import { templateStore } from '$lib/stores/prompt/template.svelte';
import { snippetStore } from '$lib/stores/prompt/snippet.svelte';
import Modal from '$lib/components/ui/Modal.svelte';
import { validateTemplateName, validateSnippetName, validateExpandedText, validateCategory } from '$lib/services/assistant/prompt-validation';
import type { PromptTemplate, PromptSnippet } from '@prisma/client';

// テンプレートとスニペットの型定義
type TemplateFormType = {
  name: string;
  expandedText: string;
  category: string | null;
};

type SnippetFormType = {
  name: string;
  expandedText: string;
  category: string | null;
};

// ストア状態の取得
let templates = $derived(templateStore.templates);
let snippets = $derived(snippetStore.snippets);
let loading = $derived(templateStore.loading || snippetStore.loading);
let error = $derived(templateStore.error || snippetStore.error);

// コンポーネントがマウントされたらデータを読み込む
onMount(async () => {
  await Promise.all([
    templateStore.loadTemplates(),
    snippetStore.loadSnippets(),
  ]);
});

// タブ状態
let activeTab = $state<'templates' | 'snippets'>('templates');

// フォーム状態
let templateFormVisible = $state(false);
let snippetFormVisible = $state(false);
let selectedTemplate = $state<PromptTemplate | null>(null);
let selectedSnippet = $state<PromptSnippet | null>(null);

// テンプレートフォーム
let templateForm = $state<TemplateFormType>({
  name: '',
  expandedText: '',
  category: null,
});

// スニペットフォーム
let snippetForm = $state<SnippetFormType>({
  name: '',
  expandedText: '',
  category: null,
});

// 編集モード
let isTemplateEditMode = $state(false);
let isSnippetEditMode = $state(false);

// フォーム内エラー表示
let templateFormError = $state<string | null>(null);
let snippetFormError = $state<string | null>(null);

// プレースホルダー状態
let placeholders = $derived.by(() => {
  if (activeTab === 'templates' && templateForm.expandedText) {
    return templateStore.extractPlaceholders(templateForm.expandedText);
  }
  return [];
});

// リアルタイムバリデーション（エラー情報も含む）
let templateValidation = $derived.by(() => {
  const nameValidation = validateTemplateName(templateForm.name);
  const textValidation = validateExpandedText(templateForm.expandedText);
  const categoryValidation = validateCategory(templateForm.category);

  const errors: Record<string, string> = {};
  if (!nameValidation.isValid) errors.name = nameValidation.error!;
  if (!textValidation.isValid) errors.expandedText = textValidation.error!;
  if (!categoryValidation.isValid) errors.category = categoryValidation.error!;

  return {
    isValid: nameValidation.isValid && textValidation.isValid && categoryValidation.isValid,
    errors,
  };
});

let snippetValidation = $derived.by(() => {
  const nameValidation = validateSnippetName(snippetForm.name);
  const textValidation = validateExpandedText(snippetForm.expandedText);
  const categoryValidation = validateCategory(snippetForm.category);

  const errors: Record<string, string> = {};
  if (!nameValidation.isValid) errors.name = nameValidation.error!;
  if (!textValidation.isValid) errors.expandedText = textValidation.error!;
  if (!categoryValidation.isValid) errors.category = categoryValidation.error!;

  return {
    isValid: nameValidation.isValid && textValidation.isValid && categoryValidation.isValid,
    errors,
  };
});

// タブ切り替え
function setActiveTab(tab: 'templates' | 'snippets') {
  activeTab = tab;
  clearErrors();
}

// エラークリア
function clearErrors() {
  templateStore.clearError();
  snippetStore.clearError();
}

// テンプレート関連の関数
function openTemplateForm(template: PromptTemplate | null = null) {
  if (template) {
    // 編集モード
    templateForm = {
      name: template.name,
      expandedText: template.expandedText,
      category: template.category,
    };
    selectedTemplate = template;
    isTemplateEditMode = true;
  } else {
    // 新規作成モード
    templateForm = {
      name: '',
      expandedText: '',
      category: null,
    };
    selectedTemplate = null;
    isTemplateEditMode = false;
  }
  templateFormError = null;
  templateFormVisible = true;
}

function closeTemplateForm() {
  templateFormVisible = false;
  selectedTemplate = null;
  isTemplateEditMode = false;
  clearErrors();
}

async function saveTemplate() {
  if (!templateValidation.isValid) {
    return;
  }

  templateFormError = null;

  try {
    if (isTemplateEditMode && selectedTemplate) {
      const result = await templateStore.updateTemplate(selectedTemplate.id, {
        name: templateForm.name.trim(),
        expandedText: templateForm.expandedText.trim(),
        category: templateForm.category?.trim() || null,
      });
      if (result) {
        closeTemplateForm();
      } else if (templateStore.error) {
        templateFormError = templateStore.error;
      }
    } else {
      const result = await templateStore.addTemplate({
        name: templateForm.name.trim(),
        expandedText: templateForm.expandedText.trim(),
        category: templateForm.category?.trim() || null,
        isBuiltIn: false,
      });
      if (result) {
        closeTemplateForm();
      } else if (templateStore.error) {
        templateFormError = templateStore.error;
      }
    }
  } catch (error) {
    console.error('テンプレート保存エラー:', error);
    templateFormError = error instanceof Error ? error.message : 'テンプレートの保存に失敗しました';
  }
}

async function deleteTemplate(template: PromptTemplate) {
  if (template.isBuiltIn) {
    alert('組み込みテンプレートは削除できません');
    return;
  }

  if (confirm(`テンプレート "${template.name}" を削除しますか？`)) {
    await templateStore.removeTemplate(template.id);
  }
}

// スニペット関連の関数
function openSnippetForm(snippet: PromptSnippet | null = null) {
  if (snippet) {
    // 編集モード
    snippetForm = {
      name: snippet.name,
      expandedText: snippet.expandedText,
      category: snippet.category,
    };
    selectedSnippet = snippet;
    isSnippetEditMode = true;
  } else {
    // 新規作成モード
    snippetForm = {
      name: '',
      expandedText: '',
      category: null,
    };
    selectedSnippet = null;
    isSnippetEditMode = false;
  }
  snippetFormError = null;
  snippetFormVisible = true;
}

function closeSnippetForm() {
  snippetFormVisible = false;
  selectedSnippet = null;
  isSnippetEditMode = false;
  clearErrors();
}

async function saveSnippet() {
  if (!snippetValidation.isValid) {
    return;
  }

  snippetFormError = null;

  try {
    if (isSnippetEditMode && selectedSnippet) {
      const result = await snippetStore.updateSnippet(selectedSnippet.id, {
        name: snippetForm.name.trim(),
        expandedText: snippetForm.expandedText.trim(),
        category: snippetForm.category?.trim() || null,
      });
      if (result) {
        closeSnippetForm();
      } else if (snippetStore.error) {
        snippetFormError = snippetStore.error;
      }
    } else {
      const result = await snippetStore.addSnippet({
        name: snippetForm.name.trim(),
        expandedText: snippetForm.expandedText.trim(),
        category: snippetForm.category?.trim() || null,
        isBuiltIn: false,
      });
      if (result) {
        closeSnippetForm();
      } else if (snippetStore.error) {
        snippetFormError = snippetStore.error;
      }
    }
  } catch (error) {
    console.error('スニペット保存エラー:', error);
    snippetFormError = error instanceof Error ? error.message : 'スニペットの保存に失敗しました';
  }
}

async function deleteSnippet(snippet: PromptSnippet) {
  if (snippet.isBuiltIn) {
    alert('組み込みスニペットは削除できません');
    return;
  }

  if (confirm(`スニペット "${snippet.name}" を削除しますか？`)) {
    await snippetStore.removeSnippet(snippet.id);
  }
}
</script>

<div class="space-y-6">
  <!-- エラー表示 -->
  {#if error}
    <div class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded">
      {error}
    </div>
  {/if}

  <!-- タブナビゲーション -->
  <div class="border-b border-gray-200 dark:border-gray-700">
    <nav class="flex space-x-4" aria-label="プロンプト設定タブ">
      <button
        onclick={() => setActiveTab('templates')}
        class="
          py-2 px-4 text-sm font-medium border-b-2 transition-colors {activeTab === 'templates'
          ? 'border-blue-500 text-blue-600 dark:text-blue-400'
          : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'}
        "
      >
        プロンプトテンプレート (? 記法)
      </button>
      <button
        onclick={() => setActiveTab('snippets')}
        class="
          py-2 px-4 text-sm font-medium border-b-2 transition-colors {activeTab === 'snippets'
          ? 'border-blue-500 text-blue-600 dark:text-blue-400'
          : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'}
        "
      >
        プロンプトスニペット (! 記法)
      </button>
    </nav>
  </div>

  <!-- テンプレートタブ -->
  {#if activeTab === 'templates'}
    <div class="space-y-4">
      <div class="flex justify-between items-center">
        <div>
          <h3 class="text-lg font-medium text-gray-900 dark:text-gray-100">プロンプトテンプレート</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            ? 記法で即時展開されるテンプレートです。プレースホルダー機能をサポートしています。
          </p>
        </div>
        <button
          onclick={() => openTemplateForm()}
          class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
          disabled={loading}
        >
          新規テンプレート
        </button>
      </div>

      <!-- テンプレート一覧 -->
      <div class="bg-white dark:bg-gray-800 shadow rounded-lg">
        <div class="overflow-hidden">
          <table class="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead class="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  名前
                </th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  展開テキスト
                </th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  カテゴリ
                </th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  種別
                </th>
                <th class="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  操作
                </th>
              </tr>
            </thead>
            <tbody class="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {#each templates as template (template.id)}
                <tr class="hover:bg-gray-50 dark:hover:bg-gray-700">
                  <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-gray-100">
                    <div class="flex items-center">
                      <span>?{template.name}</span>
                      {#if template.isBuiltIn}
                        <span
                          class="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                        >
                          組み込み
                        </span>
                      {/if}
                    </div>
                  </td>
                  <td class="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                    <div class="max-w-xs truncate">
                      {template.expandedText}
                    </div>
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                    {template.category || '-'}
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                    {template.isBuiltIn ? '組み込み' : 'ユーザー'}
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onclick={() => openTemplateForm(template)}
                      class="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 mr-3"
                    >
                      編集
                    </button>
                    {#if !template.isBuiltIn}
                      <button
                        onclick={() => deleteTemplate(template)}
                        class="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300"
                      >
                        削除
                      </button>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  {/if}

  <!-- スニペットタブ -->
  {#if activeTab === 'snippets'}
    <div class="space-y-4">
      <div class="flex justify-between items-center">
        <div>
          <h3 class="text-lg font-medium text-gray-900 dark:text-gray-100">プロンプトスニペット</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            ! 記法でメッセージ送信時に遅延展開されるスニペットです。
          </p>
        </div>
        <button
          onclick={() => openSnippetForm()}
          class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
          disabled={loading}
        >
          新規スニペット
        </button>
      </div>

      <!-- スニペット一覧 -->
      <div class="bg-white dark:bg-gray-800 shadow rounded-lg">
        <div class="overflow-hidden">
          <table class="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead class="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  名前
                </th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  展開テキスト
                </th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  カテゴリ
                </th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  種別
                </th>
                <th class="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  操作
                </th>
              </tr>
            </thead>
            <tbody class="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {#each snippets as snippet (snippet.id)}
                <tr class="hover:bg-gray-50 dark:hover:bg-gray-700">
                  <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-gray-100">
                    <div class="flex items-center">
                      <span>!{snippet.name}</span>
                      {#if snippet.isBuiltIn}
                        <span
                          class="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                        >
                          組み込み
                        </span>
                      {/if}
                    </div>
                  </td>
                  <td class="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                    <div class="max-w-xs truncate">
                      {snippet.expandedText}
                    </div>
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                    {snippet.category || '-'}
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                    {snippet.isBuiltIn ? '組み込み' : 'ユーザー'}
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onclick={() => openSnippetForm(snippet)}
                      class="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 mr-3"
                    >
                      編集
                    </button>
                    {#if !snippet.isBuiltIn}
                      <button
                        onclick={() => deleteSnippet(snippet)}
                        class="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300"
                      >
                        削除
                      </button>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  {/if}
</div>

<!-- テンプレート編集モーダル -->
<Modal isOpen={templateFormVisible} onClose={closeTemplateForm} title={isTemplateEditMode ? 'テンプレート編集' : '新規テンプレート'}>
  <form
    onsubmit={(e) => {
      e.preventDefault();
      saveTemplate();
    }}
    class="space-y-4"
  >
    <!-- エラー表示 -->
    {#if templateFormError}
      <div class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded">
        {templateFormError}
      </div>
    {/if}
    <div>
      <label for="template-name" class="block text-sm font-medium text-gray-700 dark:text-gray-300">
        名前 (? 記法で使用)
      </label>
      <input
        id="template-name"
        type="text"
        bind:value={templateForm.name}
        placeholder="例: translate"
        class="mt-1 block w-full px-3 py-2 rounded-md border border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
        required
      />
      <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
        ?{templateForm.name || 'name'} として使用されます
      </p>
      {#if templateValidation.errors.name}
        <p class="mt-1 text-xs text-red-600 dark:text-red-400">
          {templateValidation.errors.name}
        </p>
      {/if}
    </div>

    <div>
      <label for="template-text" class="block text-sm font-medium text-gray-700 dark:text-gray-300">
        展開テキスト
      </label>
      <textarea
        id="template-text"
        bind:value={templateForm.expandedText}
        rows="6"
        placeholder="例: 次の文章を{'{lang}'}に翻訳してください：&#10;{'{text}'}"
        class="mt-1 block w-full px-3 py-2 rounded-md border border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
        required
      ></textarea>
      <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
        {'{lang}'} のような形式でプレースホルダーを指定できます
      </p>
      {#if templateValidation.errors.expandedText}
        <p class="mt-1 text-xs text-red-600 dark:text-red-400">
          {templateValidation.errors.expandedText}
        </p>
      {/if}
    </div>

    {#if placeholders.length > 0}
      <div>
        <h4 class="block text-sm font-medium text-gray-700 dark:text-gray-300">
          検出されたプレースホルダー
        </h4>
        <div class="mt-1 flex flex-wrap gap-2">
          {#each placeholders as placeholder (placeholder)}
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-600 dark:text-gray-200">
              {placeholder}
            </span>
          {/each}
        </div>
      </div>
    {/if}

    <div>
      <label for="template-category" class="block text-sm font-medium text-gray-700 dark:text-gray-300">
        カテゴリ (オプション)
      </label>
      <input
        id="template-category"
        type="text"
        bind:value={templateForm.category}
        placeholder="例: 翻訳"
        class="mt-1 block w-full px-3 py-2 rounded-md border border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
      />
      {#if templateValidation.errors.category}
        <p class="mt-1 text-xs text-red-600 dark:text-red-400">
          {templateValidation.errors.category}
        </p>
      {/if}
    </div>

    <div class="flex justify-end space-x-3 pt-4">
      <button
        type="button"
        onclick={closeTemplateForm}
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500 rounded-md transition-colors"
      >
        キャンセル
      </button>
      <button
        type="submit"
        disabled={loading || !templateValidation.isValid}
        class="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed rounded-md transition-colors"
      >
        {loading ? '保存中...' : '保存'}
      </button>
    </div>
  </form>
</Modal>

<!-- スニペット編集モーダル -->
<Modal isOpen={snippetFormVisible} onClose={closeSnippetForm} title={isSnippetEditMode ? 'スニペット編集' : '新規スニペット'}>
  <form
    onsubmit={(e) => {
      e.preventDefault();
      saveSnippet();
    }}
    class="space-y-4"
  >
    <!-- エラー表示 -->
    {#if snippetFormError}
      <div class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded">
        {snippetFormError}
      </div>
    {/if}
    <div>
      <label for="snippet-name" class="block text-sm font-medium text-gray-700 dark:text-gray-300">
        名前 (! 記法で使用)
      </label>
      <input
        id="snippet-name"
        type="text"
        bind:value={snippetForm.name}
        placeholder="例: memo"
        class="mt-1 block w-full px-3 py-2 rounded-md border border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
        required
      />
      <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
        !{snippetForm.name || 'name'} として使用されます
      </p>
      {#if snippetValidation.errors.name}
        <p class="mt-1 text-xs text-red-600 dark:text-red-400">
          {snippetValidation.errors.name}
        </p>
      {/if}
    </div>

    <div>
      <label for="snippet-text" class="block text-sm font-medium text-gray-700 dark:text-gray-300">
        展開テキスト
      </label>
      <textarea
        id="snippet-text"
        bind:value={snippetForm.expandedText}
        rows="6"
        placeholder="例: 以下の指示に従ってメモを作成してください：&#10;"
        class="mt-1 block w-full px-3 py-2 rounded-md border border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
        required
      ></textarea>
      <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
        メッセージ送信時に展開される内容です
      </p>
      {#if snippetValidation.errors.expandedText}
        <p class="mt-1 text-xs text-red-600 dark:text-red-400">
          {snippetValidation.errors.expandedText}
        </p>
      {/if}
    </div>

    <div>
      <label for="snippet-category" class="block text-sm font-medium text-gray-700 dark:text-gray-300">
        カテゴリ (オプション)
      </label>
      <input
        id="snippet-category"
        type="text"
        bind:value={snippetForm.category}
        placeholder="例: メモ作成"
        class="mt-1 block w-full px-3 py-2 rounded-md border border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
      />
      {#if snippetValidation.errors.category}
        <p class="mt-1 text-xs text-red-600 dark:text-red-400">
          {snippetValidation.errors.category}
        </p>
      {/if}
    </div>

    <div class="flex justify-end space-x-3 pt-4">
      <button
        type="button"
        onclick={closeSnippetForm}
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500 rounded-md transition-colors"
      >
        キャンセル
      </button>
      <button
        type="submit"
        disabled={loading || !snippetValidation.isValid}
        class="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed rounded-md transition-colors"
      >
        {loading ? '保存中...' : '保存'}
      </button>
    </div>
  </form>
</Modal>
