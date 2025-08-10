import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import robotsParser from 'robots-parser';
import { URL } from 'url';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

// メモリ内キャッシュ（実際のプロダクションでは適切なキャッシュソリューションを使用すべきです）
const cache: Record<string, { content: WebFetchResult; timestamp: number }> = {};
const CACHE_TTL = 3600 * 1000; // 1時間（ミリ秒）

// robots.txtキャッシュ
const robotsCache: Record<string, { robots: ReturnType<typeof robotsParser>; timestamp: number }> = {};
const ROBOTS_CACHE_TTL = 24 * 3600 * 1000; // 24時間（ミリ秒）

// ユーザーエージェント
const USER_AGENT = 'Mozilla/5.0 (compatible; Ninetn/1.0; +https://github.com/example/ninetn)';

// 簡易的なレート制限の実装（ドメインごとの最後のアクセス時間を記録）
const lastAccessTime: Record<string, number> = {};
const MIN_REQUEST_INTERVAL = 1000; // 同一ドメインへのリクエスト間隔（ミリ秒）

export interface WebFetchResult {
  title: string;
  html?: string; // 元のHTMLコンテンツ（HTMLファイルの場合のみ）
  content: string; // 抽出された本文またはテキストコンテンツ
  excerpt: string;
  url: string;
  siteName: string;
  byline: string | null;
  length: number;
  fetchedAt: string;
  contentType: string; // MIME タイプ
  binaryData?: Buffer; // バイナリデータ（画像、PDF等）
  thumbnailCandidates?: string[]; // サムネイル候補画像URLの配列（呼び出し元が選択・ダウンロード・保存）
  metadata?: Record<string, any>; // 追加のメタデータ（og:*, twitter:*, その他のメタタグ）
}

export interface WebFetchOptions {
  cacheDuration?: number; // キャッシュ期間（ミリ秒）
  timeout?: number; // タイムアウト時間（ミリ秒）
}

export interface WebFetchError {
  type: 'network' | 'parsing' | 'robots' | 'validation' | 'timeout';
  message: string;
  url: string;
}

/**
 * robots.txtをチェックして、URLがクロール可能かどうかを確認する
 * @param url 確認するURL
 * @returns クロール可能な場合はtrue、そうでない場合はfalse
 */
async function checkRobotsTxt(url: string): Promise<boolean> {
  try {
    const parsedUrl = new URL(url);
    const robotsUrl = `${parsedUrl.protocol}//${parsedUrl.hostname}/robots.txt`;
    const hostname = parsedUrl.hostname;

    // キャッシュをチェック
    const now = Date.now();
    if (robotsCache[hostname] && now - robotsCache[hostname].timestamp < ROBOTS_CACHE_TTL) {
      const isAllowed = robotsCache[hostname].robots.isAllowed(url, USER_AGENT);
      return isAllowed !== undefined ? isAllowed : true;
    }

    // robots.txtを取得
    const response = await fetch(robotsUrl, {
      headers: { 'User-Agent': USER_AGENT },
    });

    if (!response.ok) {
      // robots.txtが見つからない場合はクロールを許可（一般的な慣習）
      if (response.status === 404) {
        const emptyRobots = robotsParser(robotsUrl, '');
        robotsCache[hostname] = { robots: emptyRobots, timestamp: now };
        return true;
      }
      return true; // その他のエラーの場合、保守的に許可
    }

    const robotsTxt = await response.text();
    const robots = robotsParser(robotsUrl, robotsTxt);

    // キャッシュに保存
    robotsCache[hostname] = { robots, timestamp: now };

    const isAllowed = robots.isAllowed(url, USER_AGENT);
    return isAllowed !== undefined ? isAllowed : true;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.warn(`robots.txtのチェック中にエラーが発生しました: ${errorMessage}`);
    return true; // エラー時は保守的にアクセスを許可
  }
}

/**
 * ドメインごとのレート制限を適用する
 * @param url リクエスト対象のURL
 */
