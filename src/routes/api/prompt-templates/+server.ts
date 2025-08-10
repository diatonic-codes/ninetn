import { json } from '@sveltejs/kit';
import { PromptTemplateRepository } from '$lib/services/db/repository';
import { validatePromptTemplate, sanitizeText } from '$lib/services/assistant/prompt-validation';
import type { RequestHandler } from './$types';

const templateRepository = new PromptTemplateRepository();

// GET: 全テンプレート取得
export const GET: RequestHandler = async () => {
  try {
    const templates = await templateRepository.findAll();
    return json({ templates });
  } catch (error) {
    console.error('テンプレート取得エラー:', error);
    return json(
      { error: 'テンプレートの取得に失敗しました' },
      { status: 500 },
    );
  }
};

// POST: 新規テンプレート作成
export const POST: RequestHandler = async ({ request }) => {
  try {
    const data = await request.json();

    // 詳細バリデーション
    const validation = validatePromptTemplate({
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
    const existing = await templateRepository.findByName(data.name.trim());
    if (existing) {
      return json(
        { error: `テンプレート名 "${data.name.trim()}" は既に存在します` },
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

    const template = await templateRepository.create(sanitizedData);

    return json({ template }, { status: 201 });
  } catch (error) {
    console.error('テンプレート作成エラー:', error);
    return json(
      { error: 'テンプレートの作成に失敗しました' },
      { status: 500 },
    );
  }
};
