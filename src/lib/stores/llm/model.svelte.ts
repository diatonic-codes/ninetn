import { browser } from '$app/environment';
import type { LLM } from '@prisma/client';

// APIから返されるLLMの型（hasApiKeyを含む）
type LLMWithKeyStatus = LLM & {
  hasApiKey?: boolean;
};

/**
 * LLMモデル管理ストア
 */
class ModelStore {
  // リアクティブな状態
  models = $state<LLMWithKeyStatus[]>([]);
  currentModelId = $state<string | null>(null);
  loading = $state<boolean>(false);
  error = $state<string | null>(null);
  isInitialized = $state<boolean>(false);

  currentModel = $derived.by(() => {
    if (!this.currentModelId) return null;
    return this.models.find((model) => model.id === this.currentModelId) || null;
  });

  /**
   * モデル一覧を読み込み
   */
  async loadModels() {
    if (!browser) return;

    try {
      this.loading = true;
      this.error = null;

      // localStorageから前回選択したモデルIDを取得
      const savedModelId = localStorage.getItem('ninetn_current_model_id');

      // APIからモデル一覧を取得
      const response = await fetch('/api/llms');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'モデルの読み込みに失敗しました');
      }

      this.models = data.llms;
      this.isInitialized = true;

      // 保存されていたモデルIDがあり、そのモデルが存在する場合はそれを選択
      if (savedModelId && this.models.find((m) => m.id === savedModelId)) {
        this.currentModelId = savedModelId;
      } // そうでなければ、モデルがある場合は最初のモデルを選択
      else if (this.models.length > 0) {
        this.currentModelId = this.models[0].id;
      } // モデルがない場合はnull
      else {
        this.currentModelId = null;
      }
    } catch (error) {
      console.error('モデルの読み込みに失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
    } finally {
      this.loading = false;
    }
  }

  /**
   * モデルをIDで取得
   */
  getModelById(id: string): LLMWithKeyStatus | undefined {
    return this.models.find((model) => model.id === id);
  }

  /**
   * 新しいモデルを追加
   */
  async addModel(modelData: Omit<LLM, 'id' | 'createdAt' | 'updatedAt'> & { apiKey?: string }): Promise<LLMWithKeyStatus | null> {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // APIを使ってモデルを作成
      const response = await fetch('/api/llms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(modelData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'モデルの追加に失敗しました');
      }

      // ストアを更新
      this.models = [...this.models, data.llm];
      return data.llm;
    } catch (error) {
      console.error('モデルの追加に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    } finally {
      this.loading = false;
    }
  }

  /**
   * モデルを更新
   */
  async updateModel(id: string, modelData: Partial<Omit<LLM, 'id' | 'createdAt' | 'updatedAt'>> & { apiKey?: string }): Promise<LLMWithKeyStatus | null> {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // APIを使ってモデルを更新
      const response = await fetch(`/api/llms/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(modelData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'モデルの更新に失敗しました');
      }

      // ストアを更新
      this.models = this.models.map((model) => model.id === id ? data.llm : model);

      return data.llm;
    } catch (error) {
      console.error('モデルの更新に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    } finally {
      this.loading = false;
    }
  }

  /**
   * モデルを削除
   */
  async removeModel(id: string): Promise<boolean> {
    if (!browser) return false;

    try {
      this.loading = true;
      this.error = null;

      // APIを使ってモデルを削除
      const response = await fetch(`/api/llms/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'モデルの削除に失敗しました');
      }

      // ストアを更新
      this.models = this.models.filter((model) => model.id !== id);

      return true;
    } catch (error) {
      console.error('モデルの削除に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return false;
    } finally {
      this.loading = false;
    }
  }

  /**
   * モデル設定をリセット
   * すべてのモデルを削除します
   */
  async resetSettings(): Promise<boolean> {
    if (!browser) return false;

    try {
      this.loading = true;
      this.error = null;

      // APIを使ってモデル設定をリセット
      const response = await fetch('/api/llms/reset', {
        method: 'POST',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'モデル設定のリセットに失敗しました');
      }

      // 空のモデル一覧に更新
      this.models = [];
      this.currentModelId = null;

      // localStorageからも削除
      if (browser) {
        localStorage.removeItem('ninetn_current_model_id');
      }

      return true;
    } catch (error) {
      console.error('モデル設定のリセットに失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return false;
    } finally {
      this.loading = false;
    }
  }

  /**
   * 現在のモデルを設定
   * @param modelId モデルID
   */
  setCurrentModel(modelId: string | null) {
    this.currentModelId = modelId;

    // ブラウザ環境の場合、localStorage に保存
    if (browser && modelId) {
      localStorage.setItem('ninetn_current_model_id', modelId);
    } else if (browser) {
      // nullの場合は削除
      localStorage.removeItem('ninetn_current_model_id');
    }
  }

  /**
   * エラー状態をクリア
   */
  clearError() {
    this.error = null;
  }

  /**
   * ストアをリセット
   */
  reset() {
    this.models = [];
    this.currentModelId = null;
    this.loading = false;
    this.error = null;
    this.isInitialized = false;
  }
}

// シングルトンインスタンスとしてエクスポート
export const modelStore = new ModelStore();
