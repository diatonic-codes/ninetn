import { json } from '@sveltejs/kit';
import { MemoRepository } from '$lib/services/db/repository/memo-repository';
import type { RequestHandler } from './$types';

const memoRepository = new MemoRepository();

/**
 * メモ検索API
 */
export const GET: RequestHandler = async ({ url }) => {
  try {
    // クエリパラメータの取得
    const query = url.searchParams.get('query');
    const channelId = url.searchParams.get('channelId');
    const channelIds = url.searchParams.getAll('channelIds');
    const types = url.searchParams.getAll('types');
    const tagIds = url.searchParams.getAll('tagIds');
    const startDate = url.searchParams.get('startDate') ? new Date(url.searchParams.get('startDate')!) : undefined;
    const endDate = url.searchParams.get('endDate') ? new Date(url.searchParams.get('endDate')!) : undefined;
    const limit = url.searchParams.get('limit') ? parseInt(url.searchParams.get('limit')!) : 50;
    const offset = url.searchParams.get('offset') ? parseInt(url.searchParams.get('offset')!) : 0;
    const includeHidden = url.searchParams.get('includeHidden') === 'true';

    // クエリか他の検索条件のいずれかが必須
    if (!query?.trim() && !channelId && channelIds.length === 0 && types.length === 0 && tagIds.length === 0) {
      return json({ error: '検索条件が指定されていません' }, { status: 400 });
    }

    // メモタイプの検証
    const validTypes = ['user', 'assistant', 'api'];
    const invalidTypes = types.filter((type) => !validTypes.includes(type));
    if (invalidTypes.length > 0) {
      return json({ error: `無効なメモタイプです: ${invalidTypes.join(', ')}` }, { status: 400 });
    }

    // 検索オプションの構築
    const searchOptions = {
      query: query || undefined,
      channelIds: channelId ? [channelId, ...channelIds] : channelIds.length > 0 ? channelIds : undefined,
      types: types.length > 0 ? types as ('user' | 'assistant' | 'api')[] : undefined,
      tagIds: tagIds.length > 0 ? tagIds : undefined,
      startDate,
      endDate,
      limit,
      offset,
      includeHidden,
    };

    // 高度な検索の実行
    const memos = await memoRepository.searchMemos(searchOptions);

    return json({ memos });
  } catch (error) {
    console.error('検索エラー:', error);
    return json({ error: '検索の実行中にエラーが発生しました' }, { status: 500 });
  }
};
