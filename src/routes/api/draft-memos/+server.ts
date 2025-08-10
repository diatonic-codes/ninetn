// ドラフトメモAPI
import { json } from '@sveltejs/kit';
import { DraftMemoRepository } from '$lib/services/db/repository';
import type { RequestHandler } from './$types';
import type { DraftMemo } from '@prisma/client';

const draftMemoRepository = new DraftMemoRepository();

// ドラフトメモを検索条件付きで取得
export const GET: RequestHandler = async ({ url }) => {
  try {
    const searchParams = url.searchParams;
    const where: any = {};

    // 承認ステータスでフィルタ
    const approvalStatus = searchParams.get('approvalStatus');
    if (approvalStatus) {
      where.approvalStatus = approvalStatus;
    }

    // チャンネルIDでフィルタ
    const channelId = searchParams.get('channelId');
    if (channelId) {
      where.channelId = channelId;
    }

    // メモタイプでフィルタ
    const type = searchParams.get('type');
    if (type) {
      where.type = type;
    }

    const draftMemos = await draftMemoRepository.findMany(
      where,
      { orderBy: { createdAt: 'desc' } },
    );

    return json(draftMemos);
  } catch (error) {
    console.error('ドラフトメモ取得エラー:', error);
    return json(
      { error: 'ドラフトメモの取得に失敗しました' },
      { status: 500 },
    );
  }
};

// 新しいドラフトメモを作成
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

    // 承認ステータスの検証（デフォルトは 'pending'）
    if (data.approvalStatus && !['pending', 'approved', 'rejected'].includes(data.approvalStatus)) {
      return json({ error: '無効な承認ステータスです' }, { status: 400 });
    }

    // 作成可能なフィールドを型安全に定義
    type CreateDraftMemoData = Omit<DraftMemo, 'id' | 'createdAt' | 'updatedAt'>;

    const draftMemoData: CreateDraftMemoData = {
      channelId: data.channelId,
      content: data.content,
      type: data.type || 'user',
      approvalStatus: data.approvalStatus || 'pending',
      metadata: data.metadata || null,
      originalId: data.originalId || null,
      isRememo: data.isRememo || false,
      hasAttachment: data.hasAttachment || false,
    };

    // ドラフトメモを作成
    const draftMemo = await draftMemoRepository.create(draftMemoData);

    return json({ draftMemo }, { status: 201 });
  } catch (error) {
    console.error('ドラフトメモ作成エラー:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラー' },
      { status: 500 },
    );
  }
};