async function applyRateLimit(url: string): Promise<void> {
  const parsedUrl = new URL(url);
  const hostname = parsedUrl.hostname;

  const now = Date.now();
  const lastAccess = lastAccessTime[hostname] || 0;
  const timeSinceLastAccess = now - lastAccess;

  if (timeSinceLastAccess < MIN_REQUEST_INTERVAL) {
    // 前回のアクセスからの経過時間が短い場合、待機
    const waitTime = MIN_REQUEST_INTERVAL - timeSinceLastAccess;
    await new Promise((resolve) => setTimeout(resolve, waitTime));
  }

  // アクセス時間を更新
  lastAccessTime[hostname] = Date.now();
}

/**
 * Content-Type から処理タイプを判定する
 * @param contentType Content-Type ヘッダーの値
 * @returns 処理タイプ
 */
function getContentProcessingType(contentType: string): 'html' | 'text' | 'pdf' | 'image' | 'binary' {
  const lowerType = contentType.toLowerCase();

  if (lowerType.includes('text/html') || lowerType.includes('application/xhtml')) {
    return 'html';
  }

  if (
    lowerType.includes('text/')
    || lowerType.includes('application/json')
    || lowerType.includes('application/javascript')
    || lowerType.includes('application/xml')
  ) {
    return 'text';
  }

  if (lowerType.includes('application/pdf')) {
    return 'pdf';
  }

  if (lowerType.includes('image/')) {
    return 'image';
  }

  return 'binary';
}

/**
 * URLの妥当性を検証する
 * @param url 検証するURL
 * @throws {WebFetchError} URLが無効な場合
 */
function validateUrl(url: string): URL {
  try {
    const parsedUrl = new URL(url);
    // httpかhttpsのみ許可
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('Only HTTP and HTTPS protocols are supported');
    }
    return parsedUrl;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw {
      type: 'validation',
      message: `Invalid URL - ${errorMessage}`,
      url,
    } as WebFetchError;
  }
}

/**
 * テキストコンテンツを処理する
 * @param textContent テキストコンテンツ
 * @param contentType Content-Type
 * @param url URL
 * @returns WebFetchResult
 */
function processTextContent(textContent: string, contentType: string, url: string): WebFetchResult {
  const parsedUrl = new URL(url);
  let title = 'Untitled';
  let processedContent = textContent;

  // JSON の場合は整形
  if (contentType.includes('application/json')) {
    try {
      const jsonObj = JSON.parse(textContent);
      processedContent = JSON.stringify(jsonObj, null, 2);
      title = `JSON Document - ${parsedUrl.hostname}`;
    } catch {
      // JSON パース失敗時はそのまま
    }
  } else if (contentType.includes('text/csv')) {
    title = `CSV Document - ${parsedUrl.hostname}`;
  } else if (contentType.includes('text/markdown')) {
    title = `Markdown Document - ${parsedUrl.hostname}`;
  } else {
    title = `Text Document - ${parsedUrl.hostname}`;
  }

  return {
    title,
    content: processedContent,
    excerpt: processedContent.slice(0, 200) + (processedContent.length > 200 ? '...' : ''),
    url,
    siteName: parsedUrl.hostname,
    byline: null,
    length: processedContent.length,
    fetchedAt: new Date().toISOString(),
    contentType,
    metadata: { originalContentType: contentType },
  };
}

/**
 * 画像コンテンツを処理する
 * @param buffer 画像データ
 * @param contentType Content-Type
 * @param url URL
 * @returns WebFetchResult
 */
function processImageContent(buffer: Buffer, contentType: string, url: string): WebFetchResult {
  const parsedUrl = new URL(url);
  const fileName = parsedUrl.pathname.split('/').pop() || 'image';

  return {
    title: `Image: ${fileName}`,
    content: `画像ファイル: ${fileName} (${(buffer.length / 1024).toFixed(1)} KB)`,
    excerpt: `画像ファイル: ${contentType}`,
    url,
    siteName: parsedUrl.hostname,
    byline: null,
    length: buffer.length,
    fetchedAt: new Date().toISOString(),
    contentType,
    binaryData: buffer,
    metadata: {
      originalContentType: contentType,
      fileSize: buffer.length,
      fileName,
    },
  };
}

/**
 * PDFコンテンツを処理する
 * @param buffer PDFデータ
 * @param contentType Content-Type
 * @param url URL
 * @returns WebFetchResult
 */
