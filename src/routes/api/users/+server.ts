import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { UserRepository } from '$lib/services/db/repository/user-repository';

/**
 * GET /api/users
 * ユーザー一覧を取得
 */
export const GET: RequestHandler = async () => {
  try {
    const userRepository = new UserRepository();
    const users = await userRepository.findAll();

    return json({ users });
  } catch (error) {
    console.error('Error fetching users:', error);
    return json({
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    }, { status: 500 });
  }
};
