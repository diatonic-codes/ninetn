import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { llmRepository } from '$lib/services/db/repository';
import { apiKeyStorage } from '$lib/services/server-api-key-storage';

/**
 * LLMモデル設定の取得（APIキー設定状態含む）
 */
export const GET: RequestHandler = async () => {
  try {
    const llms = await llmRepository.findAll();

    // 各LLMのAPIキー設定状態を確認
    const llmsWithKeyStatus = await Promise.all(
      llms.map(async (llm) => {
        const hasApiKey = llm.apiKeyName ? await apiKeyStorage.hasAPIKey(llm.apiKeyName) : false;
        return {
          ...llm,
          hasApiKey,
        };
      }),
    );

    return json({
      llms: llmsWithKeyStatus,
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
 * 新規LLMモデル設定の作成
 */
export const POST: RequestHandler = async ({ request }) => {
  try {
    const requestData = await request.json();

    // バリデーション
    const { displayName, provider, modelName } = requestData;
    if (!displayName || !provider || !modelName) {
      return json({
        error: '表示名、プロバイダー、モデル名は必須です',
        success: false,
      }, { status: 400 });
    }

    // まずLLMモデル設定を作成（IDを取得するため）
    const llm = await llmRepository.create({
      displayName,
      provider,
      modelName,
      apiKeyName: null, // 最初はnull、後で更新
      endpoint: requestData.endpoint,
      systemMessage: requestData.systemMessage,
      maxInputTokens: requestData.maxInputTokens || 32768,
      maxOutputTokens: requestData.maxOutputTokens || 8092,
      settings: requestData.settings || {},
    });

    // APIキーが提供されている場合は、LLMのIDをキー名として保存
    if (requestData.apiKey && requestData.apiKey.trim() !== '') {
      const apiKeyName = `llm_${llm.id}`;
      const saveResult = await apiKeyStorage.setAPIKey(apiKeyName, requestData.apiKey);

      if (!saveResult) {
        // APIキー保存に失敗した場合、作成したLLMを削除
        await llmRepository.delete(llm.id);
        return json({
          error: 'APIキーの保存に失敗しました',
          success: false,
        }, { status: 500 });
      }

      // LLMにAPIキー名を設定
      const updatedLlm = await llmRepository.update(llm.id, {
        apiKeyName,
      });

      console.log(`API key saved for LLM '${llm.id}' with key name '${apiKeyName}'`);

      return json({
        llm: updatedLlm,
        success: true,
      }, { status: 201 });
    }

    return json({
      llm,
      success: true,
    }, { status: 201 });
  } catch (error) {
    console.error('LLMモデル設定の作成中にエラーが発生しました', error);
    return json({
      error: 'LLMモデル設定の作成に失敗しました',
      success: false,
    }, { status: 500 });
  }
};
