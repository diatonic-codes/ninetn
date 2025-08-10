/**
 * リポジトリパターンの基本インターフェース
 * すべてのリポジトリクラスはこのインターフェースを実装する
 */
export interface BaseRepository<T, ID = string> {
  // 基本的なCRUD操作
  create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T>;
  findById(id: ID): Promise<T | null>;
  findAll(): Promise<T[]>;
  findMany(criteria: Partial<T>, options?: FindManyOptions): Promise<T[]>;
  update(id: ID, data: Partial<Omit<T, 'id' | 'createdAt' | 'updatedAt'>>): Promise<T>;
  delete(id: ID): Promise<T>;

  // バッチ操作
  createMany(dataList: Array<Omit<T, 'id' | 'createdAt' | 'updatedAt'>>): Promise<T[]>;
  updateMany(criteria: Partial<T>, data: Partial<Omit<T, 'id' | 'createdAt' | 'updatedAt'>>): Promise<number>;
  deleteMany(criteria: Partial<T>): Promise<number>;

  // カウント操作
  count(criteria?: Partial<T>): Promise<number>;
}

/**
 * クエリ実行オプション
 */
export interface FindManyOptions {
  skip?: number;
  take?: number;
  orderBy?: OrderBy;
  include?: Record<string, boolean | object>;
}

/**
 * ソート順指定
 */
export type OrderBy = Record<string, 'asc' | 'desc'>;

/**
 * トランザクションコンテキスト
 */
export interface TransactionContext {
  tx: any; // Prismaトランザクションオブジェクト
}
