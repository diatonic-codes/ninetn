import { browser } from '$app/environment';
import type { PromptTemplate } from '@prisma/client';
import { validatePromptTemplate, sanitizeText } from '$lib/services/assistant/prompt-validation';

/**
 * プロンプトテンプレート管理ストア
 */
class TemplateStore {
  // リアクティブな状態
  templates = $state<PromptTemplate[]>([]);
  loading = $state<boolean>(false);
  error = $state<string | null>(null);
  isInitialized = $state<boolean>(false);

  // 派生状態
  builtinTemplates = $derived.by(() => {
    return this.templates.filter((template) => template.isBuiltIn);
  });

  userTemplates = $derived.by(() => {
    return this.templates.filter((template) => !template.isBuiltIn);
  });

  /**
   * テンプレート一覧を読み込み
   */
  async loadTemplates() {
    if (!browser) return;

    try {
      this.loading = true;
      this.error = null;

      // APIからテンプレート一覧を取得
      const response = await fetch('/api/prompt-templates');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'テンプレートの読み込みに失敗しました');
      }

      this.templates = data.templates;
      this.isInitialized = true;
    } catch (error) {
      console.error('テンプレートの読み込みに失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
    } finally {
      this.loading = false;
    }
  }

  /**
   * テンプレートを名前で取得
   */
  getTemplateByName(name: string): PromptTemplate | undefined {
    return this.templates.find((template) => template.name === name);
  }

  /**
   * 新しいテンプレートを追加
   */
  async addTemplate(templateData: Omit<PromptTemplate, 'id' | 'createdAt' | 'updatedAt'>): Promise<PromptTemplate | null> {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // バリデーション
      const validation = validatePromptTemplate({
        name: templateData.name,
        expandedText: templateData.expandedText,
        category: templateData.category,
      });

      if (!validation.isValid) {
        this.error = validation.error || 'バリデーションエラー';
        return null;
      }

      // データのサニタイズ
      const sanitizedData = {
        ...templateData,
        name: sanitizeText(templateData.name),
        expandedText: templateData.expandedText.trim(), // 展開テキストはHTMLエスケープしない
        category: templateData.category ? sanitizeText(templateData.category) : null,
      };

      // APIを使ってテンプレートを作成
      const response = await fetch('/api/prompt-templates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sanitizedData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'テンプレートの追加に失敗しました');
      }

      // ストアを更新
      this.templates = [...this.templates, data.template];
      return data.template;
    } catch (error) {
      console.error('テンプレートの追加に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    } finally {
      this.loading = false;
    }
  }

  /**
   * テンプレートを更新
   */
  async updateTemplate(id: string, templateData: Partial<Omit<PromptTemplate, 'id' | 'createdAt' | 'updatedAt'>>): Promise<PromptTemplate | null> {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // 更新データのバリデーション（存在する場合のみ）
      if (templateData.name || templateData.expandedText || templateData.category !== undefined) {
        const currentTemplate = this.templates.find((t) => t.id === id);
        if (currentTemplate) {
          const updatedTemplateData = {
            name: templateData.name ?? currentTemplate.name,
            expandedText: templateData.expandedText ?? currentTemplate.expandedText,
            category: templateData.category !== undefined ? templateData.category : currentTemplate.category,
          };

          const validation = validatePromptTemplate(updatedTemplateData);
          if (!validation.isValid) {
            this.error = validation.error || 'バリデーションエラー';
            return null;
          }
        }
      }

      // データのサニタイズ
      const sanitizedData: any = {};
      if (templateData.name !== undefined) sanitizedData.name = sanitizeText(templateData.name);
      if (templateData.expandedText !== undefined) sanitizedData.expandedText = templateData.expandedText.trim();
      if (templateData.category !== undefined) sanitizedData.category = templateData.category ? sanitizeText(templateData.category) : null;

      // APIを使ってテンプレートを更新
      const response = await fetch(`/api/prompt-templates/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sanitizedData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'テンプレートの更新に失敗しました');
      }

      // ストアを更新
      this.templates = this.templates.map((template) => template.id === id ? data.template : template);

      return data.template;
    } catch (error) {
      console.error('テンプレートの更新に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    } finally {
      this.loading = false;
    }
  }

  /**
   * テンプレートを削除
   */
  async removeTemplate(id: string): Promise<boolean> {
    if (!browser) return false;

    try {
      this.loading = true;
      this.error = null;

      // 組み込みテンプレートの削除チェック
      const template = this.templates.find((t) => t.id === id);
      if (template?.isBuiltIn) {
        throw new Error('組み込みテンプレートは削除できません');
      }

      // APIを使ってテンプレートを削除
      const response = await fetch(`/api/prompt-templates/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'テンプレートの削除に失敗しました');
      }

      // ストアを更新
      this.templates = this.templates.filter((template) => template.id !== id);

      return true;
    } catch (error) {
      console.error('テンプレートの削除に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return false;
    } finally {
      this.loading = false;
    }
  }

  /**
   * プレースホルダーを抽出
   */
  extractPlaceholders(text: string): string[] {
    const placeholderRegex = /\{([^}]+)\}/g;
    const placeholders: string[] = [];
    let match: RegExpExecArray | null;

    while ((match = placeholderRegex.exec(text)) !== null) {
      if (!placeholders.includes(match[1])) {
        placeholders.push(match[1]);
      }
    }

    return placeholders;
  }

  /**
   * テンプレートをプレビュー
   */
  previewTemplate(template: string, values: Record<string, string> = {}): string {
    let preview = template;
    const placeholders = this.extractPlaceholders(template);

    for (const placeholder of placeholders) {
      const value = values[placeholder] || `{${placeholder}}`;
      preview = preview.replace(new RegExp(`\\{${placeholder}\\}`, 'g'), value);
    }

    return preview;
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
    this.templates = [];
    this.loading = false;
    this.error = null;
    this.isInitialized = false;
  }
}

// シングルトンインスタンスとしてエクスポート
export const templateStore = new TemplateStore();
