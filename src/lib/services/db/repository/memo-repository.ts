import { prisma } from '../client';
import type { Memo, Prisma } from '@prisma/client';
import type { BaseRepository, FindManyOptions, TransactionContext } from './base-repository';

/**
 * メモリポジトリ
 * Memo エンティティに関するデータベース操作を提供します
 */
export class MemoRepository implements BaseRepository<Memo> {
  /**
   * 新しいメモを作成
   */
  async create(
    data: Omit<Memo, 'id' | 'createdAt' | 'updatedAt'>,
    options?: { executionId?: string },
    context?: TransactionContext,
  ): Promise<Memo> {
    const client = context?.tx || prisma;

    // Prismaの型要件を満たすように変換
    const createData: Prisma.MemoCreateInput = {
      // 基本情報
      content: data.content,
      type: data.type,
      // フラグ類 (nullの場合はデフォルト値を使用)
      isSecret: data.isSecret,
      isHidden: data.isHidden,
      isRememo: data.isRememo,
      hasAttachment: data.hasAttachment,
      // メタデータ (nullの場合はundefinedとして扱う)
      metadata: data.metadata === null ? undefined : data.metadata as Prisma.InputJsonValue,
      // リレーション
      channel: {
        connect: { id: data.channelId },
      },
      // オリジナルメモへの参照 (ReMemoの場合)
      ...(data.originalId
        ? {
          original: {
            connect: { id: data.originalId },
          },
        }
        : {}),
      // AssistantExecutionとの関連付け
      ...(options?.executionId
        ? {
          assistantExecutions: {
            connect: { id: options.executionId },
          },
        }
        : {}),
    };

    return client.memo.create({
      data: createData,
    });
  }

  /**
   * IDによるメモ検索
   */
  async findById(id: string, options?: { include?: any }, context?: TransactionContext): Promise<Memo | null> {
    const client = context?.tx || prisma;
    return client.memo.findUnique({
      where: { id },
      include: options?.include,
    });
  }

  /**
   * すべてのメモを取得
   */
  async findAll(context?: TransactionContext): Promise<Memo[]> {
    const client = context?.tx || prisma;
    return client.memo.findMany();
  }

  /**
   * 条件に一致するメモを検索
   */
  async findMany(criteria: Partial<Memo>, options?: FindManyOptions, context?: TransactionContext): Promise<Memo[]> {
    const client = context?.tx || prisma;
    return client.memo.findMany({
      where: criteria as Prisma.MemoWhereInput,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy as Prisma.MemoOrderByWithRelationInput,
      include: options?.include as Prisma.MemoInclude,
    });
  }

