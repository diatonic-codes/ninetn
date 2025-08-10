import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isElectronEnvironment, invokeElectronIPC, type GetActiveChannelIdResponse } from '$lib/services/electron-ipc';

/**
 * ToolContextのランタイム状態を取得するAPI
 * Electron IPCを通じてメインプロセスから現在のactiveChannelIdを取得
 */
export const GET: RequestHandler = async () => {
  try {
    // Electron環境でない場合は空のコンテキストを返す
    if (!isElectronEnvironment()) {
      return json({
        success: true,
        toolContext: {
          activeChannelId: null,
        },
      });
    }

    // メインプロセスからactiveChannelIdを取得
    const result = await invokeElectronIPC<GetActiveChannelIdResponse>('toolContext:getActiveChannelId');

    if (!result?.success) {
      console.error('Failed to get activeChannelId from main process:', result?.error);
      return json({
        success: false,
        error: 'Failed to get tool context from main process',
      }, { status: 500 });
    }

    return json({
      success: true,
      toolContext: {
        activeChannelId: result.activeChannelId,
      },
    });
  } catch (error) {
    console.error('Error in tool-context API:', error);
    return json({
      success: false,
      error: 'Internal server error',
    }, { status: 500 });
  }
};
