import { prisma } from '../client';
import type { Folder, Prisma } from '@prisma/client';
import type { BaseRepository, FindManyOptions, TransactionContext } from './base-repository';

/**
 * フォルダリポジトリ
 * Folder エンティティに関するデータベース操作を提供します
 */
export class FolderRepository implements BaseRepository<Folder> {
  /**
   * 新しいフォルダを作成
   */
  async create(data: Omit<Folder, 'id' | 'createdAt' | 'updatedAt'>, context?: TransactionContext): Promise<Folder> {
    const client = context?.tx || prisma;
    // Prismaの型要件を満たすように変換
    const createData: Prisma.FolderCreateInput = {
      name: data.name,
      ...(data.parentId
        ? {
          parent: {
            connect: { id: data.parentId },
          },
        }
        : {}),
    };

    return client.folder.create({
      data: createData,
    });
  }

  /**
   * IDによるフォルダ検索
   */
  async findById(id: string, context?: TransactionContext): Promise<Folder | null> {
    const client = context?.tx || prisma;
    return client.folder.findUnique({
      where: { id },
    });
  }

  /**
   * すべてのフォルダを取得
   */
  async findAll(context?: TransactionContext): Promise<Folder[]> {
    const client = context?.tx || prisma;
    return client.folder.findMany();
  }

  /**
   * 条件に一致するフォルダを検索
   */
  async findMany(criteria: Partial<Folder>, options?: FindManyOptions, context?: TransactionContext): Promise<Folder[]> {
    const client = context?.tx || prisma;
    return client.folder.findMany({
      where: criteria as Prisma.FolderWhereInput,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy as Prisma.FolderOrderByWithRelationInput,
      include: options?.include as Prisma.FolderInclude,
    });
  }

  /**
   * フォルダ情報を更新
   */
  async update(id: string, data: Partial<Omit<Folder, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<Folder> {
    const client = context?.tx || prisma;
    return client.folder.update({
      where: { id },
      data: data as Prisma.FolderUpdateInput,
    });
  }

  /**
   * フォルダを削除
   */
  async delete(id: string, context?: TransactionContext): Promise<Folder> {
    const client = context?.tx || prisma;
    return client.folder.delete({
      where: { id },
    });
  }

  /**
   * 複数のフォルダを一括作成
   */
  async createMany(dataList: Array<Omit<Folder, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<Folder[]> {
    const client = context?.tx || prisma;
    // SQLiteはcreateMany未対応なので、トランザクション内で個別に作成
    const results: Folder[] = [];
    for (const data of dataList) {
      const createData: Prisma.FolderCreateInput = {
        name: data.name,
        ...(data.parentId
          ? {
            parent: {
              connect: { id: data.parentId },
            },
          }
          : {}),
      };

      const folder = await client.folder.create({
        data: createData,
      });
      results.push(folder);
    }
    return results;
  }

  /**
   * 条件に一致するフォルダを一括更新
   */
  async updateMany(criteria: Partial<Folder>, data: Partial<Omit<Folder, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.folder.updateMany({
      where: criteria as Prisma.FolderWhereInput,
      data: data as Prisma.FolderUpdateManyMutationInput,
    });
    return result.count;
  }

  /**
   * 条件に一致するフォルダを一括削除
   */
  async deleteMany(criteria: Partial<Folder>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.folder.deleteMany({
      where: criteria as Prisma.FolderWhereInput,
    });
    return result.count;
  }

  /**
   * 条件に一致するフォルダ数をカウント
   */
  async count(criteria?: Partial<Folder>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    return client.folder.count({
      where: criteria as Prisma.FolderWhereInput,
    });
  }

  // フォルダ固有のカスタムクエリ

  /**
   * ルートフォルダ検索
   * 親フォルダを持たないフォルダを取得
   */
  async findRootFolders(context?: TransactionContext): Promise<Folder[]> {
    const client = context?.tx || prisma;
    return client.folder.findMany({
      where: {
        parentId: null,
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * 指定した親フォルダに属するサブフォルダを取得
   */
  async findSubFolders(parentId: string, context?: TransactionContext): Promise<Folder[]> {
    const client = context?.tx || prisma;
    return client.folder.findMany({
      where: { parentId },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * フォルダ階層全体を取得
   * チャンネルも含めて取得するオプション付き
   */
  async findFolderHierarchy(includeChannels: boolean = false, context?: TransactionContext): Promise<Folder[]> {
    const client = context?.tx || prisma;
    return client.folder.findMany({
      include: {
        children: true,
        channels: includeChannels,
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * フォルダ名による検索（部分一致）
   */
  async findByNameContains(nameFragment: string, context?: TransactionContext): Promise<Folder[]> {
    const client = context?.tx || prisma;
    return client.folder.findMany({
      where: {
        name: {
          contains: nameFragment,
        },
      },
    });
  }

  /**
   * フォルダの親フォルダを変更
   */
  async moveFolder(
    folderId: string,
    newParentId: string | null,
    context?: TransactionContext,
  ): Promise<Folder> {
    const client = context?.tx || prisma;

    return client.folder.update({
      where: { id: folderId },
      data: { parentId: newParentId },
    });
  }
}
