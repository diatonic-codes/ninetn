// ElectronのASARパッケージングでCommonJS互換性のため
import prismaClientPkg from '@prisma/client';
import type { PrismaClient as PrismaClientType } from '@prisma/client';
const { PrismaClient } = prismaClientPkg;

// シングルトンパターンでPrismaClientを管理
// これにより接続プールを適切に管理できる
class PrismaSingleton {
  private static instance: PrismaClientType;

  static getInstance(): PrismaClientType {
    if (!PrismaSingleton.instance) {
      PrismaSingleton.instance = new PrismaClient({
        // 開発環境では詳細なクエリログを有効にする
        log: process.env.NODE_ENV === 'development'
          ? ['query', 'error', 'warn']
          : ['error'],
      });
    }
    return PrismaSingleton.instance;
  }
}

// アプリケーション全体で使用するPrismaクライアントのインスタンス
export const prisma = PrismaSingleton.getInstance();
