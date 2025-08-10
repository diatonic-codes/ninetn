import { json } from '@sveltejs/kit';
import { PromptTemplateRepository } from '$lib/services/db/repository';
import type { RequestHandler } from './$types';

const templateRepository = new PromptTemplateRepository();

// PATCH: テンプレート更新
export const PATCH: RequestHandler = async ({ params, request }) => {
  try {
    const { id } = params;
    const data = await request.json();

    // 名前変更の場合は重複チェック
    if (data.name) {
      const existing = await templateRepository.findByName(data.name);
      if (existing && existing.id !== id) {
        return json(
          { error: `テンプレート名 "${data.name}" は既に存在します` },
          { status: 409 },
        );
      }
    }

    const updatedData: any = {};
    if (data.name !== undefined) updatedData.name = data.name.trim();
    if (data.expandedText !== undefined) updatedData.expandedText = data.expandedText.trim();
    if (data.category !== undefined) updatedData.category = data.category?.trim() || null;

    const template = await templateRepository.update(id, updatedData);
    return json({ template });
  } catch (error) {
    console.error('テンプレート更新エラー:', error);
    return json(
      { error: 'テンプレートの更新に失敗しました' },
      { status: 500 },
    );
  }
};

// DELETE: テンプレート削除
export const DELETE: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    // 組み込みテンプレートの削除チェック
    const template = await templateRepository.findById(id);
    if (!template) {
      return json(
        { error: 'テンプレートが見つかりません' },
        { status: 404 },
      );
    }

    if (template.isBuiltIn) {
      return json(
        { error: '組み込みテンプレートは削除できません' },
        { status: 403 },
      );
    }

    await templateRepository.delete(id);
    return json({ success: true });
  } catch (error) {
    console.error('テンプレート削除エラー:', error);
    return json(
      { error: 'テンプレートの削除に失敗しました' },
      { status: 500 },
    );
  }
};