async function processPdfContent(buffer: Buffer, contentType: string, url: string): Promise<WebFetchResult> {
  const parsedUrl = new URL(url);
  const fileName = parsedUrl.pathname.split('/').pop() || 'document.pdf';

  try {
    // pdfjs-dist を動的にインポート（ブラウザ環境でのみ動作するため）
    // const pdfjsLib = await import('pdfjs-dist');

    // pdfjs-dist を使用してPDFを解析
    const pdfDocument = await pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      verbosity: 0, // ログ出力を抑制
    }).promise;

    let extractedText = '';
    const numPages = pdfDocument.numPages;

    // 各ページからテキストを抽出
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      try {
        const page = await pdfDocument.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .filter((item: any) => item.str) // strプロパティを持つアイテムのみ
          .map((item: any) => item.str)
          .join(' ');
        extractedText += pageText + '\n';
      } catch (pageError) {
        console.warn(`PDFページ ${pageNum} の処理でエラー:`, pageError);
        // ページエラーは継続
      }
    }

    // PDFメタデータを取得
    const metadata = await pdfDocument.getMetadata();
    const pdfInfo = metadata.info as any || {};

    return {
      title: pdfInfo.Title || `PDF: ${fileName}`,
      content: extractedText.trim(),
      excerpt: extractedText.trim().slice(0, 200) + (extractedText.trim().length > 200 ? '...' : ''),
      url,
      siteName: parsedUrl.hostname,
      byline: pdfInfo.Author || null,
      length: extractedText.length,
      fetchedAt: new Date().toISOString(),
      contentType,
      binaryData: buffer,
      metadata: {
        originalContentType: contentType,
        fileSize: buffer.length,
        fileName,
        pageCount: numPages,
        pdfInfo: {
          title: pdfInfo.Title || null,
          author: pdfInfo.Author || null,
          subject: pdfInfo.Subject || null,
          creator: pdfInfo.Creator || null,
          producer: pdfInfo.Producer || null,
          creationDate: pdfInfo.CreationDate || null,
          modificationDate: pdfInfo.ModDate || null,
        },
      },
    };
  } catch (error) {
    console.warn('PDF解析に失敗しました:', error);

    // PDF解析に失敗した場合はファイル情報のみ返す
    return {
      title: `PDF: ${fileName}`,
      content: `PDFファイル: ${fileName} (${(buffer.length / 1024).toFixed(1)} KB) - テキスト抽出に失敗`,
      excerpt: `PDFファイル: ${contentType} - テキスト抽出エラー`,
      url,
      siteName: parsedUrl.hostname,
      byline: null,
      length: buffer.length,
      fetchedAt: new Date().toISOString(),
      contentType,
      binaryData: buffer,
      metadata: {
        originalContentType: contentType,
        fileSize: buffer.length,
        fileName,
        error: 'テキスト抽出に失敗',
      },
    };
  }
}

/**
 * HTMLからメタデータを抽出する
 * @param document Document インスタンス
 * @returns メタデータオブジェクト
 */
function extractMetadata(document: Document): Record<string, any> {
  const doc = document;
  const metadata: Record<string, any> = {};

  // Open Graph tags
  const ogTags = doc.querySelectorAll('meta[property^="og:"]');
  ogTags.forEach((tag) => {
    const property = tag.getAttribute('property');
    const content = tag.getAttribute('content');
    if (property && content) {
      metadata[property] = content;
    }
  });

  // Twitter Card tags
  const twitterTags = doc.querySelectorAll('meta[name^="twitter:"]');
  twitterTags.forEach((tag) => {
    const name = tag.getAttribute('name');
    const content = tag.getAttribute('content');
    if (name && content) {
      metadata[name] = content;
    }
  });

  // 基本的なメタタグ
  const description = doc.querySelector('meta[name="description"]')?.getAttribute('content');
  if (description) metadata.description = description;

  const keywords = doc.querySelector('meta[name="keywords"]')?.getAttribute('content');
  if (keywords) metadata.keywords = keywords;

  const author = doc.querySelector('meta[name="author"]')?.getAttribute('content');
  if (author) metadata.author = author;

  return metadata;
}

