import { prisma } from './client';
import type { PrismaClient } from '@prisma/client';
import type { TransactionContext } from './repository/base-repository';

/**
 * トランザクション管理クラス
 * 複数のデータベース操作を単一のトランザクションとして実行するためのユーティリティ
 */
export class TransactionManager {
  /**
   * トランザクションを実行する
   * @param callback トランザクション内で実行するコールバック関数
   * @returns コールバック関数の結果
   */
  static async run<T>(
    callback: (context: TransactionContext) => Promise<T>,
  ): Promise<T> {
    return prisma.$transaction(async (prismaClient) => {
      const tx = prismaClient as unknown as PrismaClient;
      return callback({ tx });
    });
  }

  /**
   * ネストされたトランザクションをサポート
   * すでにトランザクションコンテキストがある場合はそれを再利用し、なければ新規作成
   * @param contextOrCallback トランザクションコンテキストまたはコールバック関数
   * @param maybeCallback コールバック関数
   * @returns コールバック関数の結果
   */
  static async runNested<T>(
    contextOrCallback: TransactionContext | ((context: TransactionContext) => Promise<T>),
    maybeCallback?: (context: TransactionContext) => Promise<T>,
  ): Promise<T> {
    // 既存のトランザクションコンテキストが渡された場合
    if (contextOrCallback && 'tx' in contextOrCallback) {
      const context = contextOrCallback;
      // 第2引数のコールバック関数を実行
      if (maybeCallback) {
        return maybeCallback(context);
      }
      throw new Error('コールバック関数が必要です');
    }

    // 新しいトランザクションを開始
    const callback = contextOrCallback as (context: TransactionContext) => Promise<T>;
    return this.run(callback);
  }

  /**
   * トランザクションハンドラの作成
   * 特定の処理を常にトランザクション内で実行するためのハンドラを生成
   * @returns トランザクションハンドラ関数
   */
  static createHandler<T, Args extends unknown[]>(
    handler: (context: TransactionContext, ...args: Args) => Promise<T>,
  ): (...args: Args) => Promise<T> {
    return (...args: Args) => {
      return this.run((context) => handler(context, ...args));
    };
  }
}
