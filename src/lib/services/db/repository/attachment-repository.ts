import { prisma } from '../client';
import type { Attachment, MemoAttachment, Prisma } from '@prisma/client';
import type { BaseRepository, FindManyOptions, TransactionContext } from './base-repository';

/**
 * アタッチメントリポジトリ
 * Attachment エンティティに関するデータベース操作を提供します
 */
export class AttachmentRepository implements BaseRepository<Attachment> {
  /**
   * アタッチメントを作成
   */
  async create(
    data: Omit<Attachment, 'id' | 'createdAt' | 'updatedAt'>,
    context?: TransactionContext,
  ): Promise<Attachment> {
    const client = context?.tx || prisma;

    // 多対多関係なので、memos フィールドを除外してAttachmentを作成
    const createData: Prisma.AttachmentUncheckedCreateInput = {
      source: data.source,
      title: data.title,
      summary: data.summary,
      type: data.type,
      status: data.status,
      size: data.size,
      mimeType: data.mimeType,
      errorMessage: data.errorMessage,
      metadata: data.metadata === null ? undefined : data.metadata as Prisma.InputJsonValue,
    };

    return await client.attachment.create({ data: createData });
  }

  /**
   * IDでアタッチメントを取得
   */
  async findById(id: string): Promise<Attachment | null> {
    return await prisma.attachment.findUnique({
      where: { id },
    });
  }

  /**
   * 全てのアタッチメントを取得
   */
  async findAll(): Promise<Attachment[]> {
    return await prisma.attachment.findMany();
  }

  /**
   * 条件に基づいてアタッチメントを検索
   */
  async findMany(criteria: Partial<Omit<Attachment, 'metadata'>>, options?: FindManyOptions): Promise<Attachment[]> {
    return await prisma.attachment.findMany({
      where: criteria as Prisma.AttachmentWhereInput,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy,
    });
  }

  /**
   * アタッチメントを更新
   */
  async update(
    id: string,
    data: Partial<Omit<Attachment, 'id' | 'createdAt' | 'updatedAt'>>,
    context?: TransactionContext,
  ): Promise<Attachment> {
    const client = context?.tx || prisma;

    const updateData: Prisma.AttachmentUpdateInput = {
      ...(data.source !== undefined && { source: data.source }),
      ...(data.title !== undefined && { title: data.title }),
      ...(data.summary !== undefined && { summary: data.summary }),
      ...(data.type !== undefined && { type: data.type }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.size !== undefined && { size: data.size }),
      ...(data.mimeType !== undefined && { mimeType: data.mimeType }),
      ...(data.errorMessage !== undefined && { errorMessage: data.errorMessage }),
      ...(data.metadata !== undefined && {
        metadata: data.metadata === null ? undefined : data.metadata as Prisma.InputJsonValue,
      }),
    };

    return await client.attachment.update({
      where: { id },
      data: updateData,
    });
  }

  /**
   * アタッチメントを削除
   */
  async delete(id: string): Promise<Attachment> {
    return await prisma.attachment.delete({
      where: { id },
    });
  }

  /**
   * 複数のアタッチメントを作成
   */
  async createMany(dataList: Array<Omit<Attachment, 'id' | 'createdAt' | 'updatedAt'>>): Promise<Attachment[]> {
    const results: Attachment[] = [];
    for (const data of dataList) {
      const attachment = await this.create(data);
      results.push(attachment);
    }
    return results;
  }

  /**
   * 複数のアタッチメントを更新
   */
  async updateMany(
    criteria: Partial<Omit<Attachment, 'metadata'>>,
    data: Partial<Omit<Attachment, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<number> {
    const result = await prisma.attachment.updateMany({
      where: criteria as Prisma.AttachmentWhereInput,
      data: data as Prisma.AttachmentUpdateManyMutationInput,
    });
    return result.count;
  }

  /**
   * 複数のアタッチメントを削除
   */
  async deleteMany(criteria: Partial<Omit<Attachment, 'metadata'>>): Promise<number> {
    const result = await prisma.attachment.deleteMany({
      where: criteria as Prisma.AttachmentWhereInput,
    });
    return result.count;
  }

  /**
   * アタッチメントの数をカウント
   */
  async count(criteria?: Partial<Omit<Attachment, 'metadata'>>): Promise<number> {
    return await prisma.attachment.count({
      where: criteria as Prisma.AttachmentWhereInput,
    });
  }

  /**
   * アタッチメントを作成し、同時にメモと関連付ける
   */
  async createWithMemo(
    attachmentData: Omit<Attachment, 'id' | 'createdAt' | 'updatedAt'>,
    memoId: string,
    context?: TransactionContext,
  ): Promise<{ attachment: Attachment; memoAttachment: MemoAttachment }> {
    const client = context?.tx || prisma;

    // トランザクション内で実行
    return await client.$transaction(async (tx) => {
      // アタッチメントを作成
      const attachment = await this.create(attachmentData, { tx });

      // メモとの関連付けを作成
      const memoAttachment = await tx.memoAttachment.create({
        data: {
          memoId,
          attachmentId: attachment.id,
        },
      });

      return { attachment, memoAttachment };
    });
  }

  // ===== 以下はAttachment固有のメソッド =====

  /**
   * URLでアタッチメントを検索（重複チェック用）
   */
  async findBySource(source: string): Promise<Attachment | null> {
    return await prisma.attachment.findFirst({
      where: { source },
    });
  }

  /**
   * メモとアタッチメントの関連を作成
   */
  async createMemoAttachment(memoId: string, attachmentId: string): Promise<MemoAttachment> {
    return await prisma.memoAttachment.create({
      data: {
        memoId,
        attachmentId,
      },
    });
  }

  /**
   * メモに関連するアタッチメントを取得
   */
  async findByMemoId(memoId: string): Promise<Attachment[]> {
    const memoAttachments = await prisma.memoAttachment.findMany({
      where: { memoId },
      include: {
        attachment: true,
      },
    });

    return memoAttachments.map((ma) => ma.attachment);
  }

  /**
   * メモとアタッチメントの関連を削除
   */
  async deleteMemoAttachment(memoId: string, attachmentId: string): Promise<MemoAttachment> {
    return await prisma.memoAttachment.delete({
      where: {
        memoId_attachmentId: {
          memoId,
          attachmentId,
        },
      },
    });
  }

  /**
   * アタッチメントのメタデータを更新（サムネイル情報など）
   */
  async updateMetadata(id: string, metadata: Prisma.InputJsonValue): Promise<Attachment> {
    return await prisma.attachment.update({
      where: { id },
      data: { metadata },
    });
  }

  /**
   * チャンネル内のアタッチメントを取得
   */
  async findByChannelId(channelId: string): Promise<Attachment[]> {
    const memoAttachments = await prisma.memoAttachment.findMany({
      where: {
        memo: {
          channelId,
        },
      },
      include: {
        attachment: true,
      },
    });

    return memoAttachments.map((ma) => ma.attachment);
  }

  /**
   * ステータス別にアタッチメントを取得
   */
  async findByStatus(status: string): Promise<Attachment[]> {
    return await prisma.attachment.findMany({
      where: { status },
    });
  }

  /**
   * タイプ別にアタッチメントを取得
   */
  async findByType(type: string): Promise<Attachment[]> {
    return await prisma.attachment.findMany({
      where: { type },
    });
  }

  /**
   * 期間内に作成されたアタッチメントを取得
   */
  async findByDateRange(startDate: Date, endDate: Date): Promise<Attachment[]> {
    return await prisma.attachment.findMany({
      where: {
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
    });
  }
}
