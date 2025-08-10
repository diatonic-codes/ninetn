import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';

// アプリケーションデータディレクトリのパス
const APP_DATA_DIR = process.env.APP_DATA_DIR || './app_data';
const ATTACHMENTS_DIR = path.join(APP_DATA_DIR, 'attachments');

export interface FileMetadata {
  originalName: string;
  mimeType: string;
  size: number;
  checksum: string;
  uploadedAt: string;
}

export interface ProcessedFile {
  id: string;
  originalPath: string;
  textPath?: string;
  thumbnailPath?: string;
  metadata: FileMetadata;
}

/**
 * ディレクトリが存在しない場合は作成する
 * @param dirPath ディレクトリパス
 */
async function ensureDirectory(dirPath: string): Promise<void> {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
  }
}

/**
 * ファイルのチェックサムを計算する
 * @param filePath ファイルパス
 * @returns SHA-256チェックサム
 */
async function calculateChecksum(filePath: string): Promise<string> {
  const hash = crypto.createHash('sha256');
  const data = await fs.readFile(filePath);
  hash.update(data);
  return hash.digest('hex');
}

/**
 * ファイルのMIMEタイプを推測する（簡易版）
 * @param filename ファイル名
 * @returns MIMEタイプ
 */
function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const mimeTypes: Record<string, string> = {
    '.txt': 'text/plain',
    '.md': 'text/markdown',
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.zip': 'application/zip',
    '.json': 'application/json',
    '.xml': 'application/xml',
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.ts': 'application/typescript',
  };
  return mimeTypes[ext] || 'application/octet-stream';
}

/**
 * Attachmentファイルを保存する
 * @param attachmentId AttachmentのID
 * @param sourceFilePath 元ファイルのパス
 * @param originalName 元のファイル名
 * @returns 処理されたファイル情報
 */
export async function saveAttachmentFile(
  attachmentId: string,
  sourceFilePath: string,
  originalName: string,
): Promise<ProcessedFile> {
  // Attachmentディレクトリを作成
  const attachmentDir = path.join(ATTACHMENTS_DIR, attachmentId);
  await ensureDirectory(attachmentDir);

  // ファイル拡張子を取得
  const ext = path.extname(originalName);
  const originalPath = path.join(attachmentDir, `original${ext}`);

  // ファイルをコピー
  await fs.copyFile(sourceFilePath, originalPath);

  // メタデータを生成
  const stats = await fs.stat(originalPath);
  const checksum = await calculateChecksum(originalPath);
  const mimeType = getMimeType(originalName);

  const metadata: FileMetadata = {
    originalName,
    mimeType,
    size: stats.size,
    checksum,
    uploadedAt: new Date().toISOString(),
  };

  // メタデータファイルを保存
  const metadataPath = path.join(attachmentDir, 'metadata.json');
  await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

  return {
    id: attachmentId,
    originalPath,
    metadata,
  };
}

/**
 * Webコンテンツをファイルとして保存する
 * @param attachmentId AttachmentのID
 * @param url 元のURL
 * @param htmlContent HTMLコンテンツ (HTMLファイルの場合のみ)
 * @param textContent テキストコンテンツ (抽出されたテキストまたは元のテキスト)
 * @param contentType MIMEタイプ
 * @param binaryData バイナリデータ (画像、PDF等)
 * @returns 処理されたファイル情報
 */