/**
 * WebページのURLを受け取り、コンテンツを取得して本文を抽出する
 * @param url フェッチするURL
 * @param options フェッチオプション
 * @returns WebFetchResult または WebFetchError を throw
 */
export async function fetchWebContent(
  url: string,
  options: WebFetchOptions = {},
): Promise<WebFetchResult> {
  const {
    cacheDuration = CACHE_TTL,
    timeout = 30000,
  } = options;

  try {
    // URLの検証
    const parsedUrl = validateUrl(url);

    // キャッシュチェック
    const now = Date.now();
    if (cache[url] && now - cache[url].timestamp < cacheDuration) {
      return cache[url].content;
    }

    // robots.txtをチェック
    const isAllowed = await checkRobotsTxt(url);
    if (!isAllowed) {
      throw {
        type: 'robots',
        message: "Access to this URL is disallowed by the site's robots.txt",
        url,
      } as WebFetchError;
    }

    // レート制限を適用
    await applyRateLimit(url);

    // URLのコンテンツをフェッチ
    const response = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml,text/*,application/json,application/pdf,image/*',
        'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeout),
    });

    if (!response.ok) {
      throw {
        type: 'network',
        message: `Failed to fetch URL (${response.status} ${response.statusText})`,
        url,
      } as WebFetchError;
    }

    // Content-Type を取得して処理タイプを判定
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const processingType = getContentProcessingType(contentType);

    let result: WebFetchResult;

    // 処理タイプに基づいて分岐
    switch (processingType) {
      case 'text': {
        const textContent = await response.text();
        result = processTextContent(textContent, contentType, url);
        break;
      }

      case 'image': {
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        result = processImageContent(buffer, contentType, url);
        break;
      }

      case 'pdf': {
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        result = await processPdfContent(buffer, contentType, url);
        break;
      }

      case 'html':
      default: {
        const html = await response.text();

        // linkedomを使用してHTMLをパース
        const { document } = parseHTML(html);

        // メタデータを抽出
        const metadata = extractMetadata(document);

        // Readabilityを使って本文を抽出
        const reader = new Readability(document, {
          charThreshold: 500,
          classesToPreserve: ['caption', 'figure', 'table'],
        });
        const article = reader.parse();

        if (!article) {
          throw {
            type: 'parsing',
            message: 'Failed to extract content from the webpage',
            url,
          } as WebFetchError;
        }

        result = {
          title: article.title || 'Untitled',
          html,
          content: article.textContent || '',
          excerpt: article.excerpt || '',
          url: url,
          siteName: article.siteName || parsedUrl.hostname,
          byline: article.byline || null,
          length: article.textContent ? article.textContent.length : 0,
          fetchedAt: new Date().toISOString(),
          contentType,
          thumbnailCandidates: extractThumbnailCandidateUrls(url, document, metadata),
          metadata,
        };
        break;
      }
    }

    // キャッシュに保存
    cache[url] = {
      content: result,
      timestamp: now,
    };

    return result;
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'type' in error) {
      // WebFetchError の場合はそのまま re-throw
      throw error as WebFetchError;
    }

    // その他のエラーの場合
    const errorMessage = error instanceof Error ? error.message : String(error);

    // タイムアウトエラーの判定
    if (errorMessage.includes('timeout') || errorMessage.includes('AbortError')) {
      throw {
        type: 'timeout',
        message: `Request timeout after ${timeout}ms`,
        url,
      } as WebFetchError;
    }

    throw {
      type: 'network',
      message: `Error fetching or parsing webpage: ${errorMessage}`,
      url,
    } as WebFetchError;
  }
}

/**
 * 複数のURLを並列でフェッチする
 * @param urls フェッチするURL配列
 * @param options フェッチオプション
 * @returns 成功した結果とエラーの配列
 */
export async function fetchMultipleWebContent(
  urls: string[],
  options: WebFetchOptions = {},
): Promise<{
  results: WebFetchResult[];
  errors: WebFetchError[];
}> {
  const promises = urls.map(async (url) => {
    try {
      const result = await fetchWebContent(url, options);
      return { success: true, result, url };
    } catch (error) {
      return { success: false, error: error as WebFetchError, url };
    }
  });

  const responses = await Promise.allSettled(promises);

  const results: WebFetchResult[] = [];
  const errors: WebFetchError[] = [];

  responses.forEach((response) => {
    if (response.status === 'fulfilled' && response.value) {
      if (response.value.success && response.value.result) {
        results.push(response.value.result);
      } else if (!response.value.success && response.value.error) {
        errors.push(response.value.error);
      }
    } else if (response.status === 'rejected') {
      // Promise自体が失敗した場合
      errors.push({
        type: 'network',
        message: response.reason?.message || 'Unknown error',
        url: 'unknown',
      });
    }
  });

  return { results, errors };
}

/**
 * Webページからサムネイル候補画像URLを抽出する
 * @param url 元のWebページURL
 * @param document Document インスタンス
 * @param metadata 抽出済みのメタデータ
 * @returns サムネイル候補URL配列（優先順位順）
 */
function extractThumbnailCandidateUrls(
  url: string,
  document: Document,
  metadata: Record<string, any>,
): string[] {
  const candidates: string[] = [];

  try {
    // 1. Open Graph画像を最優先
    if (metadata['og:image']) {
      candidates.push(metadata['og:image']);
    }

    // 2. Twitter Card画像を次に優先
    if (metadata['twitter:image']) {
      candidates.push(metadata['twitter:image']);
    }

    // 3. ページ内の大きな画像を検索
    const doc = document;
    const images = doc.querySelectorAll('img');
    for (const img of images) {
      const src = img.src;
      if (!src) continue;

      const width = parseInt(img.getAttribute('width') || '0');
      const height = parseInt(img.getAttribute('height') || '0');

      // 十分大きな画像（幅200px以上）を対象とする
      if (width >= 200 || height >= 200) {
        // 相対URLを絶対URLに変換
        const absoluteUrl = src.startsWith('http') ? src : new URL(src, url).href;
        if (!candidates.includes(absoluteUrl)) {
          candidates.push(absoluteUrl);
        }
      }
    }

    // 4. faviconをフォールバック
    const parsedUrl = new URL(url);
    const faviconUrl = `${parsedUrl.protocol}//${parsedUrl.hostname}/favicon.ico`;
    if (!candidates.includes(faviconUrl)) {
      candidates.push(faviconUrl);
    }

    // 5. 相対URLを絶対URLに変換（念のため）
    return candidates.map((candidate) => {
      if (candidate.startsWith('http')) {
        return candidate;
      }
      try {
        return new URL(candidate, url).href;
      } catch {
        return candidate; // 変換できない場合はそのまま返す
      }
    });
  } catch (error) {
    console.warn('サムネイル候補抽出に失敗しました:', error);
    return [];
  }
}

export interface ThumbnailFetchResult {
  url: string;
  buffer: Buffer;
  mimeType: string;
  size: number;
  fetchedAt: string;
}

export interface ThumbnailFetchError {
  type: 'network' | 'validation' | 'timeout' | 'size_limit';
  message: string;
  url: string;
}

export interface ThumbnailFetchOptions {
  timeout?: number; // タイムアウト時間（ミリ秒）
  maxSize?: number; // 最大ファイルサイズ（バイト）
  allowedMimeTypes?: string[]; // 許可するMIMEタイプ
}

/**
 * サムネイル画像をfetchしてBufferで返す
 * マナーを守った実装（robots.txt遵守、レート制限、適切なUser-Agent）
 * @param imageUrl 画像のURL
 * @param options 取得オプション
 * @returns ThumbnailFetchResult または ThumbnailFetchError を throw
 */
export async function fetchThumbnailImage(
  imageUrl: string,
  options: ThumbnailFetchOptions = {},
): Promise<ThumbnailFetchResult> {
  const {
    timeout = 10000, // デフォルト10秒
    maxSize = 5 * 1024 * 1024, // デフォルト5MB
    allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'],
  } = options;

  try {
    // URLの検証
    validateUrl(imageUrl);

    // robots.txtをチェック
    const isAllowed = await checkRobotsTxt(imageUrl);
    if (!isAllowed) {
      throw {
        type: 'validation',
        message: "Access to this image URL is disallowed by the site's robots.txt",
        url: imageUrl,
      } as ThumbnailFetchError;
    }

    // レート制限を適用
    await applyRateLimit(imageUrl);

    // 画像をfetch
    const response = await fetch(imageUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'image/*',
        'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeout),
    });

    if (!response.ok) {
      throw {
        type: 'network',
        message: `Failed to fetch image (${response.status} ${response.statusText})`,
        url: imageUrl,
      } as ThumbnailFetchError;
    }

    // Content-Typeをチェック
    const contentType = response.headers.get('content-type') || '';
    if (!allowedMimeTypes.some((type) => contentType.startsWith(type))) {
      throw {
        type: 'validation',
        message: `Unsupported image type: ${contentType}`,
        url: imageUrl,
      } as ThumbnailFetchError;
    }

    // Content-Lengthをチェック（事前サイズ確認）
    const contentLength = response.headers.get('content-length');
    if (contentLength && parseInt(contentLength) > maxSize) {
      throw {
        type: 'size_limit',
        message: `Image size (${contentLength} bytes) exceeds maximum allowed size (${maxSize} bytes)`,
        url: imageUrl,
      } as ThumbnailFetchError;
    }

    // 画像データを読み込み
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 実際のサイズをチェック
    if (buffer.length > maxSize) {
      throw {
        type: 'size_limit',
        message: `Image size (${buffer.length} bytes) exceeds maximum allowed size (${maxSize} bytes)`,
        url: imageUrl,
      } as ThumbnailFetchError;
    }

    return {
      url: imageUrl,
      buffer,
      mimeType: contentType,
      size: buffer.length,
      fetchedAt: new Date().toISOString(),
    };
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'type' in error) {
      // ThumbnailFetchError の場合はそのまま re-throw
      throw error as ThumbnailFetchError;
    }

    // その他のエラーの場合
    const errorMessage = error instanceof Error ? error.message : String(error);

    // タイムアウトエラーの判定
    if (errorMessage.includes('timeout') || errorMessage.includes('AbortError')) {
      throw {
        type: 'timeout',
        message: `Request timeout after ${timeout}ms`,
        url: imageUrl,
      } as ThumbnailFetchError;
    }

    throw {
      type: 'network',
      message: `Error fetching thumbnail image: ${errorMessage}`,
      url: imageUrl,
    } as ThumbnailFetchError;
  }
}

