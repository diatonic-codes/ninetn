import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { llmRepository } from '$lib/services/db/repository';
import { apiKeyStorage } from '$lib/services/server-api-key-storage';

/**
 * 特定のLLMモデル設定の取得
 */
export const GET: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;
    const llm = await llmRepository.findById(id);

    if (!llm) {
      return json({
        error: '指定されたLLMモデル設定が見つかりません',
        success: false,
      }, { status: 404 });
    }

    return json({
      llm,
      success: true,
    });
  } catch (error) {
    console.error('LLMモデル設定の取得中にエラーが発生しました', error);
    return json({
      error: 'LLMモデル設定の取得に失敗しました',
      success: false,
    }, { status: 500 });
  }
};

/**
 * LLMモデル設定の更新
 */
export const PUT: RequestHandler = async ({ params, request }) => {
  try {
    const { id } = params;
    const requestData = await request.json();

    // 存在チェック
    const existingLlm = await llmRepository.findById(id);
    if (!existingLlm) {
      return json({
        error: '指定されたLLMモデル設定が見つかりません',
        success: false,
      }, { status: 404 });
    }

    // バリデーション
    const { displayName, provider, modelName } = requestData;
    if (!displayName || !provider || !modelName) {
      return json({
        error: '表示名、プロバイダー、モデル名は必須です',
        success: false,
      }, { status: 400 });
    }

    // APIキーが提供されている場合は保存または更新
    let apiKeyName = existingLlm.apiKeyName;
    if (requestData.apiKey && requestData.apiKey.trim() !== '') {
      if (!apiKeyName) {
        // 新しいAPIキー名を生成
        apiKeyName = `llm_${id}`;
      }

      const saveResult = await apiKeyStorage.setAPIKey(apiKeyName, requestData.apiKey);
      if (!saveResult) {
        return json({
          error: 'APIキーの保存に失敗しました',
          success: false,
        }, { status: 500 });
      }

      console.log(`API key updated for LLM '${id}' with key name '${apiKeyName}'`);
    }

    // LLMモデル設定の更新
    const llm = await llmRepository.update(id, {
      displayName,
      provider,
      modelName,
      apiKeyName,
      endpoint: requestData.endpoint,
      systemMessage: requestData.systemMessage,
      maxInputTokens: requestData.maxInputTokens,
      maxOutputTokens: requestData.maxOutputTokens,
      settings: requestData.settings,
    });

    return json({
      llm,
      success: true,
    });
  } catch (error) {
    console.error('LLMモデル設定の更新中にエラーが発生しました', error);
    return json({
      error: 'LLMモデル設定の更新に失敗しました',
      success: false,
    }, { status: 500 });
  }
};

/**
 * LLMモデル設定の削除
 */
export const DELETE: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    // 存在チェック
    const existingLlm = await llmRepository.findById(id);
    if (!existingLlm) {
      return json({
        error: '指定されたLLMモデル設定が見つかりません',
        success: false,
      }, { status: 404 });
    }

    // APIキーも削除
    if (existingLlm.apiKeyName) {
      const removeResult = await apiKeyStorage.removeAPIKey(existingLlm.apiKeyName);
      if (removeResult) {
        console.log(`API key '${existingLlm.apiKeyName}' removed for deleted LLM '${id}'`);
      }
    }

    // LLMモデル設定の削除
    const deletedLlm = await llmRepository.delete(id);

    return json({
      llm: deletedLlm,
      success: true,
    });
  } catch (error) {
    console.error('LLMモデル設定の削除中にエラーが発生しました', error);
    return json({
      error: 'LLMモデル設定の削除に失敗しました',
      success: false,
    }, { status: 500 });
  }
};
