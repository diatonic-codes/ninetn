import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { apiKeyStorage } from '$lib/services/server-api-key-storage';

/**
 * APIキーの設定状態確認API
 */
export const GET: RequestHandler = async ({ url }) => {
  try {
    const apiKeyName = url.searchParams.get('name');

    if (!apiKeyName) {
      return json({
        error: 'API key name is required',
        success: false,
      }, { status: 400 });
    }

    const exists = await apiKeyStorage.hasAPIKey(apiKeyName);

    return json({
      exists,
      success: true,
    });
  } catch (error) {
    console.error('APIキー設定状態の確認中にエラーが発生しました', error);
    return json({
      error: 'APIキー設定状態の確認に失敗しました',
      success: false,
    }, { status: 500 });
  }
};

/**
 * 新規APIキーの保存
 */
export const POST: RequestHandler = async ({ request }) => {
  try {
    const requestData = await request.json();
    const { apiKeyName, apiKey } = requestData;

    if (!apiKeyName || !apiKey) {
      return json({
        error: 'API key name and key are required',
        success: false,
      }, { status: 400 });
    }

    const saveResult = await apiKeyStorage.setAPIKey(apiKeyName, apiKey);

    if (!saveResult) {
      return json({
        error: 'APIキーの保存に失敗しました',
        success: false,
      }, { status: 500 });
    }

    return json({
      success: true,
    });
  } catch (error) {
    console.error('APIキーの保存中にエラーが発生しました', error);
    return json({
      error: 'APIキーの保存に失敗しました',
      success: false,
    }, { status: 500 });
  }
};

/**
 * APIキーの削除
 */
export const DELETE: RequestHandler = async ({ url }) => {
  try {
    const apiKeyName = url.searchParams.get('name');

    if (!apiKeyName) {
      return json({
        error: 'API key name is required',
        success: false,
      }, { status: 400 });
    }

    const removeResult = await apiKeyStorage.removeAPIKey(apiKeyName);

    if (!removeResult) {
      return json({
        error: 'APIキーの削除に失敗しました',
        success: false,
      }, { status: 500 });
    }

    return json({
      success: true,
    });
  } catch (error) {
    console.error('APIキーの削除中にエラーが発生しました', error);
    return json({
      error: 'APIキーの削除に失敗しました',
      success: false,
    }, { status: 500 });
  }
};
