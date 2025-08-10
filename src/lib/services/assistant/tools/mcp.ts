import { promises as fs } from 'fs';
import { join } from 'path';

let mcpClient: any = null;

/**
 * MCP設定ファイルのパスを取得
 */
function getMCPConfigPath(): string {
  const USER_DATA_DIR = process.env.USER_DATA_DIR || './app_data';
  return join(USER_DATA_DIR, 'mcp.json');
}

/**
 * ディレクトリが存在しない場合は作成する
 */
async function ensureDirectory(dirPath: string): Promise<void> {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
  }
}

/**
 * MCP設定を読み込む
 * @returns MCP設定オブジェクト
 */
export async function loadMCPConfig(): Promise<any> {
  try {
    const configPath = getMCPConfigPath();
    const configData = await fs.readFile(configPath, 'utf-8');
    return JSON.parse(configData);
  } catch {
    // 設定ファイルがない場合はデフォルト設定を返す
    return { mcpServers: {} };
  }
}

/**
 * MCP設定を保存する
 * @param config MCP設定オブジェクト
 */
export async function saveMCPConfig(config: any): Promise<void> {
  const configPath = getMCPConfigPath();
  const configDir = join(configPath, '..');

  // ディレクトリを作成
  await ensureDirectory(configDir);

  // 設定ファイルを保存
  await fs.writeFile(configPath, JSON.stringify(config, null, 2), 'utf-8');

  // MCPクライアントをリセット（設定変更を反映するため）
  mcpClient = null;
}

/**
 * MCP ツールを取得（サーバーサイド専用）
 * @returns LangChain Tool の配列
 */
export async function getMCPTools() {
  // ブラウザでは空の配列を返す
  if (typeof window !== 'undefined') {
    return [];
  }

  try {
    // 動的インポートでサーバーサイドでのみ読み込み
    const { MultiServerMCPClient } = await import('@langchain/mcp-adapters');

    if (!mcpClient) {
      const config = await loadMCPConfig();
      mcpClient = new MultiServerMCPClient(config);
    }

    return await mcpClient.getTools();
  } catch (error) {
    console.error('Failed to get MCP tools:', error);
    return [];
  }
}
