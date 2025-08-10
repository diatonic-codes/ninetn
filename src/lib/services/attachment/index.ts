import { MemoRepository, AttachmentRepository } from '$lib/services/db/repository';
import { processAttachmentsFromContent } from './attachment-service';
import { fetchThumbnailImageFromCandidates } from '$lib/services/web/fetch-service';
import { saveWebContent, saveThumbnail } from './file-service';
import type { Memo } from '@prisma/client';

const memoRepository = new MemoRepository();
const attachmentRepository = new AttachmentRepository();

/**
 * バックグラウンドでアタッチメント処理を実行する関数
 * @param memo 作成されたメモ
 */
export async function processAttachmentsInBackground(memo: Memo): Promise<void> {
  try {
    console.log(`メモ ${memo.id} のアタッチメント処理を開始します`);

    const attachmentResult = await processAttachmentsFromContent(memo.content, {
      maxUrls: 5, // 1つのメモにつき最大5つのURLまで処理
      timeout: 10000, // 10秒でタイムアウト
    });

    if (attachmentResult.attachments.length > 0) {
      const createdAttachments: any[] = [];

      for (const webResult of attachmentResult.attachments) {
        try {
          // アタッチメントを作成
          const attachment = await attachmentRepository.create({
            source: webResult.url,
            title: webResult.title,
            summary: webResult.excerpt,
            type: 'web',
            status: 'success',
            size: webResult.binaryData ? webResult.binaryData.length : null,
            mimeType: webResult.contentType || null,
            errorMessage: null,
            metadata: webResult.metadata || null,
          });

          // ウェブコンテンツを保存
          await saveWebContent(
            attachment.id,
            webResult.url,
            webResult.html || '',
            webResult.content,
            webResult.contentType,
            webResult.binaryData,
          );

          // サムネイル画像を取得・保存
          if (webResult.thumbnailCandidates && webResult.thumbnailCandidates.length > 0) {
            try {
              const thumbnailResult = await fetchThumbnailImageFromCandidates(
                webResult.thumbnailCandidates,
                { maxSize: 500 * 1024, timeout: 5000 },
              );

              if (thumbnailResult) {
                await saveThumbnail(attachment.id, thumbnailResult.buffer);

                // アタッチメントにサムネイル情報を更新（metadataに追加）
                const updatedMetadata = {
                  ...webResult.metadata,
                  thumbnail: {
                    mimeType: thumbnailResult.mimeType,
                    size: thumbnailResult.size,
                    fetchedAt: thumbnailResult.fetchedAt,
                  },
                };

                await attachmentRepository.updateMetadata(attachment.id, updatedMetadata);
              }
            } catch (thumbnailError) {
              console.warn(`サムネイル取得/保存に失敗しました (attachment: ${attachment.id}):`, thumbnailError);
              // サムネイルの失敗はアタッチメント作成全体を失敗させない
            }
          }

          // メモとアタッチメントの関連付け
          await attachmentRepository.createMemoAttachment(memo.id, attachment.id);

          createdAttachments.push(attachment);
        } catch (attachmentError) {
          console.error(`アタッチメント作成に失敗しました (URL: ${webResult.url}):`, attachmentError);
          // 個別のアタッチメント失敗は処理を継続
        }
      }

      // アタッチメントが作成された場合、メモのhasAttachmentフラグを更新
      if (createdAttachments.length > 0) {
        await memoRepository.update(memo.id, { hasAttachment: true });
        console.log(`メモ ${memo.id} に ${createdAttachments.length} 件のアタッチメントを作成しました`);
      }

      // アタッチメント処理でエラーがあった場合の情報もログ出力
      if (attachmentResult.errors.length > 0) {
        console.warn(
          `アタッチメント処理で ${attachmentResult.errors.length} 件のエラーが発生しました:`,
          attachmentResult.errors.map((e) => `${e.url}: ${e.message}`),
        );
      }
    } else {
      console.log(`メモ ${memo.id} にはアタッチメント対象のURLが見つかりませんでした`);
    }
  } catch (attachmentProcessError) {
    console.error(`メモ ${memo.id} のアタッチメント処理中にエラーが発生しました:`, attachmentProcessError);
    // バックグラウンド処理なので、エラーでも処理を停止せず、ログのみ出力
  }
}

// 他のアタッチメント関連の公開API（必要に応じて追加）
export * from './attachment-service';
export * from './file-service';
