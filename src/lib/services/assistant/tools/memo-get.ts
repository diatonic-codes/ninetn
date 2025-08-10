import { z } from 'zod';
import { tool } from '@langchain/core/tools';
import { MemoRepository } from '../../db/repository/memo-repository';

/**
 * メモ取得ツールのファクトリー関数
 * @returns メモ取得ツール
 */
export function createMemoGetTool() {
  return tool(
    async ({
      memoId,
    }): Promise<string> => {
      try {
        const memoRepository = new MemoRepository();

        // メモの取得
        const memo = await memoRepository.findById(memoId);

        if (!memo) {
          return JSON.stringify({
            success: false,
            error: `Memo with ID ${memoId} not found`,
            memo: null,
          });
        }

        // 秘密のメモはAIアシスタントからアクセス不可
        if (memo.isSecret) {
          return JSON.stringify({
            success: false,
            error: `Access to secret memo is not allowed`,
            memo: null,
          });
        }

        // 結果のフォーマット
        const formattedMemo = {
          id: memo.id,
          content: memo.content,
          type: memo.type,
          channelId: memo.channelId,
          isRememo: memo.isRememo,
          originalId: memo.originalId,
          isHidden: memo.isHidden,
          hasAttachment: memo.hasAttachment,
          metadata: memo.metadata,
          createdAt: memo.createdAt.toISOString(),
          updatedAt: memo.updatedAt.toISOString(),
        };

        return JSON.stringify({
          success: true,
          memo: formattedMemo,
        });
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return JSON.stringify({
          success: false,
          error: `Error occurred during memo retrieval: ${errorMessage}`,
          memo: null,
        });
      }
    },
    {
      name: 'memo_get',
      description: 'Retrieves a specific memo by its ID. Returns detailed memo information including content, metadata, and relationships.',
      schema: z.object({
        memoId: z.string().describe('ID of the memo to retrieve'),
      }),
    },
  );
}

/**
 * メモ取得ツール（レガシー）
 * @deprecated createMemoGetTool() を使用してください
 */
export function memoGetTool() {
  return createMemoGetTool();
}
