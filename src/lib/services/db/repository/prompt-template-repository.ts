import { prisma } from '../client';
import type { PromptTemplate, Prisma } from '@prisma/client';
import type { BaseRepository, FindManyOptions, TransactionContext } from './base-repository';

export class PromptTemplateRepository implements BaseRepository<PromptTemplate> {
  // BaseRepositoryインターフェース実装
  async create(data: Omit<PromptTemplate, 'id' | 'createdAt' | 'updatedAt'>, context?: TransactionContext): Promise<PromptTemplate> {
    const client = context?.tx || prisma;
    return client.promptTemplate.create({
      data: data as Prisma.PromptTemplateCreateInput,
    });
  }

  async findById(id: string, context?: TransactionContext): Promise<PromptTemplate | null> {
    const client = context?.tx || prisma;
    return client.promptTemplate.findUnique({
      where: { id },
    });
  }

  async findAll(context?: TransactionContext): Promise<PromptTemplate[]> {
    const client = context?.tx || prisma;
    return client.promptTemplate.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findMany(criteria: Partial<PromptTemplate>, options?: FindManyOptions, context?: TransactionContext): Promise<PromptTemplate[]> {
    const client = context?.tx || prisma;
    return client.promptTemplate.findMany({
      where: criteria,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy,
    });
  }

  async update(id: string, data: Partial<Omit<PromptTemplate, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<PromptTemplate> {
    const client = context?.tx || prisma;
    return client.promptTemplate.update({
      where: { id },
      data: data as Prisma.PromptTemplateUpdateInput,
    });
  }

  async delete(id: string, context?: TransactionContext): Promise<PromptTemplate> {
    const client = context?.tx || prisma;
    return client.promptTemplate.delete({
      where: { id },
    });
  }

  async createMany(dataList: Array<Omit<PromptTemplate, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<PromptTemplate[]> {
    const client = context?.tx || prisma;
    await client.promptTemplate.createMany({
      data: dataList as Prisma.PromptTemplateCreateInput[],
    });
    // createManyは作成されたレコードを返さないため、別途取得
    return this.findAll(context);
  }

  async updateMany(
    criteria: Partial<PromptTemplate>,
    data: Partial<Omit<PromptTemplate, 'id' | 'createdAt' | 'updatedAt'>>,
    context?: TransactionContext,
  ): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.promptTemplate.updateMany({
      where: criteria,
      data: data as Prisma.PromptTemplateUpdateInput,
    });
    return result.count;
  }

  async deleteMany(criteria: Partial<PromptTemplate>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.promptTemplate.deleteMany({
      where: criteria,
    });
    return result.count;
  }

  async count(criteria?: Partial<PromptTemplate>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    return client.promptTemplate.count({
      where: criteria,
    });
  }

  // 追加メソッド
  async findByName(name: string, context?: TransactionContext): Promise<PromptTemplate | null> {
    const client = context?.tx || prisma;
    return client.promptTemplate.findUnique({
      where: { name },
    });
  }

  async findBuiltins(context?: TransactionContext): Promise<PromptTemplate[]> {
    const client = context?.tx || prisma;
    return client.promptTemplate.findMany({
      where: { isBuiltIn: true },
      orderBy: { name: 'asc' },
    });
  }

  async findUserDefined(context?: TransactionContext): Promise<PromptTemplate[]> {
    const client = context?.tx || prisma;
    return client.promptTemplate.findMany({
      where: { isBuiltIn: false },
      orderBy: { name: 'asc' },
    });
  }

  async upsertByName(name: string, data: Prisma.PromptTemplateCreateInput, context?: TransactionContext): Promise<PromptTemplate> {
    const client = context?.tx || prisma;
    return client.promptTemplate.upsert({
      where: { name },
      update: {
        expandedText: data.expandedText,
        category: data.category,
        updatedAt: new Date(),
      },
      create: data,
    });
  }

  async countBuiltins(context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    return client.promptTemplate.count({
      where: { isBuiltIn: true },
    });
  }
}
