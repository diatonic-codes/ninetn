import { json } from '@sveltejs/kit';
import { MemoRepository } from '$lib/services/db/repository/memo-repository';
import type { RequestHandler } from './$types';
import type { Memo } from '@prisma/client';

const memoRepository = new MemoRepository();

/**
 * 特定のメモを取得
 */
export const GET: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    const memo = await memoRepository.findById(id);

    if (!memo) {
      return json({ error: 'メモが見つかりません' }, { status: 404 });
    }

    return json({ memo });
  } catch (error) {
    console.error('メモ取得エラー:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラー' },
      { status: 500 },
    );
  }
};

/**
 * メモを更新
 */
export const PATCH: RequestHandler = async ({ params, request }) => {
  try {
    const { id } = params;
    const data = await request.json();

    // メモの存在チェック
    const existingMemo = await memoRepository.findById(id);
    if (!existingMemo) {
      return json({ error: 'メモが見つかりません' }, { status: 404 });
    }

    // メモタイプの検証（変更がある場合）
    if (data.type && !['user', 'assistant', 'api'].includes(data.type)) {
      return json({ error: '無効なメモタイプです' }, { status: 400 });
    }

    // 更新可能なフィールドを型安全に定義
    type UpdateMemoData = Partial<Pick<Memo, 'content' | 'type' | 'channelId' | 'isRememo' | 'isHidden' | 'isSecret' | 'metadata'>>;
    const updateData: UpdateMemoData = {};

    if (data.content !== undefined) updateData.content = data.content;
    if (data.type !== undefined) updateData.type = data.type;
    if (data.channelId !== undefined) updateData.channelId = data.channelId;
    if (data.metadata !== undefined) updateData.metadata = data.metadata;
    if (data.isRememo !== undefined) updateData.isRememo = data.isRememo;
    if (data.isHidden !== undefined) updateData.isHidden = data.isHidden;
    if (data.isSecret !== undefined) updateData.isSecret = data.isSecret;

    // 少なくとも1つのフィールドが更新されるか確認
    if (Object.keys(updateData).length === 0) {
      return json({ error: '更新するフィールドがありません' }, { status: 400 });
    }

    // メモを更新
    const updatedMemo = await memoRepository.update(id, updateData);

    return json({ memo: updatedMemo });
  } catch (error) {
    console.error('メモ更新エラー:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラー' },
      { status: 500 },
    );
  }
};

/**
 * メモを削除
 */
export const DELETE: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    // メモの存在チェック
    const existingMemo = await memoRepository.findById(id);
    if (!existingMemo) {
      return json({ error: 'メモが見つかりません' }, { status: 404 });
    }

    // メモを削除
    await memoRepository.delete(id);

    return json({ success: true });
  } catch (error) {
    console.error('メモ削除エラー:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラー' },
      { status: 500 },
    );
  }
};
