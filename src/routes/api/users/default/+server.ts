import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { UserRepository } from '$lib/services/db/repository/user-repository';

/**
 * GET /api/users/default
 * デフォルトユーザーを取得する
 */
export const GET: RequestHandler = async () => {
  try {
    const userRepository = new UserRepository();

    // ユーザーが存在するか確認
    const userCount = await userRepository.count();

    if (userCount === 0) {
      return json({
        error: 'デフォルトユーザーが存在しません',
      }, { status: 404 });
    }

    // 最初のユーザーを取得（デフォルトユーザー）
    const users = await userRepository.findAll();
    const defaultUser = users[0];

    return json({ user: defaultUser });
  } catch (error) {
    console.error('Error fetching default user:', error);
    return json({
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    }, { status: 500 });
  }
};
