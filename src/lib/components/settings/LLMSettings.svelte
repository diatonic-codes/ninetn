<script lang="ts">
import { onMount } from 'svelte';
import { modelStore } from '$lib/stores/llm/model.svelte';
import Modal from '$lib/components/ui/Modal.svelte';
import type { JsonValue } from '@prisma/client/runtime/library';

// モデルの型定義（APIから返される形式）
type ModelType = {
  id: string;
  displayName: string;
  provider: string;
  modelName: string;
  endpoint: string | null;
  apiKeyName: string | null;
  systemMessage: string | null;
  maxInputTokens: number;
  maxOutputTokens: number;
  createdAt: Date;
  updatedAt: Date;
  settings: JsonValue;
  hasApiKey?: boolean; // サーバーから返されるAPIキー設定状態
};

// モデルフォームの型定義
type ModelFormType = {
  displayName: string;
  provider: string;
  modelName: string;
  endpoint: string | null;
  apiKey: string;
  systemMessage: string | null;
  maxInputTokens: number;
  maxOutputTokens: number;
  settings: any;
};

// モデル関連の状態
let models = $derived(modelStore.models);

// コンポーネントがマウントされたらモデルを明示的に読み込む
onMount(async () => {
  await modelStore.loadModels();
});

// フォーム状態
let selectedModel = $state<ModelType | null>(null);
let modelFormVisible = $state(false);

// 新規モデルとAPIキーのフォーム状態
let modelForm = $state<ModelFormType>({
  displayName: '',
  provider: 'openai',
  modelName: '',
  endpoint: '', // デフォルトは空文字
  apiKey: '', // 直接APIキーを設定
  systemMessage: null,
  maxInputTokens: 32768,
  maxOutputTokens: 8096,
  settings: {},
});

// モデル編集モードかどうか
let isEditMode = $state(false);

// プロバイダーのオプション
const providerOptions = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'google-genai', label: 'Google GenAI' },
];

// モデル編集/追加モーダルを開く
function openModelForm(model: ModelType | null = null) {
  if (model) {
    // 編集モード
    modelForm = {
      displayName: model.displayName,
      provider: model.provider,
      modelName: model.modelName,
      endpoint: model.endpoint,
      apiKey: '',
      systemMessage: model.systemMessage,
      maxInputTokens: model.maxInputTokens,
      maxOutputTokens: model.maxOutputTokens,
      settings: typeof model.settings === 'object' ? model.settings : {},
    };

    // APIキーはセキュリティ上の理由から編集時は空にする
    modelForm.apiKey = '';

    isEditMode = true;
    selectedModel = model;
  } else {
    // 新規作成モード
    modelForm = {
      displayName: '',
      provider: 'openai',
      modelName: '',
      endpoint: '', // デフォルトは空文字
      apiKey: '',
      systemMessage: null,
      maxInputTokens: 32768,
      maxOutputTokens: 8096,
      settings: {},
    };
    isEditMode = false;
    selectedModel = null;
  }
  modelFormVisible = true;
}

// プロバイダー変更時の処理
function handleProviderChange() {
  // エンドポイントは空文字に設定（デフォルトエンドポイントを使用）
  modelForm.endpoint = '';
}

// モデル保存処理
async function saveModel() {
  try {
    // APIキー自体はモデルに保存しない（サーバーサイドで処理される）
    const { apiKey, ...modelData } = modelForm;

    const modelToSave = {
      ...modelData,
      apiKeyName: null, // サーバーサイドで自動設定される
      // APIキーが空でない場合のみ含める
      ...(apiKey && apiKey.trim() !== '' ? { apiKey } : {}),
    };

    if (isEditMode && selectedModel) {
      // 既存モデルの更新
      await modelStore.updateModel(selectedModel.id, modelToSave);
    } else {
      // 新規モデルの追加
      await modelStore.addModel(modelToSave);
    }

    // APIキーステータスを含む最新のLLM一覧を再読み込み
    await modelStore.loadModels();

    // フォームをリセットして閉じる
    resetModelForm();
  } catch (error) {
    console.error('モデルの保存に失敗しました:', error);
    // エラーの場合もフォームは閉じる
    resetModelForm();
  }
}

