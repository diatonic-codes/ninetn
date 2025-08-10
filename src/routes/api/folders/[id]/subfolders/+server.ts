import { json } from '@sveltejs/kit';
import { FolderRepository } from '$lib/services/db/repository/folder-repository';
import type { RequestHandler } from './$types';

// フォルダリポジトリのインスタンス
const folderRepository = new FolderRepository();

/**
 * GET: 親フォルダに属するサブフォルダ一覧を取得
 */
export const GET: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    // サブフォルダを取得
    const folders = await folderRepository.findSubFolders(id);

    return json({ folders });
  } catch (error) {
    console.error('サブフォルダの取得に失敗しました:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラーが発生しました' },
      { status: 500 },
    );
  }
};
