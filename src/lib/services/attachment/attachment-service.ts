import { fetchWebContent, fetchMultipleWebContent, type WebFetchOptions, type WebFetchResult, type WebFetchError } from '../web/fetch-service';

// URL検出の正規表現
const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;

export interface AttachmentProcessResult {
  attachments: WebFetchResult[];
  errors: WebFetchError[];
  processedUrls: string[];
}

export interface AttachmentProcessOptions extends WebFetchOptions {
  maxUrls?: number; // 処理する最大URL数
  blacklistDomains?: string[]; // 処理しないドメインのリスト
  whitelistDomains?: string[]; // 処理するドメインのリスト（指定がある場合はこれ以外処理しない）
}

/**
 * URLが処理対象かどうかをチェックする
 * @param url チェックするURL
 * @param options 処理オプション
 * @returns 処理対象の場合はtrue
 */
function shouldProcessUrl(url: string, options: AttachmentProcessOptions): boolean {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.toLowerCase();

    // ホワイトリストがある場合、それに含まれていない場合は処理しない
    if (options.whitelistDomains && options.whitelistDomains.length > 0) {
      const isWhitelisted = options.whitelistDomains.some((domain) => hostname === domain.toLowerCase() || hostname.endsWith('.' + domain.toLowerCase()));
      if (!isWhitelisted) {
        return false;
      }
    }

    // ブラックリストに含まれている場合は処理しない
    if (options.blacklistDomains && options.blacklistDomains.length > 0) {
      const isBlacklisted = options.blacklistDomains.some((domain) => hostname === domain.toLowerCase() || hostname.endsWith('.' + domain.toLowerCase()));
      if (isBlacklisted) {
        return false;
      }
    }

    return true;
  } catch {
    // URLが無効な場合は処理しない
    return false;
  }
}

/**
 * テキストからURLを抽出する
 * @param text 抽出元のテキスト
 * @param options 処理オプション
 * @returns 抽出されたURL配列
 */
export function extractUrls(text: string, options: AttachmentProcessOptions = {}): string[] {
  const urls = text.match(URL_REGEX) || [];
  const maxUrls = options.maxUrls || 10;

  // 重複を除去し、処理対象のURLのみを抽出
  const uniqueUrls = Array.from(new Set(urls))
    .filter((url) => shouldProcessUrl(url, options))
    .slice(0, maxUrls);

  return uniqueUrls;
}

/**
 * メモのコンテンツからURLを抽出し、Attachmentとして処理する
 * @param content メモのコンテンツ
 * @param options 処理オプション
 * @returns 処理結果
 */
export async function processAttachmentsFromContent(
  content: string,
  options: AttachmentProcessOptions = {},
): Promise<AttachmentProcessResult> {
  const urls = extractUrls(content, options);

  if (urls.length === 0) {
    return {
      attachments: [],
      errors: [],
      processedUrls: [],
    };
  }

  const fetchOptions: WebFetchOptions = {
    cacheDuration: options.cacheDuration,
    timeout: options.timeout,
  };

  const { results, errors } = await fetchMultipleWebContent(urls, fetchOptions);

  return {
    attachments: results,
    errors,
    processedUrls: urls,
  };
}

/**
 * 既存のメモに新しいURLが追加された場合の差分処理
 * @param oldContent 古いコンテンツ
 * @param newContent 新しいコンテンツ
 * @param options 処理オプション
 * @returns 新しく追加されたURLの処理結果
 */
export async function processNewAttachments(
  oldContent: string,
  newContent: string,
  options: AttachmentProcessOptions = {},
): Promise<AttachmentProcessResult> {
  const oldUrls = new Set(extractUrls(oldContent, options));
  const newUrls = extractUrls(newContent, options).filter((url) => !oldUrls.has(url));

  if (newUrls.length === 0) {
    return {
      attachments: [],
      errors: [],
      processedUrls: [],
    };
  }

  const fetchOptions: WebFetchOptions = {
    cacheDuration: options.cacheDuration,
    timeout: options.timeout,
  };

  const { results, errors } = await fetchMultipleWebContent(newUrls, fetchOptions);

  return {
    attachments: results,
    errors,
    processedUrls: newUrls,
  };
}