export async function saveWebContent(
  attachmentId: string,
  url: string,
  htmlContent: string,
  textContent: string,
  contentType?: string,
  binaryData?: Buffer,
): Promise<ProcessedFile> {
  // Attachmentディレクトリを作成
  const attachmentDir = path.join(ATTACHMENTS_DIR, attachmentId);
  await ensureDirectory(attachmentDir);

  // URLから元のファイル名を推測
  const urlParts = new URL(url).pathname.split('/');
  let originalName = urlParts[urlParts.length - 1] || 'content';

  // ファイルタイプに基づいて適切な拡張子を設定
  const mimeType = contentType || 'text/html';
  const lowerMimeType = mimeType.toLowerCase();

  let fileExtension = '';
  let originalPath = '';

  if (lowerMimeType.includes('text/html')) {
    fileExtension = '.html';
    originalName = originalName.includes('.') ? originalName : 'webpage.html';
    originalPath = path.join(attachmentDir, `original${fileExtension}`);
    await fs.writeFile(originalPath, htmlContent, 'utf-8');
  } else if (lowerMimeType.includes('application/pdf')) {
    fileExtension = '.pdf';
    originalName = originalName.includes('.') ? originalName : 'document.pdf';
    originalPath = path.join(attachmentDir, `original${fileExtension}`);
    if (binaryData) {
      await fs.writeFile(originalPath, binaryData);
    }
  } else if (lowerMimeType.includes('image/')) {
    // 画像の場合
    if (lowerMimeType.includes('image/jpeg') || lowerMimeType.includes('image/jpg')) {
      fileExtension = '.jpg';
    } else if (lowerMimeType.includes('image/png')) {
      fileExtension = '.png';
    } else if (lowerMimeType.includes('image/gif')) {
      fileExtension = '.gif';
    } else if (lowerMimeType.includes('image/webp')) {
      fileExtension = '.webp';
    } else {
      fileExtension = '.jpg'; // デフォルト
    }
    originalName = originalName.includes('.') ? originalName : `image${fileExtension}`;
    originalPath = path.join(attachmentDir, `original${fileExtension}`);
    if (binaryData) {
      await fs.writeFile(originalPath, binaryData);
    }
  } else if (lowerMimeType.includes('application/json')) {
    fileExtension = '.json';
    originalName = originalName.includes('.') ? originalName : 'data.json';
    originalPath = path.join(attachmentDir, `original${fileExtension}`);
    await fs.writeFile(originalPath, textContent, 'utf-8');
  } else if (lowerMimeType.includes('text/csv')) {
    fileExtension = '.csv';
    originalName = originalName.includes('.') ? originalName : 'data.csv';
    originalPath = path.join(attachmentDir, `original${fileExtension}`);
    await fs.writeFile(originalPath, textContent, 'utf-8');
  } else if (lowerMimeType.includes('text/markdown')) {
    fileExtension = '.md';
    originalName = originalName.includes('.') ? originalName : 'document.md';
    originalPath = path.join(attachmentDir, `original${fileExtension}`);
    await fs.writeFile(originalPath, textContent, 'utf-8');
  } else if (lowerMimeType.includes('text/')) {
    fileExtension = '.txt';
    originalName = originalName.includes('.') ? originalName : 'document.txt';
    originalPath = path.join(attachmentDir, `original${fileExtension}`);
    await fs.writeFile(originalPath, textContent, 'utf-8');
  } else {
    // その他のバイナリファイル
    fileExtension = path.extname(originalName) || '.bin';
    originalPath = path.join(attachmentDir, `original${fileExtension}`);
    if (binaryData) {
      await fs.writeFile(originalPath, binaryData);
    } else {
      await fs.writeFile(originalPath, textContent, 'utf-8');
    }
  }

  // 抽出されたテキストがある場合は保存
  let textPath: string | undefined;
  if (textContent && textContent.trim()) {
    textPath = path.join(attachmentDir, 'text.txt');
    await fs.writeFile(textPath, textContent, 'utf-8');
  }

  // メタデータを生成
  const stats = await fs.stat(originalPath);
  const checksum = await calculateChecksum(originalPath);

  const metadata: FileMetadata = {
    originalName,
    mimeType,
    size: stats.size,
    checksum,
    uploadedAt: new Date().toISOString(),
  };

  // メタデータファイルを保存
  const metadataPath = path.join(attachmentDir, 'metadata.json');
  await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

  return {
    id: attachmentId,
    originalPath,
    textPath,
    metadata,
  };
}

/**
 * Attachmentファイルを読み込む
 * @param attachmentId AttachmentのID
 * @returns ファイル情報またはnull
 */
