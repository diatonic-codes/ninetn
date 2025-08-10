import { json } from '@sveltejs/kit';
import { MemoRepository } from '$lib/services/db/repository';
import { processAttachmentsInBackground } from '$lib/services/attachment';
import type { RequestHandler } from './$types';
import type { Memo } from '@prisma/client';

const memoRepository = new MemoRepository();

/**
 * メモ一覧を取得
 */
export const GET: RequestHandler = async ({ url }) => {
  try {
    const channelId = url.searchParams.get('channelId');
    const skip = parseInt(url.searchParams.get('skip') || '0');
    const take = parseInt(url.searchParams.get('take') || '50');

    if (!channelId) {
      return json({ error: 'channelId が必要です' }, { status: 400 });
    }

    // チャンネルIDによるメモ一覧の取得
    const memos = await memoRepository.findByChannelId(channelId, {
      skip,
      take,
      orderBy: { createdAt: 'desc' },
    });

    return json({ memos });
  } catch (error) {
    console.error('メモ一覧取得エラー:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラー' },
      { status: 500 },
    );
  }
};

/**
 * 新しいメモを作成
 */
export const POST: RequestHandler = async ({ request }) => {
  try {
    const data = await request.json();

    // 必須項目の検証
    if (!data.content) {
      return json({ error: 'メモの内容は必須です' }, { status: 400 });
    }
    if (!data.channelId) {
      return json({ error: 'チャンネルIDは必須です' }, { status: 400 });
    }

    // メモタイプの検証（デフォルトは 'user'）
    if (data.type && !['user', 'assistant', 'api'].includes(data.type)) {
      return json({ error: '無効なメモタイプです' }, { status: 400 });
    }

    // 作成可能なフィールドを型安全に定義
    type CreateMemoData = Pick<Memo, 'channelId' | 'content' | 'type' | 'isHidden' | 'isSecret' | 'isRememo' | 'metadata' | 'originalId' | 'hasAttachment'>;

    const memoData: CreateMemoData = {
      channelId: data.channelId,
      content: data.content,
      type: data.type || 'user',
      metadata: data.metadata || null,
      originalId: data.originalId || null,
      isRememo: data.isRememo || false,
      isHidden: data.isHidden || false,
      isSecret: data.isSecret || false,
      hasAttachment: data.hasAttachment || false,
    };

    // メモを作成（executionIdが存在する場合のみオプションを渡す）
    const memo = await memoRepository.create(
      memoData,
      data.executionId ? { executionId: data.executionId } : undefined,
    );

    // バックグラウンドでアタッチメント処理を開始（awaitしない）
    processAttachmentsInBackground(memo).catch((error) => {
      console.error(`バックグラウンドアタッチメント処理でエラーが発生しました (memo: ${memo.id}):`, error);
    });

    // メモ作成の結果を即座に返す
    return json({ memo }, { status: 201 });
  } catch (error) {
    console.error('メモ作成エラー:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラー' },
      { status: 500 },
    );
  }
};
