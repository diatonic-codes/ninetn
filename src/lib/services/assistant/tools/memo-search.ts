import { z } from 'zod';
import { tool } from '@langchain/core/tools';
import { MemoRepository } from '../../db/repository/memo-repository';
import type { ToolContextProvider } from '../tool-context';

/**
 * メモ検索ツールのファクトリー関数
 * @param contextProvider ツールコンテキストプロバイダー
 * @returns メモ検索ツール
 */
export function createMemoSearchTool(contextProvider: ToolContextProvider) {
  return tool(
    async ({
      query,
      channelIds,
      limit = 20,
    }): Promise<string> => {
      try {
        const memoRepository = new MemoRepository();

        // チャンネルIDの処理: 指定されていない場合はアクティブチャンネルを使用
        let targetChannelIds = channelIds;
        if (!targetChannelIds || targetChannelIds.length === 0) {
          const activeChannelId = contextProvider.getActiveChannelId();
          if (activeChannelId) {
            targetChannelIds = [activeChannelId];
          }
        }

        // 検索オプションの構築（isSecretがtrueのメモは除外）
        const searchOptions = {
          query: query || undefined,
          channelIds: targetChannelIds && targetChannelIds.length > 0 ? targetChannelIds : undefined,
          types: ['user', 'assistant', 'api'] as ('user' | 'assistant' | 'api')[], // 常にすべてのタイプを対象
          limit,
          includeHidden: true, // 常に非表示メモも含める
          includeSecret: false, // AIアシスタントは秘密のメモにアクセスできない
        };

        // メモ検索の実行
        const memos = await memoRepository.searchMemos(searchOptions);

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
          searchQuery: query,
          filters: {
            channelIds: targetChannelIds || [],
            includeHidden: true,
          },
          results: formattedResults,
        });
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return JSON.stringify({
          success: false,
          error: `Error occurred during memo search: ${errorMessage}`,
          results: [],
        });
      }
    },
    {
      name: 'memo_search',
      description:
        'Searches for memos in the database. Supports content-based search and channel filtering. When no channel is specified, the currently active channel is used. Returns results in JSON format with memo information and content.',
      schema: z.object({
        query: z.string().optional().describe('Query string to search memo content (partial match)'),
        channelIds: z.array(z.string()).optional().describe('List of channel IDs to search in (defaults to currently active channel if omitted)'),
        limit: z.number().default(20).describe('Maximum number of results to return (default: 20)'),
      }),
    },
  );
}

/**
 * メモ検索ツール（レガシー）
 * @deprecated createMemoSearchTool(contextProvider) を使用してください
 */
export function memoSearchTool(contextProvider: ToolContextProvider) {
  return createMemoSearchTool(contextProvider);
}
