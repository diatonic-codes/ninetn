import { browser } from '$app/environment';

// MCP サーバー設定の型定義
export type MCPServerConfig = {
  type: 'stdio' | 'sse' | 'streamable_http';
  // stdio 用フィールド
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  // sse/streamable_http 用フィールド
  url?: string;
  headers?: Record<string, string>;
};

export type MCPConfig = {
  mcpServers: Record<string, MCPServerConfig>;
};

/**
 * MCP設定管理ストア - Svelte 5 ルーン実装
 */
class MCPStore {
  // リアクティブな状態
  config = $state<MCPConfig>({ mcpServers: {} });
  loading = $state<boolean>(false);
  error = $state<string | null>(null);
  message = $state<string>('');
  isInitialized = $state<boolean>(false);

  // 計算値：サーバーエントリの配列
  serverEntries = $derived(Object.entries(this.config.mcpServers || {}));

  /**
   * MCP設定を読み込み
   */
  async loadConfig(): Promise<MCPConfig | null> {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;
      this.message = '';

      const response = await fetch('/api/mcp/config');

      if (!response.ok) {
        throw new Error('Failed to fetch MCP config');
      }

      const configData = await response.json();
      this.config = configData;
      this.isInitialized = true;

      return this.config;
    } catch (error) {
      console.error('Failed to load MCP config:', error);
      this.error = 'エラー: 設定の読み込みに失敗しました';
      return null;
    } finally {
      this.loading = false;
    }
  }

  /**
   * MCP設定を保存
   */
  async saveConfig(): Promise<boolean> {
    if (!browser) return false;

    try {
      this.loading = true;
      this.error = null;
      this.message = '';

      const response = await fetch('/api/mcp/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(this.config),
      });

      if (!response.ok) {
        throw new Error('Failed to save MCP config');
      }

      this.message = 'MCPサーバの設定を反映するにはアプリを再起動してください';
      return true;
    } catch (error) {
      console.error('Failed to save MCP config:', error);
      this.error = 'エラー: 設定の保存に失敗しました';
      return false;
    } finally {
      this.loading = false;
    }
  }

  /**
   * MCPサーバーを追加
   */
  async addServer(name: string, serverConfig: MCPServerConfig): Promise<boolean> {
    if (!name || !serverConfig) return false;

    // 同名のサーバーが既に存在するかチェック
    if (this.config.mcpServers[name]) {
      this.error = `サーバー名「${name}」は既に存在します`;
      return false;
    }

    // 設定をローカル状態に追加
    this.config.mcpServers[name] = serverConfig;

    // サーバーに保存
    return await this.saveConfig();
  }

  /**
   * MCPサーバーを更新
   */
  async updateServer(name: string, serverConfig: MCPServerConfig): Promise<boolean> {
    if (!name || !serverConfig) return false;

    // サーバーが存在するかチェック
    if (!this.config.mcpServers[name]) {
      this.error = `サーバー「${name}」が見つかりません`;
      return false;
    }

    // 設定をローカル状態で更新
    this.config.mcpServers[name] = serverConfig;

    // サーバーに保存
    return await this.saveConfig();
  }

  /**
   * MCPサーバーを削除
   */
  async removeServer(name: string): Promise<boolean> {
    if (!name) return false;

    // サーバーが存在するかチェック
    if (!this.config.mcpServers[name]) {
      this.error = `サーバー「${name}」が見つかりません`;
      return false;
    }

    // 設定をローカル状態から削除
    delete this.config.mcpServers[name];

    // サーバーに保存
    return await this.saveConfig();
  }

  /**
   * サーバー名を変更
   */
  async renameServer(oldName: string, newName: string): Promise<boolean> {
    if (!oldName || !newName || oldName === newName) return false;

    // 元のサーバーが存在するかチェック
    if (!this.config.mcpServers[oldName]) {
      this.error = `サーバー「${oldName}」が見つかりません`;
      return false;
    }

    // 新しい名前が既に存在するかチェック
    if (this.config.mcpServers[newName]) {
      this.error = `サーバー名「${newName}」は既に存在します`;
      return false;
    }

    // サーバー設定をコピーして削除
    const serverConfig = this.config.mcpServers[oldName];
    delete this.config.mcpServers[oldName];
    this.config.mcpServers[newName] = serverConfig;

    // サーバーに保存
    return await this.saveConfig();
  }

  /**
   * 特定のサーバー設定を取得
   */
  getServerConfig(name: string): MCPServerConfig | null {
    return this.config.mcpServers[name] || null;
  }

  /**
   * MCP設定ディレクトリを開く
   */
  async openConfigDirectory(): Promise<boolean> {
    if (!browser) return false;

    try {
      const response = await fetch('/api/mcp/config/path');

      if (!response.ok) {
        throw new Error('Failed to get config path');
      }

      const data = await response.json();

      // Electronのshell APIを使用してディレクトリを開く
      if (typeof window !== 'undefined' && window.electronAPI?.shell) {
        try {
          const result = await window.electronAPI.shell.openPath(data.directory);
          if (!result.success) {
            throw new Error(result.error || 'Failed to open directory');
          }
          return true;
        } catch (shellError) {
          console.error('Shell API error:', shellError);
          // エラー時のみパスを表示
          this.message = `設定ファイルパス: ${data.configPath}`;
          return false;
        }
      } else {
        // ブラウザの場合はパスを表示
        this.message = `設定ファイルパス: ${data.configPath}`;
        return false;
      }
    } catch (error) {
      console.error('Failed to open config directory:', error);
      this.error = 'エラー: ディレクトリを開けませんでした';
      return false;
    }
  }

  /**
   * エラー状態をクリア
   */
  clearError() {
    this.error = null;
  }

  /**
   * メッセージをクリア
   */
  clearMessage() {
    this.message = '';
  }

  /**
   * すべての状態をクリア
   */
  clearAll() {
    this.error = null;
    this.message = '';
  }

  /**
   * ストアをリセット
   */
  reset() {
    this.config = { mcpServers: {} };
    this.loading = false;
    this.error = null;
    this.message = '';
    this.isInitialized = false;
  }
}

// シングルトンインスタンスとしてエクスポート
export const mcpStore = new MCPStore();
