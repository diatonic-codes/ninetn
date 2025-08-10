import { z } from 'zod';
import { tool } from '@langchain/core/tools';
import { DraftMemoRepository } from '../../db/repository/draft-memo-repository';
import { ChannelRepository } from '../../db/repository/channel-repository';
import { MemoRepository } from '../../db/repository/memo-repository';
import type { ToolContextProvider } from '../tool-context';

/**
 * メモ作成ツールのファクトリー関数
 * @param contextProvider ツールコンテキストプロバイダー
 * @returns メモ作成ツール
 */
export function createMemoCreateTool(contextProvider: ToolContextProvider) {
  return tool(
    async ({
      content,
      channelId,
      metadata,
      originalId,
    }): Promise<string> => {
      try {
        const draftMemoRepository = new DraftMemoRepository();
        const channelRepository = new ChannelRepository();
        const memoRepository = new MemoRepository();

        // チャンネルIDが指定されていない場合、コンテキストから取得
        const targetChannelId = channelId || contextProvider.getActiveChannelId();
        if (!targetChannelId) {
          return JSON.stringify({
            success: false,
            error: 'No channel ID specified and no active channel is set',
            memo: null,
          });
        }
        // チャンネルの存在確認
        const channel = await channelRepository.findById(targetChannelId);
        if (!channel) {
          return JSON.stringify({
            success: false,
            error: `Specified channel (ID: ${targetChannelId}) not found`,
            memo: null,
          });
        }

        // 元メモの存在確認（ReMemoの場合）
        if (originalId) {
          const originalMemo = await memoRepository.findById(originalId);
          if (!originalMemo) {
            return JSON.stringify({
              success: false,
              error: `Specified original memo (ID: ${originalId}) not found`,
              memo: null,
            });
          }
        }

        // ドラフトメモの作成
        const draftMemoData = {
          content,
          channelId: targetChannelId,
          type: 'assistant' as const,
          metadata: metadata ? (typeof metadata === 'string' ? JSON.parse(metadata) : metadata) : null,
          originalId: originalId || null,
          isRememo: !!originalId, // originalIdがあればtrue
          hasAttachment: false,
          approvalStatus: 'pending' as const,
        };

        const draftMemo = await draftMemoRepository.create(draftMemoData);

        // 結果のフォーマット
        const result = {
          success: true,
          message: 'Memo created successfully. Waiting for user approval.',
          memo: {
            id: draftMemo.id,
            content: draftMemo.content,
            type: draftMemo.type,
            channelId: draftMemo.channelId,
            channelName: channel.name,
            isRememo: draftMemo.isRememo,
            originalId: draftMemo.originalId,
            metadata: draftMemo.metadata,
            createdAt: draftMemo.createdAt.toISOString(),
            updatedAt: draftMemo.updatedAt.toISOString(),
          },
        };

        return JSON.stringify(result);
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return JSON.stringify({
          success: false,
          error: `Error occurred during memo creation: ${errorMessage}`,
          memo: null,
        });
      }
    },
    {
      name: 'memo_create',
      description:
        'Creates a new memo by AI assistant. Created memos require user approval and will be saved as regular memos after approval. Channel ID is optional, and the currently active channel is used when omitted.',
      schema: z.object({
        content: z.string().min(1).describe('Memo content (Markdown format)'),
        channelId: z.string().optional().describe('Channel ID to create memo in (defaults to currently active channel if omitted)'),
        metadata: z.union([z.string(), z.record(z.any())]).optional().describe('Metadata related to the memo (JSON string or object)'),
        originalId: z.string().optional().describe('Original memo ID for ReMemo'),
      }),
    },
  );
}

/**
 * メモ作成ツール（レガシー）
 * @deprecated createMemoCreateTool(contextProvider) を使用してください
 */
export function memoCreateTool(contextProvider: ToolContextProvider) {
  return createMemoCreateTool(contextProvider);
}
