import { prisma } from '../client';
import type { Channel, Prisma } from '@prisma/client';
import type { BaseRepository, FindManyOptions, TransactionContext } from './base-repository';

/**
 * チャンネルリポジトリ
 * Channel エンティティに関するデータベース操作を提供します
 */
export class ChannelRepository implements BaseRepository<Channel> {
  /**
   * 新しいチャンネルを作成
   */
  async create(data: Omit<Channel, 'id' | 'createdAt' | 'updatedAt'>, context?: TransactionContext): Promise<Channel> {
    const client = context?.tx || prisma;
    // Prismaの型要件を満たすように変換
    const createData: Prisma.ChannelCreateInput = {
      name: data.name,
      description: data.description,
      isPinned: data.isPinned,
      isSecret: data.isSecret,
      isArchived: data.isArchived,
      ...(data.folderId
        ? {
          folder: {
            connect: { id: data.folderId },
          },
        }
        : {}),
    };

    return client.channel.create({
      data: createData,
    });
  }

  /**
   * IDによるチャンネル検索
   */
  async findById(id: string, context?: TransactionContext): Promise<Channel | null> {
    const client = context?.tx || prisma;
    return client.channel.findUnique({
      where: { id },
    });
  }

  /**
   * すべてのチャンネルを取得
   */
  async findAll(
    { includeSecret = false, includeArchived = false }: { includeSecret?: boolean; includeArchived?: boolean } = {},
    context?: TransactionContext,
  ): Promise<Channel[]> {
    const client = context?.tx || prisma;
    return client.channel.findMany({
      where: {
        ...(includeSecret ? {} : { isSecret: false }),
        ...(includeArchived ? {} : { isArchived: false }),
      },
      orderBy: [
        { name: 'asc' },
        { updatedAt: 'desc' },
      ],
    });
  }

  /**
   * 条件に一致するチャンネルを検索
   */
  async findMany(criteria: Partial<Channel>, options?: FindManyOptions, context?: TransactionContext): Promise<Channel[]> {
    const client = context?.tx || prisma;
    return client.channel.findMany({
      where: criteria as Prisma.ChannelWhereInput,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy as Prisma.ChannelOrderByWithRelationInput,
      include: options?.include as Prisma.ChannelInclude,
    });
  }

  /**
   * チャンネル情報を更新
   */
  async update(id: string, data: Partial<Omit<Channel, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<Channel> {
    const client = context?.tx || prisma;
    return client.channel.update({
      where: { id },
      data: data as Prisma.ChannelUpdateInput,
    });
  }

  /**
   * チャンネルを削除
   */
  async delete(id: string, context?: TransactionContext): Promise<Channel> {
    const client = context?.tx || prisma;
    return client.channel.delete({
      where: { id },
    });
  }

  /**
   * 複数のチャンネルを一括作成
   */
  async createMany(dataList: Array<Omit<Channel, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<Channel[]> {
    const client = context?.tx || prisma;
    // SQLiteはcreateMany未対応なので、トランザクション内で個別に作成
    const results: Channel[] = [];
    for (const data of dataList) {
      const createData: Prisma.ChannelCreateInput = {
        name: data.name,
        description: data.description,
        isPinned: data.isPinned,
        isSecret: data.isSecret,
        isArchived: data.isArchived,
        ...(data.folderId
          ? {
            folder: {
              connect: { id: data.folderId },
            },
          }
          : {}),
      };

      const channel = await client.channel.create({
        data: createData,
      });
      results.push(channel);
    }
    return results;
  }

  /**
   * 条件に一致するチャンネルを一括更新
   */
  async updateMany(criteria: Partial<Channel>, data: Partial<Omit<Channel, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.channel.updateMany({
      where: criteria as Prisma.ChannelWhereInput,
      data: data as Prisma.ChannelUpdateManyMutationInput,
    });
    return result.count;
  }

  /**
   * 条件に一致するチャンネルを一括削除
   */
  async deleteMany(criteria: Partial<Channel>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.channel.deleteMany({
      where: criteria as Prisma.ChannelWhereInput,
    });
    return result.count;
  }

  /**
   * 条件に一致するチャンネル数をカウント
   */
  async count(criteria?: Partial<Channel>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    return client.channel.count({
      where: criteria as Prisma.ChannelWhereInput,
    });
  }

  // チャンネル固有のカスタムクエリ

  /**
   * フォルダに属するチャンネルを取得
   */
  async findByFolderId(
    folderId: string,
    { includeSecret = false, includeArchived = false }: { includeSecret?: boolean; includeArchived?: boolean } = {},
    context?: TransactionContext,
  ): Promise<Channel[]> {
    const client = context?.tx || prisma;
    return client.channel.findMany({
      where: {
        folderId,
        ...(includeSecret ? {} : { isSecret: false }),
        ...(includeArchived ? {} : { isArchived: false }),
      },
      orderBy: [
        { name: 'asc' },
        { updatedAt: 'desc' },
      ],
    });
  }

  /**
   * フォルダに属さないルートレベルのチャンネルを取得
   */
  async findRootChannels(
    { includeSecret = false, includeArchived = false }: { includeSecret?: boolean; includeArchived?: boolean } = {},
    context?: TransactionContext,
  ): Promise<Channel[]> {
    const client = context?.tx || prisma;
    return client.channel.findMany({
      where: {
        folderId: null,
        ...(includeSecret ? {} : { isSecret: false }),
        ...(includeArchived ? {} : { isArchived: false }),
      },
      orderBy: [
        { name: 'asc' },
        { updatedAt: 'desc' },
      ],
    });
  }

  /**
   * チャンネル名による検索（部分一致）
   */
  async findByNameContains(
    nameFragment: string,
    { includeSecret = false, includeArchived = false }: { includeSecret?: boolean; includeArchived?: boolean } = {},
    context?: TransactionContext,
  ): Promise<Channel[]> {
    const client = context?.tx || prisma;
    return client.channel.findMany({
      where: {
        name: {
          contains: nameFragment,
        },
        ...(includeSecret ? {} : { isSecret: false }),
        ...(includeArchived ? {} : { isArchived: false }),
      },
    });
  }

  /**
   * チャンネルのフォルダを変更
   */
  async moveChannel(
    channelId: string,
    newFolderId: string | null,
    context?: TransactionContext,
  ): Promise<Channel> {
    const client = context?.tx || prisma;

    return client.channel.update({
      where: { id: channelId },
      data: { folderId: newFolderId },
    });
  }
}
