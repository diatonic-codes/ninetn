// ドラフトメモ承認API
import { json } from '@sveltejs/kit';
import { DraftMemoRepository } from '$lib/services/db/repository';
import { processAttachmentsInBackground } from '$lib/services/attachment';
import { prisma } from '$lib/services/db/client';
import type { RequestHandler } from './$types';

const draftMemoRepository = new DraftMemoRepository();

// ドラフトメモを承認してメモに変換
export const POST: RequestHandler = async ({ params, request }) => {
  try {
    const { id } = params;
    const body = await request.json();
    const { content } = body; // 編集されたコンテンツを受け取る

    // ドラフトメモを取得
    const draftMemo = await draftMemoRepository.findById(id);

    if (!draftMemo) {
      return json(
        { error: 'ドラフトメモが見つかりません' },
        { status: 404 },
      );
    }

    if (draftMemo.approvalStatus !== 'pending') {
      return json(
        { error: '既に処理済みのドラフトメモです' },
        { status: 400 },
      );
    }

    // contentが提供された場合は、一時的にドラフトメモのcontentを更新してから承認
    const result = await prisma.$transaction(async (tx) => {
      if (content !== undefined && content !== draftMemo.content) {
        // 一時的にcontentを更新
        await draftMemoRepository.update(id, { content }, { tx });
      }
      // トランザクションコンテキストを渡してネストしたトランザクションを回避
      return await draftMemoRepository.approveDraftWithContext(id, { tx });
    });

    // バックグラウンドでアタッチメント処理を実行
    processAttachmentsInBackground(result.memo).catch((error) => {
      console.error('承認済みメモのアタッチメント処理でエラーが発生しました:', error);
    });

    return json({ memo: result.memo, approvedDraft: result.approvedDraft });
  } catch (error) {
    console.error('ドラフトメモ承認エラー:', error);
    return json(
      { error: 'ドラフトメモの承認に失敗しました' },
      { status: 500 },
    );
  }
};