// モデル削除処理
async function deleteModel(id: string) {
  if (confirm('このモデルを削除してもよろしいですか？')) {
    try {
      await modelStore.removeModel(id);
      // 削除後に一覧を再読み込み
      await modelStore.loadModels();
    } catch (error) {
      console.error('モデルの削除に失敗しました:', error);
    }
  }
}

// モデルフォームをリセット
function resetModelForm() {
  modelFormVisible = false;
  modelForm = {
    displayName: '',
    provider: 'openai',
    modelName: '',
    endpoint: '', // デフォルトは空文字
    apiKey: '',
    systemMessage: null,
    maxInputTokens: 32768,
    maxOutputTokens: 8096,
    settings: {},
  };
  isEditMode = false;
  selectedModel = null;
}

// モデル設定のリセット
function resetModelSettings() {
  if (confirm('モデル設定をデフォルトにリセットしてもよろしいですか？')) {
    modelStore.resetSettings();
  }
}
</script>

<div class="p-4 space-y-8 text-gray-900 dark:text-white">
  <div>
    <h2 class="text-2xl font-semibold mb-4">LLMモデル設定</h2>

    <!-- モデル一覧 -->
    <div class="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
      <div class="flex justify-between items-center mb-4">
        <h3 class="text-lg font-medium">登録済みモデル</h3>
        <button
          onclick={() => openModelForm()}
          class="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          新規モデル追加
        </button>
      </div>

      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
          <thead>
            <tr>
              <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">名前</th>
              <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">プロバイダー</th>
              <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">モデルID</th>
              <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">APIキー</th>
              <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">操作</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
            {#each models as model (model.id)}
              <tr class="hover:bg-gray-50 dark:hover:bg-gray-750">
                <td class="px-4 py-2 whitespace-nowrap">{model.displayName}</td>
                <td class="px-4 py-2 whitespace-nowrap">{model.provider}</td>
                <td class="px-4 py-2 whitespace-nowrap">{model.modelName}</td>
                <td class="px-4 py-2 whitespace-nowrap">
                  {#if model.hasApiKey}
                    <span class="px-2 py-1 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 rounded-full text-xs font-semibold"
                    >🔒 設定済み</span>
                  {:else}
                    <span class="px-2 py-1 bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 rounded-full text-xs font-semibold">未設定</span>
                  {/if}
                </td>
                <td class="px-4 py-2 whitespace-nowrap text-sm font-medium space-x-2">
                  <button
                    onclick={() => openModelForm(model)}
                    class="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    編集
                  </button>
                  <button
                    onclick={() => deleteModel(model.id)}
                    class="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
                  >
                    削除
                  </button>
                </td>
              </tr>
            {/each}

            {#if models.length === 0}
              <tr>
                <td colspan="6" class="px-4 py-4 text-center text-gray-500 dark:text-gray-400">
                  登録されているモデルはありません
                </td>
              </tr>
            {/if}
          </tbody>
        </table>
      </div>

      <div class="mt-4 text-right">
        <button
          onclick={resetModelSettings}
          class="text-sm text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-300"
        >
          モデル設定をリセット
        </button>
      </div>
    </div>

    <!-- モデル追加/編集フォーム (モーダル) -->
    <Modal
      isOpen={modelFormVisible}
      onClose={resetModelForm}
      title={isEditMode ? 'モデルを編集' : '新規モデル追加'}
      maxWidth="max-w-2xl"
    >
      <div class="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
        <!-- モデル名 -->
        <div>
          <label for="model-name" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            表示名
          </label>
          <input
            id="model-name"
            type="text"
            bind:value={modelForm.displayName}
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
            placeholder="管理しやすい名前を自由に入力（例：私のGPT-4o）"
          />
        </div>

        <!-- プロバイダー -->
        <div>
          <label for="model-provider" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            プロバイダー
          </label>
          <select
            id="model-provider"
            bind:value={modelForm.provider}
            onchange={handleProviderChange}
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
          >
            {#each providerOptions as option (option.value)}
              <option value={option.value}>{option.label}</option>
            {/each}
          </select>
        </div>

        <!-- モデル名 -->
        <div>
          <label for="model-id" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            モデル名
          </label>
          <input
            id="model-id"
            type="text"
            bind:value={modelForm.modelName}
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
            placeholder="モデル名（例：gpt-4o-2024-11-20）"
          />
        </div>

        <!-- エンドポイント -->
        <div>
          <label for="model-endpoint" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            エンドポイント（オプション）
          </label>
          <input
            id="model-endpoint"
            type="text"
            bind:value={modelForm.endpoint}
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
            placeholder="カスタムエンドポイントURL（空の場合はデフォルトエンドポイントを使用）"
          />
          <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
            空の場合は{providerOptions.find((p) => p.value === modelForm.provider)?.label || modelForm.provider}のデフォルトエンドポイントが使用されます
          </p>
        </div>

        <!-- APIキー値 -->
        <div>
          <div class="flex items-center gap-2 mb-1">
            <label for="api-key" class="text-sm font-medium text-gray-700 dark:text-gray-300">
              APIキー
            </label>
            {#if modelForm.provider === 'local'}
              <span class="px-2 py-1 bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200 rounded-full text-xs font-semibold">オプション</span>
            {:else if isEditMode && selectedModel?.hasApiKey}
              <span class="px-2 py-1 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 rounded-full text-xs font-semibold">🔒 設定済み</span>
            {/if}
          </div>
          <input
            id="api-key"
            type="password"
            bind:value={modelForm.apiKey}
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
            placeholder={modelForm.provider === 'local'
            ? 'ローカルモデルの場合は空でも可'
            : isEditMode && selectedModel?.hasApiKey
            ? '現在のAPIキーを保持（変更する場合のみ入力）'
            : 'APIキー値を入力'}
          />
          <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
            🔒 APIキーはサーバーサイドで暗号化保存されます。{isEditMode && selectedModel?.hasApiKey ? '空の場合は現在のAPIキーが保持されます。' : ''}
          </p>
        </div>

        <!-- システムメッセージ -->
        <div>
          <label for="system-message" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            システムメッセージ（オプション）
          </label>
          <textarea
            id="system-message"
            bind:value={modelForm.systemMessage}
            rows="4"
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
            placeholder="システムプロンプトのデフォルトメッセージ"
          ></textarea>
          <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
            このメッセージはモデルに送信される最初のメッセージとして使用されます。
          </p>
        </div>

        <!-- 最大入力トークン数 -->
        <div>
          <label for="max-input-tokens" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            最大入力トークン数
          </label>
          <input
            id="max-input-tokens"
            type="number"
            bind:value={modelForm.maxInputTokens}
            min="1"
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
          />
        </div>

        <!-- 最大出力トークン数 -->
        <div>
          <label for="max-output-tokens" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            最大出力トークン数
          </label>
          <input
            id="max-output-tokens"
            type="number"
            bind:value={modelForm.maxOutputTokens}
            min="1"
            class="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
          />
        </div>
      </div>

      {#snippet footer()}
        <div class="flex justify-end space-x-3">
          <button
            onclick={resetModelForm}
            class="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            キャンセル
          </button>
          <button
            onclick={saveModel}
            class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
            disabled={!modelForm.displayName || !modelForm.provider || !modelForm.modelName
            || (modelForm.provider !== 'local' && !modelForm.apiKey && !(isEditMode && selectedModel?.hasApiKey))}
          >
            {isEditMode ? '更新' : '追加'}
          </button>
        </div>
      {/snippet}
    </Modal>
  </div>
</div>