  /**
   * メモ情報を更新
   */
  async update(id: string, data: Partial<Omit<Memo, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<Memo> {
    const client = context?.tx || prisma;
    return client.memo.update({
      where: { id },
      data: data as Prisma.MemoUpdateInput,
    });
  }

  /**
   * メモを削除
   */
  async delete(id: string, context?: TransactionContext): Promise<Memo> {
    const client = context?.tx || prisma;
    return client.memo.delete({
      where: { id },
    });
  }

  /**
   * 複数のメモを一括作成
   */
  async createMany(dataList: Array<Omit<Memo, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<Memo[]> {
    const client = context?.tx || prisma;
    // SQLiteはcreateMany未対応なので、トランザクション内で個別に作成
    const results: Memo[] = [];
    for (const data of dataList) {
      const createData: Prisma.MemoCreateInput = {
        // 基本情報
        content: data.content,
        type: data.type,
        // フラグ類
        isSecret: data.isSecret,
        isHidden: data.isHidden,
        isRememo: data.isRememo,
        hasAttachment: data.hasAttachment,
        // メタデータ
        metadata: data.metadata === null ? undefined : data.metadata as Prisma.InputJsonValue,
        // リレーション
        channel: {
          connect: { id: data.channelId },
        },
        // オリジナルメモへの参照
        ...(data.originalId
          ? {
            original: {
              connect: { id: data.originalId },
            },
          }
          : {}),
      };

      const memo = await client.memo.create({
        data: createData,
      });
      results.push(memo);
    }
    return results;
  }

  /**
   * 条件に一致するメモを一括更新
   */
  async updateMany(criteria: Partial<Memo>, data: Partial<Omit<Memo, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.memo.updateMany({
      where: criteria as Prisma.MemoWhereInput,
      data: data as Prisma.MemoUpdateManyMutationInput,
    });
    return result.count;
  }

  /**
   * 条件に一致するメモを一括削除
   */
  async deleteMany(criteria: Partial<Memo>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.memo.deleteMany({
      where: criteria as Prisma.MemoWhereInput,
    });
    return result.count;
  }

  /**
   * 条件に一致するメモ数をカウント
   */
  async count(criteria?: Partial<Memo>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    return client.memo.count({
      where: criteria as Prisma.MemoWhereInput,
    });
  }

  // メモ固有のカスタムクエリ

  /**
   * チャンネルIDによるメモ取得
   */
  async findByChannelId(channelId: string, options?: FindManyOptions, context?: TransactionContext): Promise<Memo[]> {
    const client = context?.tx || prisma;
    return client.memo.findMany({
      where: {
        channelId,
        isHidden: false,
      },
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy || { createdAt: 'desc' },
      include: options?.include || {
        // ReMemo関連情報を取得
        rememos: true,
        original: true,
      },
    });
  }

  /**
   * ユーザー関連メソッドは削除（新スキーマに合わせて）
   */

  /**
   * メモの高度な検索
   * 内容、チャンネル、タイプ、タグなど複数の条件でメモを検索
   */
  async searchMemos(
    options: {
      query?: string;
      channelIds?: string[];
      types?: ('user' | 'assistant' | 'api')[];
      tagIds?: string[];
      startDate?: Date;
      endDate?: Date;
      limit?: number;
      offset?: number;
      includeHidden?: boolean;
      includeSecret?: boolean; // 秘密のメモも含めるかどうか
    },
    context?: TransactionContext,
  ): Promise<Memo[]> {
    const client = context?.tx || prisma;

    // 検索条件の構築
    const where: Prisma.MemoWhereInput = {
      isHidden: options.includeHidden ? undefined : false,
      isSecret: options.includeSecret ? undefined : false, // デフォルトで秘密のメモを除外
      // 内容による検索
      ...(options.query && {
        content: {
          contains: options.query,
        },
      }),
      // チャンネルによるフィルタリング
      ...(options.channelIds && options.channelIds.length > 0 && {
        channelId: {
          in: options.channelIds,
        },
      }),
      // タイプによるフィルタリング
      ...(options.types && options.types.length > 0 && {
        type: {
          in: options.types,
        },
      }),
      // 日付範囲によるフィルタリング
      ...(options.startDate && {
        createdAt: {
          gte: options.startDate,
          ...(options.endDate && { lte: options.endDate }),
        },
      }),
      ...(options.endDate && !options.startDate && {
        createdAt: {
          lte: options.endDate,
        },
      }),
      // タグによるフィルタリング
      ...(options.tagIds && options.tagIds.length > 0 && {
        tags: {
          some: {
            tagId: {
              in: options.tagIds,
            },
          },
        },
      }),
    };

    // クエリの実行
    return client.memo.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: options.offset || 0,
      take: options.limit || 50,
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
      },
    });
  }

  /**
   * メモの内容による全文検索
   * 単純な contains 検索を行います
   */
  async searchByContent(query: string, options?: FindManyOptions, context?: TransactionContext): Promise<Memo[]> {
    const client = context?.tx || prisma;
    return client.memo.findMany({
      where: {
        isHidden: false,
        content: {
          contains: query,
        },
      },
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy || { createdAt: 'desc' },
      include: options?.include,
    });
  }

  /**
   * ReMemoの元となったメモを検索
   */
  async findOriginalMemos(context?: TransactionContext): Promise<Memo[]> {
    const client = context?.tx || prisma;
    return client.memo.findMany({
      where: {
        rememos: {
          some: {},
        },
      },
      include: {
        rememos: true,
      },
    });
  }

  /**
   * 特定のタグを持つメモを検索
   */
  async findByTagId(tagId: string, options?: FindManyOptions, context?: TransactionContext): Promise<Memo[]> {
    const client = context?.tx || prisma;
    return client.memo.findMany({
      where: {
        tags: {
          some: {
            tagId,
          },
        },
        isHidden: false,
      },
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy || { createdAt: 'desc' },
      include: options?.include,
    });
  }

  /**
   * ReMemo作成
   * 元のメモを元にした新しいメモを作成し、関連付ける
   * originalIdを指定して元メモの情報を引き継ぎます
   * content、originalId以外のすべての情報を引き継ぎ、isHiddenはfalseに設定します
   */
  async createReMemo(originalId: string, newContent: string, channelId: string, context?: TransactionContext): Promise<Memo> {
    const client = context?.tx || prisma;

    // 元メモの情報を取得
    const originalMemo = await client.memo.findUnique({
      where: { id: originalId },
    });

    if (!originalMemo) {
      throw new Error('元のメモが見つかりません');
    }

    return client.memo.create({
      data: {
        // 新しく指定された内容
        content: newContent,
        type: originalMemo.type,
        isSecret: originalMemo.isSecret,
        isRememo: true,
        isHidden: false, // 常にfalse
        hasAttachment: originalMemo.hasAttachment,
        metadata: originalMemo.metadata,
        channel: {
          connect: { id: channelId },
        },
        original: {
          connect: { id: originalId },
        },
      },
    });
  }

  /**
   * 指定されたメモを元にしたReMemo一覧を取得
   */
  async findByOriginalId(originalId: string): Promise<Memo[]> {
    return await prisma.memo.findMany({
      where: {
        originalId,
        isRememo: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // ===== チャンネル固有のメソッド =====
}
