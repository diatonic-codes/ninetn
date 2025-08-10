import { error } from '@sveltejs/kit';
import { promises as fs } from 'fs';
import path from 'path';
import { getAttachmentDir } from '$lib/services/attachment/file-service';
import type { RequestHandler } from './$types';

/**
 * アタッチメントのサムネイル画像を取得
 */
export const GET: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    if (!id) {
      throw error(400, 'アタッチメントIDが必要です');
    }

    // サムネイルファイルのパスを構築
    const attachmentDir = getAttachmentDir(id);
    const thumbnailPath = path.join(attachmentDir, 'thumbnail.jpg');

    try {
      // ファイルの存在確認
      await fs.access(thumbnailPath);

      // ファイルを読み込み
      const imageBuffer = await fs.readFile(thumbnailPath);

      return new Response(new Uint8Array(imageBuffer), {
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'public, max-age=86400', // 1日キャッシュ
        },
      });
    } catch {
      // サムネイルが存在しない場合は404
      throw error(404, 'サムネイルが見つかりません');
    }
  } catch (err) {
    console.error('サムネイル取得エラー:', err);
    if (err && typeof err === 'object' && 'status' in err) {
      throw err;
    }
    throw error(500, '不明なエラーが発生しました');
  }
};
