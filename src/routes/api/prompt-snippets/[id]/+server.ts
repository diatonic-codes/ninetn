import { json } from '@sveltejs/kit';
import { PromptSnippetRepository } from '$lib/services/db/repository';
import type { RequestHandler } from './$types';

const snippetRepository = new PromptSnippetRepository();

// PATCH: スニペット更新
export const PATCH: RequestHandler = async ({ params, request }) => {
  try {
    const { id } = params;
    const data = await request.json();

    // 名前変更の場合は重複チェック
    if (data.name) {
      const existing = await snippetRepository.findByName(data.name);
      if (existing && existing.id !== id) {
        return json(
          { error: `スニペット名 "${data.name}" は既に存在します` },
          { status: 409 },
        );
      }
    }

    const updatedData: any = {};
    if (data.name !== undefined) updatedData.name = data.name.trim();
    if (data.expandedText !== undefined) updatedData.expandedText = data.expandedText.trim();
    if (data.category !== undefined) updatedData.category = data.category?.trim() || null;

    const snippet = await snippetRepository.update(id, updatedData);
    return json({ snippet });
  } catch (error) {
    console.error('スニペット更新エラー:', error);
    return json(
      { error: 'スニペットの更新に失敗しました' },
      { status: 500 },
    );
  }
};

// DELETE: スニペット削除
export const DELETE: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    // 組み込みスニペットの削除チェック
    const snippet = await snippetRepository.findById(id);
    if (!snippet) {
      return json(
        { error: 'スニペットが見つかりません' },
        { status: 404 },
      );
    }

    if (snippet.isBuiltIn) {
      return json(
        { error: '組み込みスニペットは削除できません' },
        { status: 403 },
      );
    }

    await snippetRepository.delete(id);
    return json({ success: true });
  } catch (error) {
    console.error('スニペット削除エラー:', error);
    return json(
      { error: 'スニペットの削除に失敗しました' },
      { status: 500 },
    );
  }
};
