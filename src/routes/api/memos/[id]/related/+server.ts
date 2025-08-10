import { json } from '@sveltejs/kit';
import { MemoRepository } from '$lib/services/db/repository';
import type { RequestHandler } from './$types';

const memoRepository = new MemoRepository();

/**
 * 指定されたメモから派生した関連メモ（ReMemo）一覧を取得
 */
export const GET: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    if (!id) {
      return json({ error: 'メモIDが必要です' }, { status: 400 });
    }

    // このメモを元にしたReMemoを取得
    const relatedMemos = await memoRepository.findByOriginalId(id);

    return json({ memos: relatedMemos });
  } catch (error) {
    console.error('関連メモ取得エラー:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラー' },
      { status: 500 },
    );
  }
};
