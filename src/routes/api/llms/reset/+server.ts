import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { llmRepository } from '$lib/services/db/repository';

/**
 * LLMモデル設定をリセット
 * 既存のLLMモデルをすべて削除します
 */
export const POST: RequestHandler = async () => {
  try {
    // 既存のLLMモデルをすべて削除
    await llmRepository.deleteMany({});

    // 空のLLMリストを返す
    return json({
      llms: [],
      success: true,
    });
  } catch (error) {
    console.error('LLMモデル設定リセット中にエラーが発生しました', error);
    return json({
      error: 'LLMモデル設定のリセットに失敗しました',
      success: false,
    }, { status: 500 });
  }
};
