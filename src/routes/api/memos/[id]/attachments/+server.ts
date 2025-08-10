import { json } from '@sveltejs/kit';
import { AttachmentRepository } from '$lib/services/db/repository';
import { loadExtractedText, loadAttachmentFile } from '$lib/services/attachment/file-service';
import type { RequestHandler } from './$types';

const attachmentRepository = new AttachmentRepository();

/**
 * メモに関連するアタッチメント一覧を取得
 * テキスト内容とサムネイル情報も含める
 */
export const GET: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    if (!id) {
      return json({ error: 'メモIDが必要です' }, { status: 400 });
    }

    // メモに関連するアタッチメントを取得
    const attachments = await attachmentRepository.findByMemoId(id);

    // 各アタッチメントに対してテキスト内容とファイル情報を追加
    const enrichedAttachments = await Promise.all(
      attachments.map(async (attachment) => {
        const fileInfo = await loadAttachmentFile(attachment.id);
        const extractedText = await loadExtractedText(attachment.id);

        return {
          ...attachment,
          extractedText: extractedText || null,
          hasThumbnail: !!fileInfo?.thumbnailPath,
          thumbnailPath: fileInfo?.thumbnailPath || null,
        };
      }),
    );

    return json({ attachments: enrichedAttachments });
  } catch (error) {
    console.error('アタッチメント一覧取得エラー:', error);
    return json(
      { error: error instanceof Error ? error.message : '不明なエラー' },
      { status: 500 },
    );
  }
};
