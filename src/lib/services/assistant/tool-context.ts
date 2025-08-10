import { AsyncLocalStorage } from 'async_hooks';

/**
 * ツール実行時のコンテキスト
 */
export interface ToolContext {
  /** 現在アクティブなチャンネルID */
  activeChannelId?: string;
  // 将来的に追加される可能性のあるフィールド
  // activeFolderId?: string;
  // originalMemoId?: string;
}

/**
 * ツールで使用するコンテキストプロバイダーインターフェース
 */
export interface ToolContextProvider {
  /** 現在のアクティブチャンネルIDを取得 */
  getActiveChannelId(): string | undefined;
  /** 現在のコンテキストを取得 */
  getContext(): ToolContext;
}

/**
 * ツールコンテキストを管理するシングルトンクラス
 * AsyncLocalStorage を使用してリクエストスコープでコンテキストを管理
 */
class ToolContextManager implements ToolContextProvider {
  private static instance: ToolContextManager;
  private asyncLocalStorage = new AsyncLocalStorage<ToolContext>();

  private constructor() {}

  /**
   * シングルトンインスタンスを取得
   */
  static getInstance(): ToolContextManager {
    if (!ToolContextManager.instance) {
      ToolContextManager.instance = new ToolContextManager();
    }
    return ToolContextManager.instance;
  }

  /**
   * コンテキストを設定して非同期処理を実行
   * @param context 設定するコンテキスト
   * @param callback 実行する非同期処理
   * @returns callback の実行結果
   */
  async runWithContext<T>(context: ToolContext, callback: () => Promise<T>): Promise<T> {
    return this.asyncLocalStorage.run(context, callback);
  }

  /**
   * 現在のコンテキストを取得
   * @returns 現在のコンテキスト（存在しない場合は空オブジェクト）
   */
  getContext(): ToolContext {
    return this.asyncLocalStorage.getStore() || {};
  }

  /**
   * 現在のアクティブチャンネルIDを取得
   * @returns アクティブチャンネルID（存在しない場合はundefined）
   */
  getActiveChannelId(): string | undefined {
    return this.getContext().activeChannelId;
  }

  /**
   * コンテキストを一時的に設定（レガシー用、推奨は runWithContext）
   * 注意: AsyncLocalStorage 使用時はこのメソッドは効果がない
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  setContext(_context: ToolContext): void {
    console.warn('setContext is deprecated when using AsyncLocalStorage. Use runWithContext instead.');
    // _context は使用しないが、API 互換性のために残している
  }
}

/**
 * ツールコンテキストマネージャーのシングルトンインスタンス
 */
export const toolContextManager = ToolContextManager.getInstance();
