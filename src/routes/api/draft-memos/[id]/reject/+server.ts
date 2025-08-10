// ドラフトメモ拒否API
import { json } from '@sveltejs/kit';
import { DraftMemoRepository } from '$lib/services/db/repository';
import type { RequestHandler } from './$types';

const draftMemoRepository = new DraftMemoRepository();

// ドラフトメモを拒否
export const POST: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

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

    // ドラフトメモのステータスを拒否に更新
    const updatedDraftMemo = await draftMemoRepository.rejectDraft(id);

    return json({ draftMemo: updatedDraftMemo });
  } catch (error) {
    console.error('ドラフトメモ拒否エラー:', error);
    return json(
      { error: 'ドラフトメモの拒否に失敗しました' },
      { status: 500 },
    );
  }
};
