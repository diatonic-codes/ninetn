import { prisma } from '../client';
import type { User, Prisma } from '@prisma/client';
import type { BaseRepository, FindManyOptions, TransactionContext } from './base-repository';

/**
 * ユーザーリポジトリ
 * User エンティティに関するデータベース操作を提供します
 */
export class UserRepository implements BaseRepository<User> {
  /**
   * 新しいユーザーを作成
   */
  async create(data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>, context?: TransactionContext): Promise<User> {
    const client = context?.tx || prisma;
    return client.user.create({
      data: data as Prisma.UserCreateInput,
    });
  }

  /**
   * IDによるユーザー検索
   */
  async findById(id: string, context?: TransactionContext): Promise<User | null> {
    const client = context?.tx || prisma;
    return client.user.findUnique({
      where: { id },
    });
  }

  /**
   * すべてのユーザーを取得
   */
  async findAll(context?: TransactionContext): Promise<User[]> {
    const client = context?.tx || prisma;
    return client.user.findMany();
  }

  /**
   * 条件に一致するユーザーを検索
   */
  async findMany(criteria: Partial<User>, options?: FindManyOptions, context?: TransactionContext): Promise<User[]> {
    const client = context?.tx || prisma;
    return client.user.findMany({
      where: criteria as Prisma.UserWhereInput,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy as Prisma.UserOrderByWithRelationInput,
    });
  }

  /**
   * ユーザー情報を更新
   */
  async update(id: string, data: Partial<Omit<User, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<User> {
    const client = context?.tx || prisma;
    return client.user.update({
      where: { id },
      data: data as Prisma.UserUpdateInput,
    });
  }

  /**
   * ユーザーを削除
   */
  async delete(id: string, context?: TransactionContext): Promise<User> {
    const client = context?.tx || prisma;
    return client.user.delete({
      where: { id },
    });
  }

  /**
   * 複数のユーザーを一括作成
   */
  async createMany(dataList: Array<Omit<User, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<User[]> {
    const client = context?.tx || prisma;
    // SQLiteはcreateMany未対応なので、トランザクション内で個別に作成
    const results: User[] = [];
    for (const data of dataList) {
      const user = await client.user.create({
        data: data as Prisma.UserCreateInput,
      });
      results.push(user);
    }
    return results;
  }

  /**
   * 条件に一致するユーザーを一括更新
   */
  async updateMany(criteria: Partial<User>, data: Partial<Omit<User, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.user.updateMany({
      where: criteria as Prisma.UserWhereInput,
      data: data as Prisma.UserUpdateManyMutationInput,
    });
    return result.count;
  }

  /**
   * 条件に一致するユーザーを一括削除
   */
  async deleteMany(criteria: Partial<User>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.user.deleteMany({
      where: criteria as Prisma.UserWhereInput,
    });
    return result.count;
  }

  /**
   * 条件に一致するユーザー数をカウント
   */
  async count(criteria?: Partial<User>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    return client.user.count({
      where: criteria as Prisma.UserWhereInput,
    });
  }

  /**
   * 現在のユーザーを取得（初回時は自動作成）
   * シングルユーザー想定なので最初のユーザーを返す
   */
  async getCurrentUser(context?: TransactionContext): Promise<User> {
    const client = context?.tx || prisma;

    // 既存ユーザーを検索
    const existingUser = await client.user.findFirst();

    if (existingUser) {
      return existingUser;
    }

    // ユーザーが存在しない場合は作成
    return client.user.create({
      data: {
        name: 'ユーザー',
      },
    });
  }

  /**
   * 現在のユーザーの名前を更新
   */
  async updateCurrentUserName(name: string, context?: TransactionContext): Promise<User> {
    const client = context?.tx || prisma;

    const currentUser = await this.getCurrentUser(context);

    return client.user.update({
      where: { id: currentUser.id },
      data: { name },
    });
  }
}
