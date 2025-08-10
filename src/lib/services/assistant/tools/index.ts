export * from './mcp';
export * from './memo-create';
export * from './memo-get';
export * from './memo-list';
export * from './memo-search';
export * from './web-fetch';

// 個別にツールをインポート
import { webFetchTool } from './web-fetch';
import { createMemoSearchTool } from './memo-search';
import { createMemoCreateTool } from './memo-create';
import { createMemoListTool } from './memo-list';
import { createMemoGetTool } from './memo-get';
import { getMCPTools } from './mcp';
import type { ToolContextProvider } from '../tool-context';

/**
 * すべてのツールを配列として取得する関数
 * ファクトリー関数を使用してコンテキスト対応ツールを生成
 * @param contextProvider ツールコンテキストプロバイダー
 * @returns LangChain Tool の配列
 */
export async function getAllTools(contextProvider: ToolContextProvider) {
  // Ninetn 固有のツール（コンテキスト対応）
  const builtinTools = [
    webFetchTool,
    createMemoSearchTool(contextProvider),
    createMemoCreateTool(contextProvider),
    createMemoListTool(contextProvider),
    createMemoGetTool(),
  ];

  // MCP ツールを取得（コンテキスト不要）
  const mcpTools = await getMCPTools();
  console.log('MCP Tools:', mcpTools);

  return [...builtinTools, ...mcpTools];
}

/**
 * ツール名からツールを取得する関数
 * @param toolName ツール名
 * @param contextProvider ツールコンテキストプロバイダー
 * @returns 指定されたツールまたはundefined
 */
export async function getToolByName(toolName: string, contextProvider: ToolContextProvider) {
  const tools = await getAllTools(contextProvider);
  return tools.find((tool) => tool.name === toolName);
}

/**
 * 利用可能なツール名の一覧を取得する関数
 * @param contextProvider ツールコンテキストプロバイダー
 * @returns ツール名の配列
 */
export async function getAvailableToolNames(contextProvider: ToolContextProvider): Promise<string[]> {
  const tools = await getAllTools(contextProvider);
  return tools.map((tool) => tool.name);
}
