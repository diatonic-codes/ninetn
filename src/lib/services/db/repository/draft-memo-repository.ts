import { prisma } from '../client';
import type { DraftMemo, Prisma } from '@prisma/client';
import type { BaseRepository, FindManyOptions, TransactionContext } from './base-repository';

/**
 * ドラフトメモリポジトリ
 * DraftMemo エンティティに関するデータベース操作を提供します
 */
export class DraftMemoRepository implements BaseRepository<DraftMemo> {
  /**
   * 新しいドラフトメモを作成
   */
  async create(
    data: Omit<DraftMemo, 'id' | 'createdAt' | 'updatedAt'>,
    context?: TransactionContext,
  ): Promise<DraftMemo> {
    const client = context?.tx || prisma;

    // Prismaの型要件を満たすように変換
    const createData: Prisma.DraftMemoCreateInput = {
      // 基本情報
      content: data.content,
      type: data.type,
      approvalStatus: data.approvalStatus || 'pending',
      // フラグ類 (nullの場合はデフォルト値を使用)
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
    };

    return client.draftMemo.create({
      data: createData,
    });
  }

  /**
   * IDによるドラフトメモ検索
   */
  async findById(id: string, options?: { include?: any }, context?: TransactionContext): Promise<DraftMemo | null> {
    const client = context?.tx || prisma;
    return client.draftMemo.findUnique({
      where: { id },
      include: options?.include,
    });
  }

  /**
   * すべてのドラフトメモを取得
   */
  async findAll(context?: TransactionContext): Promise<DraftMemo[]> {
    const client = context?.tx || prisma;
    return client.draftMemo.findMany();
  }

  /**
   * 条件に一致するドラフトメモを検索
   */
  async findMany(criteria: Partial<DraftMemo>, options?: FindManyOptions, context?: TransactionContext): Promise<DraftMemo[]> {
    const client = context?.tx || prisma;
    return client.draftMemo.findMany({
      where: criteria as Prisma.DraftMemoWhereInput,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy as Prisma.DraftMemoOrderByWithRelationInput,
      include: options?.include as Prisma.DraftMemoInclude,
    });
  }

  /**
   * ドラフトメモ情報を更新
   */
  async update(id: string, data: Partial<Omit<DraftMemo, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<DraftMemo> {
    const client = context?.tx || prisma;
    return client.draftMemo.update({
      where: { id },
      data: data as Prisma.DraftMemoUpdateInput,
    });
  }

  /**
   * ドラフトメモを削除
   */
  async delete(id: string, context?: TransactionContext): Promise<DraftMemo> {
    const client = context?.tx || prisma;
    return client.draftMemo.delete({
      where: { id },
    });
  }

  /**
   * 複数のドラフトメモを一括作成
   */
  async createMany(dataList: Array<Omit<DraftMemo, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<DraftMemo[]> {
    const client = context?.tx || prisma;
    // SQLiteはcreateMany未対応なので、トランザクション内で個別に作成
    const results: DraftMemo[] = [];
    for (const data of dataList) {
      const createData: Prisma.DraftMemoCreateInput = {
        // 基本情報
        content: data.content,
        type: data.type,
        approvalStatus: data.approvalStatus || 'pending',
        // フラグ類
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

      const draftMemo = await client.draftMemo.create({
        data: createData,
      });
      results.push(draftMemo);
    }
    return results;
  }

  /**
   * 条件に一致するドラフトメモを一括更新
   */
  async updateMany(
    criteria: Partial<DraftMemo>,
    data: Partial<Omit<DraftMemo, 'id' | 'createdAt' | 'updatedAt'>>,
    context?: TransactionContext,
  ): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.draftMemo.updateMany({
      where: criteria as Prisma.DraftMemoWhereInput,
      data: data as Prisma.DraftMemoUpdateManyMutationInput,
    });
    return result.count;
  }

  /**
   * 条件に一致するドラフトメモを一括削除
   */
  async deleteMany(criteria: Partial<DraftMemo>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.draftMemo.deleteMany({
      where: criteria as Prisma.DraftMemoWhereInput,
    });
    return result.count;
  }

  /**
   * 条件に一致するドラフトメモ数をカウント
   */
  async count(criteria?: Partial<DraftMemo>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    return client.draftMemo.count({
      where: criteria as Prisma.DraftMemoWhereInput,
    });
  }

  // ドラフトメモ固有のカスタムクエリ

  /**
   * チャンネルIDによるドラフトメモ取得
   */
  async findByChannelId(channelId: string, options?: FindManyOptions, context?: TransactionContext): Promise<DraftMemo[]> {
    const client = context?.tx || prisma;
    return client.draftMemo.findMany({
      where: {
        channelId,
      },
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy || { createdAt: 'desc' },
      include: options?.include || {
        channel: true,
        original: true,
      },
    });
  }

  /**
   * 承認ステータスによるドラフトメモ検索
   */
  async findByApprovalStatus(
    status: 'pending' | 'approved' | 'rejected',
    options?: FindManyOptions,
    context?: TransactionContext,
  ): Promise<DraftMemo[]> {
    const client = context?.tx || prisma;
    return client.draftMemo.findMany({
      where: {
        approvalStatus: status,
      },
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy || { createdAt: 'desc' },
      include: options?.include || {
        channel: true,
        original: true,
      },
    });
  }

  /**
   * 保留中のドラフトメモを取得
   */
  async findPendingDrafts(options?: FindManyOptions, context?: TransactionContext): Promise<DraftMemo[]> {
    return this.findByApprovalStatus('pending', options, context);
  }

  /**
   * ドラフトメモを承認して通常のメモに変換（新しいトランザクションを開始）
   */
  async approveDraft(draftId: string, context?: TransactionContext): Promise<{ memo: any; approvedDraft: DraftMemo }> {
    const client = context?.tx || prisma;

    // トランザクション内で実行
    return await client.$transaction(async (tx) => {
      return await this.approveDraftWithContext(draftId, { tx });
    });
  }

  /**
   * ドラフトメモを承認して通常のメモに変換（既存のトランザクションコンテキストを使用）
   */
  async approveDraftWithContext(draftId: string, context: TransactionContext): Promise<{ memo: any; approvedDraft: DraftMemo }> {
    const tx = context.tx;

    // ドラフトメモを取得
    const draft = await tx.draftMemo.findUnique({
      where: { id: draftId },
      include: { channel: true, original: true },
    });

    if (!draft) {
      throw new Error('ドラフトメモが見つかりません');
    }

    if (draft.approvalStatus !== 'pending') {
      throw new Error('このドラフトは既に処理済みです');
    }

    // 通常のメモを作成
    const memo = await tx.memo.create({
      data: {
        content: draft.content,
        type: draft.type,
        isRememo: draft.isRememo,
        hasAttachment: draft.hasAttachment,
        metadata: draft.metadata,
        channel: {
          connect: { id: draft.channelId },
        },
        ...(draft.originalId
          ? {
            original: {
              connect: { id: draft.originalId },
            },
          }
          : {}),
      },
    });

    // ドラフトメモのステータスを承認済みに更新（削除しない）
    const approvedDraft = await tx.draftMemo.update({
      where: { id: draftId },
      data: { approvalStatus: 'approved' },
    });

    return { memo, approvedDraft };
  }

  /**
   * ドラフトメモを拒否
   */
  async rejectDraft(draftId: string, context?: TransactionContext): Promise<DraftMemo> {
    return this.update(draftId, { approvalStatus: 'rejected' }, context);
  }
}