/**
 * 複数のサムネイル画像を並列でfetchする
 * 最初に成功した画像のみを返す（候補URLリストから最適なものを選択）
 * @param imageUrls 画像URL配列（優先順位順）
 * @param options 取得オプション
 * @returns 最初に成功したThumbnailFetchResult、すべて失敗した場合はnull
 */
export async function fetchThumbnailImageFromCandidates(
  imageUrls: string[],
  options: ThumbnailFetchOptions = {},
): Promise<ThumbnailFetchResult | null> {
  if (imageUrls.length === 0) {
    return null;
  }

  // 優先順位順に試行（並列ではなく順次実行でマナーを守る）
  for (const imageUrl of imageUrls) {
    try {
      const result = await fetchThumbnailImage(imageUrl, options);
      return result; // 最初に成功した画像を返す
    } catch (error) {
      // 失敗した場合は次の候補を試す
      console.warn(`Failed to fetch thumbnail from ${imageUrl}:`, error);
      continue;
    }
  }

  // すべての候補が失敗した場合
  return null;
}

/**
 * 使用例: WebFetchResultからサムネイルを取得して保存
 *
 * @example
 * ```typescript
 * import { fetchWebContent, fetchThumbnailImageFromCandidates } from './fetch-service';
 * import { saveThumbnail } from '../attachment/file-service';
 *
 * // 1. Webページのコンテンツを取得
 * const webResult = await fetchWebContent(url);
 *
 * // 2. サムネイル候補から画像を取得
 * const thumbnailResult = await fetchThumbnailImageFromCandidates(
 *   webResult.thumbnailCandidates,
 *   { maxSize: 2 * 1024 * 1024 } // 2MB制限
 * );
 *
 * // 3. 取得できた場合はfile-serviceで保存
 * if (thumbnailResult) {
 *   await saveThumbnail(attachmentId, thumbnailResult.buffer, 'jpg');
 * }
 * ```
 */
