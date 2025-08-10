import { json } from '@sveltejs/kit';
import { FolderRepository } from '$lib/services/db/repository/folder-repository';
import type { RequestHandler } from './$types';

// フォルダリポジトリのインスタンス
const folderRepository = new FolderRepository();

/**
 * GET: 特定のフォルダ情報を取得
 */
export const GET: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    // IDからフォルダを検索
    const folder = await folderRepository.findById(id);

    if (!folder) {
      return json({ error: 'フォルダが見つかりません' }, { status: 404 });
    }

    return json({ folder });
  } catch (error) {
    console.error('フォルダ情報の取得に失敗しました:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラーが発生しました' },
      { status: 500 },
    );
  }
};

/**
 * PATCH: フォルダ情報を更新
 */
export const PATCH: RequestHandler = async ({ request, params }) => {
  try {
    const { id } = params;
    const updateData = await request.json();

    // フォルダの更新
    const updatedFolder = await folderRepository.update(id, updateData);

    return json({ folder: updatedFolder });
  } catch (error) {
    console.error('フォルダの更新に失敗しました:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラーが発生しました' },
      { status: 500 },
    );
  }
};

/**
 * DELETE: フォルダを削除
 */
export const DELETE: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    // フォルダを削除
    await folderRepository.delete(id);

    return json({ success: true });
  } catch (error) {
    console.error('フォルダの削除に失敗しました:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラーが発生しました' },
      { status: 500 },
    );
  }
};
