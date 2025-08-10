import { json } from '@sveltejs/kit';
import { UserRepository } from '$lib/services/db/repository/user-repository';
import type { RequestHandler } from './$types';

const userRepository = new UserRepository();

export const GET: RequestHandler = async () => {
  try {
    const user = await userRepository.getCurrentUser();
    return json(user);
  } catch (error) {
    console.error('ユーザー情報の取得に失敗しました:', error);
    return json(
      { message: 'ユーザー情報の取得に失敗しました' },
      { status: 500 },
    );
  }
};
