import { z } from 'zod';
import { tool } from '@langchain/core/tools';
import { fetchWebContent, type WebFetchError } from '../../web/fetch-service';

/**
 * WebページのURLを受け取り、コンテンツを取得して本文を抽出するツール
 * マナーを守った実装になっています
 */
export const webFetchTool = tool(
  async ({ url }): Promise<string> => {
    try {
      const result = await fetchWebContent(url, {
        timeout: 30000,
      });
      console.log(`Result fetched from ${url}:`, result);

      // LangChain ツール用にJSONとして返す
      return JSON.stringify({
        title: result.title,
        content: result.content,
        excerpt: result.excerpt,
        url: result.url,
        siteName: result.siteName,
        byline: result.byline,
        length: result.length,
        contentType: result.contentType,
        hasBinaryData: !!result.binaryData,
      });
    } catch (error: unknown) {
      const webError = error as WebFetchError;
      return `Error: ${webError.message}`;
    }
  },
  {
    name: 'web_fetch',
    description:
      'Fetches content from a specified URL and extracts text content. Supports HTML pages, text files, JSON, CSV, Markdown, PDF documents, and image files (metadata only). Provides content type information and file type details.',
    schema: z.object({
      url: z.string().describe('The URL of the content to fetch (supports only HTTP and HTTPS protocols)'),
    }),
  },
);