export async function loadAttachmentFile(attachmentId: string): Promise<ProcessedFile | null> {
  const attachmentDir = path.join(ATTACHMENTS_DIR, attachmentId);
  const metadataPath = path.join(attachmentDir, 'metadata.json');

  try {
    const metadataContent = await fs.readFile(metadataPath, 'utf-8');
    const metadata: FileMetadata = JSON.parse(metadataContent);

    const ext = path.extname(metadata.originalName);
    const originalPath = path.join(attachmentDir, `original${ext}`);
    const textPath = path.join(attachmentDir, 'text.txt');
    const thumbnailPath = path.join(attachmentDir, 'thumbnail.jpg');

    const result: ProcessedFile = {
      id: attachmentId,
      originalPath,
      metadata,
    };

    // テキストファイルが存在するかチェック
    try {
      await fs.access(textPath);
      result.textPath = textPath;
    } catch {
      // テキストファイルが存在しない場合は無視
    }

    // サムネイルファイルが存在するかチェック
    try {
      await fs.access(thumbnailPath);
      result.thumbnailPath = thumbnailPath;
    } catch {
      // サムネイルファイルが存在しない場合は無視
    }

    return result;
  } catch {
    return null;
  }
}

/**
 * 抽出されたテキストを読み込む
 * @param attachmentId AttachmentのID
 * @returns 抽出されたテキストまたはnull
 */
export async function loadExtractedText(attachmentId: string): Promise<string | null> {
  const textPath = path.join(ATTACHMENTS_DIR, attachmentId, 'text.txt');

  try {
    return await fs.readFile(textPath, 'utf-8');
  } catch {
    return null;
  }
}

/**
 * 抽出されたテキストを保存する
 * @param attachmentId AttachmentのID
 * @param text 抽出されたテキスト
 */
export async function saveExtractedText(attachmentId: string, text: string): Promise<void> {
  const attachmentDir = path.join(ATTACHMENTS_DIR, attachmentId);
  await ensureDirectory(attachmentDir);

  const textPath = path.join(attachmentDir, 'text.txt');
  await fs.writeFile(textPath, text, 'utf-8');
}

/**
 * サムネイルを保存する
 * @param attachmentId AttachmentのID
 * @param thumbnailBuffer サムネイル画像のバッファ
 * @param format 画像フォーマット (jpg, png, webp)
 */
export async function saveThumbnail(
  attachmentId: string,
  thumbnailBuffer: Buffer,
  format: 'jpg' | 'png' | 'webp' = 'jpg',
): Promise<void> {
  const attachmentDir = path.join(ATTACHMENTS_DIR, attachmentId);
  await ensureDirectory(attachmentDir);

  const thumbnailPath = path.join(attachmentDir, `thumbnail.${format}`);
  await fs.writeFile(thumbnailPath, thumbnailBuffer);
}

/**
 * Attachmentファイルを削除する
 * @param attachmentId AttachmentのID
 */
export async function deleteAttachmentFiles(attachmentId: string): Promise<void> {
  const attachmentDir = path.join(ATTACHMENTS_DIR, attachmentId);

  try {
    await fs.rm(attachmentDir, { recursive: true, force: true });
  } catch (error) {
    console.warn(`Failed to delete attachment files for ${attachmentId}:`, error);
  }
}

/**
 * Attachmentディレクトリのパスを取得する
 * @param attachmentId AttachmentのID
 * @returns ディレクトリパス
 */
export function getAttachmentDir(attachmentId: string): string {
  return path.join(ATTACHMENTS_DIR, attachmentId);
}

/**
 * 将来のPDF処理、画像処理などに使用する基盤クラス
 */
export abstract class FileProcessor {
  abstract readonly supportedMimeTypes: string[];
  abstract readonly processorName: string;

  /**
   * ファイルが処理可能かどうかをチェック
   * @param mimeType MIMEタイプ
   * @returns 処理可能な場合はtrue
   */
  canProcess(mimeType: string): boolean {
    return this.supportedMimeTypes.includes(mimeType);
  }

  /**
   * ファイルを処理する
   * @param attachmentId AttachmentのID
   * @param filePath ファイルパス
   * @returns 処理結果
   */
  abstract processFile(attachmentId: string, filePath: string): Promise<{
    extractedText?: string;
    thumbnailGenerated?: boolean;
    additionalMetadata?: Record<string, any>;
  }>;
}