/**
 * 単一のURLを処理してAttachmentとして取得する
 * @param url 処理するURL
 * @param options 処理オプション
 * @returns 処理結果またはエラー
 */
export async function processSingleAttachment(
  url: string,
  options: AttachmentProcessOptions = {},
): Promise<WebFetchResult | WebFetchError> {
  try {
    if (!shouldProcessUrl(url, options)) {
      return {
        type: 'validation',
        message: 'URL is not allowed to be processed',
        url,
      } as WebFetchError;
    }

    const fetchOptions: WebFetchOptions = {
      cacheDuration: options.cacheDuration,
      timeout: options.timeout,
    };

    return await fetchWebContent(url, fetchOptions);
  } catch (error) {
    return error as WebFetchError;
  }
}

/**
 * Attachmentのプレビュー情報を生成する
 * @param attachment Attachment結果
 * @returns プレビュー用の情報
 */
export function generateAttachmentPreview(attachment: WebFetchResult): {
  title: string;
  description: string;
  url: string;
  siteName: string;
  thumbnailUrl?: string;
  fileType: string;
  fileSize?: string;
} {
  // ファイルタイプの説明を生成
  const fileType = getFileTypeFromContentType(attachment.contentType);

  // ファイルサイズの表示（バイナリデータがある場合）
  const fileSize = attachment.binaryData
    ? `${(attachment.binaryData.length / 1024).toFixed(1)} KB`
    : undefined;

  // 説明文をコンテンツタイプに応じて調整
  let description = attachment.excerpt || '';
  if (!description && attachment.content) {
    // PDFや画像の場合は特別な説明を生成
    if (attachment.contentType.includes('application/pdf')) {
      const pageCount = attachment.metadata?.pageCount;
      description = `PDFドキュメント${pageCount ? ` (${pageCount}ページ)` : ''}`;
    } else if (attachment.contentType.includes('image/')) {
      description = `画像ファイル (${attachment.contentType})`;
    } else {
      description = attachment.content.slice(0, 200);
    }
  }

  if (description.length > 200) {
    description = description.slice(0, 200) + '...';
  }

  return {
    title: attachment.title,
    description,
    url: attachment.url,
    siteName: attachment.siteName,
    thumbnailUrl: attachment.thumbnailCandidates?.[0], // 最初のサムネイル候補を使用
    fileType,
    fileSize,
  };
}

/**
 * Content-Type からファイルタイプの説明を取得する
 * @param contentType MIME タイプ
 * @returns ファイルタイプの説明
 */
function getFileTypeFromContentType(contentType: string): string {
  const lowerType = contentType.toLowerCase();

  if (lowerType.includes('text/html')) return 'Webページ';
  if (lowerType.includes('text/plain')) return 'テキスト';
  if (lowerType.includes('text/markdown')) return 'Markdown';
  if (lowerType.includes('text/csv')) return 'CSV';
  if (lowerType.includes('application/json')) return 'JSON';
  if (lowerType.includes('application/pdf')) return 'PDF';
  if (lowerType.includes('image/jpeg') || lowerType.includes('image/jpg')) return 'JPEG画像';
  if (lowerType.includes('image/png')) return 'PNG画像';
  if (lowerType.includes('image/gif')) return 'GIF画像';
  if (lowerType.includes('image/webp')) return 'WebP画像';
  if (lowerType.includes('image/')) return '画像';
  if (lowerType.includes('text/')) return 'テキスト';

  return 'ファイル';
}

/**
 * Attachmentのテキストコンテンツを検索用に最適化する
 * @param attachment Attachment結果
 * @returns 検索最適化されたテキスト
 */
export function getSearchableText(attachment: WebFetchResult): string {
  const texts = [
    attachment.title,
    attachment.excerpt,
    attachment.content,
    attachment.byline || '',
    attachment.siteName,
  ].filter(Boolean);

  return texts.join(' ').replace(/\s+/g, ' ').trim();
}
