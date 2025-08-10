import { z } from 'zod';
import { tool } from '@langchain/core/tools';
import { MemoRepository } from '../../db/repository/memo-repository';
import { ChannelRepository } from '../../db/repository/channel-repository';
import type { ToolContextProvider } from '../tool-context';

/**
 * メモリスト取得ツールのファクトリー関数
 * @param contextProvider ツールコンテキストプロバイダー
 * @returns メモリスト取得ツール
 */
export function createMemoListTool(contextProvider: ToolContextProvider) {
  return tool(
    async ({
      channelId,
      limit = 50,
      offset = 0,
    }): Promise<string> => {
      try {
        const memoRepository = new MemoRepository();
        const channelRepository = new ChannelRepository();

        // チャンネルIDが指定されていない場合、コンテキストから取得
        const targetChannelId = channelId || contextProvider.getActiveChannelId();
        if (!targetChannelId) {
          return JSON.stringify({
            success: false,
            error: 'No channel ID specified and no active channel is set',
            memos: [],
          });
        }

        // チャンネルの存在確認
        const channel = await channelRepository.findById(targetChannelId);
        if (!channel) {
          return JSON.stringify({
            success: false,
            error: `Specified channel (ID: ${targetChannelId}) not found`,
            memos: [],
          });
        }

        // メモ取得オプションの構築（isSecretがtrueのメモは除外）
        const options = {
          channelIds: [targetChannelId],
          types: ['user', 'assistant', 'api'] as ('user' | 'assistant' | 'api')[],
          limit,
          offset,
          includeHidden: false, // 常に非表示メモは含めない
          includeSecret: false, // AIアシスタントは秘密のメモにアクセスできない
        };

        // メモリストの取得
        const memos = await memoRepository.searchMemos(options);

        // 結果のフォーマット
        const formattedResults = memos.map((memo) => ({
          id: memo.id,
          content: memo.content,
          type: memo.type,
          channelId: memo.channelId,
          isRememo: memo.isRememo,
          originalId: memo.originalId,
          createdAt: memo.createdAt.toISOString(),
          updatedAt: memo.updatedAt.toISOString(),
        }));

        return JSON.stringify({
          success: true,
          count: formattedResults.length,
          channelId: targetChannelId,
          channelName: channel.name,
          pagination: {
            limit,
            offset,
            hasMore: formattedResults.length === limit,
          },
          memos: formattedResults,
        });
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return JSON.stringify({
          success: false,
          error: `Error occurred during memo list retrieval: ${errorMessage}`,
          memos: [],
        });
      }
    },
    {
      name: 'memo_list',
      description:
        'Retrieves a list of memos from a specified channel. When no channel ID is provided, uses the currently active channel. Returns paginated results with memo information.',
      schema: z.object({
        channelId: z.string().optional().describe('Channel ID to retrieve memos from (defaults to currently active channel if omitted)'),
        limit: z.number().default(50).describe('Maximum number of memos to return (default: 50)'),
        offset: z.number().default(0).describe('Number of memos to skip for pagination (default: 0)'),
      }),
    },
  );
}

/**
 * メモリスト取得ツール（レガシー）
 * @deprecated createMemoListTool(contextProvider) を使用してください
 */
export function memoListTool(contextProvider: ToolContextProvider) {
  return createMemoListTool(contextProvider);
}
