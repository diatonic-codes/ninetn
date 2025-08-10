import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { ChannelRepository } from '$lib/services/db/repository/channel-repository';

/**
 * GET /api/channels?includeArchived={boolean}&includeSecret={boolean}&folderId={folderId}&rootOnly={boolean}
 * チャンネル一覧を取得
 * - includeArchived=true: アーカイブされたチャンネルも含める（デフォルト: false）
 * - includeSecret=true: シークレットチャンネルも含める（デフォルト: false）
 * - folderId: 特定のフォルダに属するチャンネルを取得
 * - rootOnly=true: フォルダに属さないチャンネルのみを取得（デフォルト: false）
 */
export const GET: RequestHandler = async ({ url }) => {
  try {
    // 全てのフラグはデフォルトでfalse
    const includeArchived = url.searchParams.get('includeArchived') === 'true';
    const includeSecret = url.searchParams.get('includeSecret') === 'true';
    const rootOnly = url.searchParams.get('rootOnly') === 'true';
    const folderId = url.searchParams.get('folderId');

    const channelRepository = new ChannelRepository();
    let channels;

    if (folderId) {
      // 特定のフォルダに属するチャンネルを取得
      channels = await channelRepository.findByFolderId(folderId, { includeArchived, includeSecret });
    } else if (rootOnly) {
      // フォルダに属さないチャンネルのみを取得
      channels = await channelRepository.findRootChannels({ includeArchived, includeSecret });
    } else {
      // 全てのチャンネルを取得
      channels = await channelRepository.findAll({ includeArchived, includeSecret });
    }

    return json({ channels });
  } catch (error) {
    console.error('Error fetching channels:', error);
    return json({
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    }, { status: 500 }); // エラーステータスを500に修正
  }
};

/**
 * POST /api/channels
 * 新しいチャンネルを作成
 */
export const POST: RequestHandler = async ({ request }) => {
  try {
    const channelData = await request.json();

    // 必須項目のバリデーション
    if (!channelData.name) {
      return json({ error: 'チャンネル名は必須です' }, { status: 400 });
    }

    // デフォルト値の設定
    const channelCreateData = {
      ...channelData,
      isArchived: channelData.isArchived ?? false, // デフォルトは false
      isSecret: channelData.isSecret ?? false, // デフォルトは false
      order: channelData.order ?? 0, // デフォルトは 0
    };

    const channelRepository = new ChannelRepository();
    const newChannel = await channelRepository.create(channelCreateData);

    return json({ channel: newChannel });
  } catch (error) {
    console.error('Error creating channel:', error);
    return json({
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    }, { status: 500 });
  }
};
