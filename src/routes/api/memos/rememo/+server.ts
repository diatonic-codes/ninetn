import { json } from '@sveltejs/kit';
import { MemoRepository } from '$lib/services/db/repository/memo-repository';
import { processAttachmentsInBackground } from '$lib/services/attachment';
import type { RequestHandler } from './$types';

const memoRepository = new MemoRepository();

/**
 * ReMemo作成API
 * 元のメモを参照する新しいメモを作成します
 */
export const POST: RequestHandler = async ({ request }) => {
  try {
    const data = await request.json();

    // 必須項目のバリデーション
    if (!data.originalId) {
      return json({ error: '元メモIDは必須です' }, { status: 400 });
    }
    if (!data.content) {
      return json({ error: 'メモの内容は必須です' }, { status: 400 });
    }

    // 元メモの存在確認
    const originalMemo = await memoRepository.findById(data.originalId);
    if (!originalMemo) {
      return json({ error: '元メモが見つかりません' }, { status: 404 });
    }

    // チャンネルIDが指定されていなければ元メモのチャンネルIDを使用
    const channelId = data.channelId || originalMemo.channelId;

    // 新しいReMemoを作成
    const newMemo = await memoRepository.createReMemo(
      data.originalId,
      data.content,
      channelId,
    );

    // バックグラウンドでアタッチメント処理を実行
    processAttachmentsInBackground(newMemo).catch((error) => {
      console.error('ReMemoのアタッチメント処理でエラーが発生しました:', error);
    });

    // 元メモを再取得して最新の状態を取得（rememosを含む）
    const updatedOriginalMemo = await memoRepository.findById(data.originalId, {
      include: {
        rememos: true,
      },
    });

    return json({
      newMemo,
      original: updatedOriginalMemo,
    }, { status: 201 });
  } catch (error) {
    console.error('ReMemo作成エラー:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラー' },
      { status: 500 },
    );
  }
};
