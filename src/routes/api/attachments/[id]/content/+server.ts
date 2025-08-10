import { error } from '@sveltejs/kit';
import { promises as fs } from 'fs';
import path from 'path';
import { getAttachmentDir } from '$lib/services/attachment/file-service';
import type { RequestHandler } from './$types';

/**
 * アタッチメントのコンテンツファイルを取得
 */
export const GET: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    if (!id) {
      throw error(400, 'アタッチメントIDが必要です');
    }

    // アタッチメントディレクトリのパスを取得
    const attachmentDir = getAttachmentDir(id);
    const metadataPath = path.join(attachmentDir, 'metadata.json');

    try {
      // メタデータファイルを読み込んで元のファイル名と MIME タイプを取得
      const metadataContent = await fs.readFile(metadataPath, 'utf-8');
      const metadata = JSON.parse(metadataContent);

      // 元ファイルのパスを構築
      const ext = path.extname(metadata.originalName);
      const originalPath = path.join(attachmentDir, `original${ext}`);

      // ファイルの存在確認
      await fs.access(originalPath);

      // ファイルを読み込み
      const fileBuffer = await fs.readFile(originalPath);

      return new Response(new Uint8Array(fileBuffer), {
        headers: {
          'Content-Type': metadata.mimeType || 'application/octet-stream',
          'Cache-Control': 'public, max-age=86400', // 1日キャッシュ
          'Content-Disposition': `inline; filename="${metadata.originalName}"`,
        },
      });
    } catch (fileError) {
      console.error('ファイル読み込みエラー:', fileError);
      throw error(404, 'ファイルが見つかりません');
    }
  } catch (err) {
    console.error('アタッチメントコンテンツ取得エラー:', err);
    if (err && typeof err === 'object' && 'status' in err) {
      throw err;
    }
    throw error(500, '不明なエラーが発生しました');
  }
};
