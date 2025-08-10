import type { PromptSnippet } from '@prisma/client';

/**
 * スニペット展開ユーティリティ
 */

/**
 * テキスト内のスニペットを展開
 */
export function expandSnippets(text: string, snippets: PromptSnippet[]): string {
  let expandedText = text;
  const snippetPattern = /!([a-zA-Z0-9_-]+)/g;
  let match: RegExpExecArray | null;

  // 無限ループを防ぐため、同じスニペットの処理回数を制限
  const processedSnippets = new Set<string>();

  while ((match = snippetPattern.exec(text)) !== null) {
    const snippetName = match[1];

    // 既に処理済みのスニペットはスキップ
    if (processedSnippets.has(snippetName)) {
      continue;
    }

    const snippet = snippets.find((s) => s.name === snippetName);
    if (snippet) {
      expandedText = expandedText.replace(match[0], snippet.expandedText);
      processedSnippets.add(snippetName);
    }
  }

  return expandedText;
}

/**
 * テキスト内のスニペットを検出
 */
export function detectSnippets(text: string): string[] {
  const snippetPattern = /!([a-zA-Z0-9_-]+)/g;
  const matches: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = snippetPattern.exec(text)) !== null) {
    matches.push(match[1]);
  }

  return [...new Set(matches)]; // 重複を除去
}

/**
 * 特定のスニペット名の展開テキストを取得
 */
export function getSnippetExpandedText(snippetName: string, snippets: PromptSnippet[]): string | null {
  const snippet = snippets.find((s) => s.name === snippetName);
  return snippet ? snippet.expandedText : null;
}

/**
 * テキストを解析してスニペット情報を含むパーツに分割
 */
export interface TextPart {
  type: 'text' | 'snippet';
  content: string;
  snippetName?: string;
  expandedText?: string;
}

export function parseTextWithSnippets(text: string, snippets: PromptSnippet[]): TextPart[] {
  const parts: TextPart[] = [];
  const snippetPattern = /!([a-zA-Z0-9_-]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = snippetPattern.exec(text)) !== null) {
    // マッチ前のテキスト部分
    if (match.index > lastIndex) {
      const textContent = text.substring(lastIndex, match.index);
      if (textContent) {
        parts.push({
          type: 'text',
          content: textContent,
        });
      }
    }

    // スニペット部分
    const snippetName = match[1];
    const snippet = snippets.find((s) => s.name === snippetName);
    parts.push({
      type: 'snippet',
      content: match[0],
      snippetName,
      expandedText: snippet?.expandedText || undefined,
    });

    lastIndex = match.index + match[0].length;
  }

  // 残りのテキスト部分
  if (lastIndex < text.length) {
    const textContent = text.substring(lastIndex);
    if (textContent) {
      parts.push({
        type: 'text',
        content: textContent,
      });
    }
  }

  return parts;
}
