import { json } from '@sveltejs/kit';
import { FolderRepository } from '$lib/services/db/repository/folder-repository';
import type { RequestHandler } from './$types';

// フォルダリポジトリのインスタンス
const folderRepository = new FolderRepository();

/**
 * GET: フォルダ一覧を取得
 */
export const GET: RequestHandler = async ({ url }) => {
  try {
    // クエリパラメータからユーザーIDを取得
    const userId = url.searchParams.get('userId');

    if (!userId) {
      return json({ error: 'ユーザーIDが必要です' }, { status: 400 });
    }

    // ユーザーのフォルダ階層を取得
    const folders = await folderRepository.findFolderHierarchy(true);

    return json({ folders });
  } catch (error) {
    console.error('フォルダの取得に失敗しました:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラーが発生しました' },
      { status: 500 },
    );
  }
};

/**
 * POST: 新しいフォルダを作成
 */
export const POST: RequestHandler = async ({ request }) => {
  try {
    // リクエストボディからフォルダデータを取得
    const folderData = await request.json();

    // 必須項目のバリデーション
    if (!folderData.name) {
      return json({ error: 'フォルダ名は必須です' }, { status: 400 });
    }

    // フォルダを作成
    const folder = await folderRepository.create({
      name: folderData.name,
      parentId: folderData.parentId || null,
    });

    return json({ folder }, { status: 201 });
  } catch (error) {
    console.error('フォルダの作成に失敗しました:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラーが発生しました' },
      { status: 500 },
    );
  }
};
