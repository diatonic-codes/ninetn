import { json } from '@sveltejs/kit';
import { PromptSnippetRepository } from '$lib/services/db/repository';
import { validatePromptSnippet, sanitizeText } from '$lib/services/assistant/prompt-validation';
import type { RequestHandler } from './$types';

const snippetRepository = new PromptSnippetRepository();

// GET: 全スニペット取得
export const GET: RequestHandler = async () => {
  try {
    const snippets = await snippetRepository.findAll();
    return json({ snippets });
  } catch (error) {
    console.error('スニペット取得エラー:', error);
    return json(
      { error: 'スニペットの取得に失敗しました' },
      { status: 500 },
    );
  }
};

// POST: 新規スニペット作成
export const POST: RequestHandler = async ({ request }) => {
  try {
    const data = await request.json();

    // 詳細バリデーション
    const validation = validatePromptSnippet({
      name: data.name || '',
      expandedText: data.expandedText || '',
      category: data.category,
    });

    if (!validation.isValid) {
      return json(
        { error: validation.error },
        { status: 400 },
      );
    }

    // 名前の重複チェック
    const existing = await snippetRepository.findByName(data.name.trim());
    if (existing) {
      return json(
        { error: `スニペット名 "${data.name.trim()}" は既に存在します` },
        { status: 409 },
      );
    }

    // データのサニタイズ
    const sanitizedData = {
      name: sanitizeText(data.name),
      expandedText: data.expandedText.trim(),
      category: data.category ? sanitizeText(data.category) : null,
      isBuiltIn: data.isBuiltIn || false,
    };

    const snippet = await snippetRepository.create(sanitizedData);

    return json({ snippet }, { status: 201 });
  } catch (error) {
    console.error('スニペット作成エラー:', error);
    return json(
      { error: 'スニペットの作成に失敗しました' },
      { status: 500 },
    );
  }
};
