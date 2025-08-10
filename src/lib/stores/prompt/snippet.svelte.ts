import { browser } from '$app/environment';
import type { PromptSnippet } from '@prisma/client';
import { validatePromptSnippet, sanitizeText } from '$lib/services/assistant/prompt-validation';

/**
 * プロンプトスニペット管理ストア
 */
class SnippetStore {
  // リアクティブな状態
  snippets = $state<PromptSnippet[]>([]);
  loading = $state<boolean>(false);
  error = $state<string | null>(null);
  isInitialized = $state<boolean>(false);

  // 派生状態
  builtinSnippets = $derived.by(() => {
    return this.snippets.filter((snippet) => snippet.isBuiltIn);
  });

  userSnippets = $derived.by(() => {
    return this.snippets.filter((snippet) => !snippet.isBuiltIn);
  });

  /**
   * スニペット一覧を読み込み
   */
  async loadSnippets() {
    if (!browser) return;

    try {
      this.loading = true;
      this.error = null;

      // APIからスニペット一覧を取得
      const response = await fetch('/api/prompt-snippets');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'スニペットの読み込みに失敗しました');
      }

      this.snippets = data.snippets;
      this.isInitialized = true;
    } catch (error) {
      console.error('スニペットの読み込みに失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
    } finally {
      this.loading = false;
    }
  }

  /**
   * スニペットを名前で取得
   */
  getSnippetByName(name: string): PromptSnippet | undefined {
    return this.snippets.find((snippet) => snippet.name === name);
  }

  /**
   * 新しいスニペットを追加
   */
  async addSnippet(snippetData: Omit<PromptSnippet, 'id' | 'createdAt' | 'updatedAt'>): Promise<PromptSnippet | null> {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // バリデーション
      const validation = validatePromptSnippet({
        name: snippetData.name,
        expandedText: snippetData.expandedText,
        category: snippetData.category,
      });

      if (!validation.isValid) {
        this.error = validation.error || 'バリデーションエラー';
        return null;
      }

      // データのサニタイズ
      const sanitizedData = {
        ...snippetData,
        name: sanitizeText(snippetData.name),
        expandedText: snippetData.expandedText.trim(),
        category: snippetData.category ? sanitizeText(snippetData.category) : null,
      };

      // APIを使ってスニペットを作成
      const response = await fetch('/api/prompt-snippets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sanitizedData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'スニペットの追加に失敗しました');
      }

      // ストアを更新
      this.snippets = [...this.snippets, data.snippet];
      return data.snippet;
    } catch (error) {
      console.error('スニペットの追加に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    } finally {
      this.loading = false;
    }
  }

  /**
   * スニペットを更新
   */
  async updateSnippet(id: string, snippetData: Partial<Omit<PromptSnippet, 'id' | 'createdAt' | 'updatedAt'>>): Promise<PromptSnippet | null> {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // 更新データのバリデーション
      if (snippetData.name || snippetData.expandedText || snippetData.category !== undefined) {
        const currentSnippet = this.snippets.find((s) => s.id === id);
        if (currentSnippet) {
          const updatedSnippetData = {
            name: snippetData.name ?? currentSnippet.name,
            expandedText: snippetData.expandedText ?? currentSnippet.expandedText,
            category: snippetData.category !== undefined ? snippetData.category : currentSnippet.category,
          };

          const validation = validatePromptSnippet(updatedSnippetData);
          if (!validation.isValid) {
            this.error = validation.error || 'バリデーションエラー';
            return null;
          }
        }
      }

      // データのサニタイズ
      const sanitizedData: any = {};
      if (snippetData.name !== undefined) sanitizedData.name = sanitizeText(snippetData.name);
      if (snippetData.expandedText !== undefined) sanitizedData.expandedText = snippetData.expandedText.trim();
      if (snippetData.category !== undefined) sanitizedData.category = snippetData.category ? sanitizeText(snippetData.category) : null;

      // APIを使ってスニペットを更新
      const response = await fetch(`/api/prompt-snippets/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sanitizedData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'スニペットの更新に失敗しました');
      }

      // ストアを更新
      this.snippets = this.snippets.map((snippet) => snippet.id === id ? data.snippet : snippet);

      return data.snippet;
    } catch (error) {
      console.error('スニペットの更新に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    } finally {
      this.loading = false;
    }
  }

  /**
   * スニペットを削除
   */
  async removeSnippet(id: string): Promise<boolean> {
    if (!browser) return false;

    try {
      this.loading = true;
      this.error = null;

      // 組み込みスニペットの削除チェック
      const snippet = this.snippets.find((s) => s.id === id);
      if (snippet?.isBuiltIn) {
        throw new Error('組み込みスニペットは削除できません');
      }

      // APIを使ってスニペットを削除
      const response = await fetch(`/api/prompt-snippets/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'スニペットの削除に失敗しました');
      }

      // ストアを更新
      this.snippets = this.snippets.filter((snippet) => snippet.id !== id);

      return true;
    } catch (error) {
      console.error('スニペットの削除に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return false;
    } finally {
      this.loading = false;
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
    this.snippets = [];
    this.loading = false;
    this.error = null;
    this.isInitialized = false;
  }
}

// シングルトンインスタンスとしてエクスポート
export const snippetStore = new SnippetStore();
