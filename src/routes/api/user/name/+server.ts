import { json } from '@sveltejs/kit';
import { UserRepository } from '$lib/services/db/repository/user-repository';
import type { RequestHandler } from './$types';

const userRepository = new UserRepository();

export const POST: RequestHandler = async ({ request }) => {
  try {
    const { name } = await request.json();

    if (!name || typeof name !== 'string' || !name.trim()) {
      return json(
        { message: 'ユーザー名が無効です' },
        { status: 400 },
      );
    }

    const trimmedName = name.trim();
    if (trimmedName.length > 100) {
      return json(
        { message: 'ユーザー名は100文字以内で入力してください' },
        { status: 400 },
      );
    }

    const updatedUser = await userRepository.updateCurrentUserName(trimmedName);
    return json(updatedUser);
  } catch (error) {
    console.error('ユーザー名の更新に失敗しました:', error);
    return json(
      { message: 'ユーザー名の更新に失敗しました' },
      { status: 500 },
    );
  }
};
