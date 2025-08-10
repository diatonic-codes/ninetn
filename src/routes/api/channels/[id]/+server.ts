import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { ChannelRepository } from '$lib/services/db/repository/channel-repository';

/**
 * GET /api/channels/{id}
 * 特定のチャンネルを取得
 */
export const GET: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    if (!id) {
      return json({ error: 'Channel ID is required' }, { status: 400 });
    }

    const channelRepository = new ChannelRepository();
    const channel = await channelRepository.findById(id);

    if (!channel) {
      return json({ error: 'Channel not found' }, { status: 404 });
    }

    return json({ channel });
  } catch (error) {
    console.error('Error fetching channel:', error);
    return json({
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    }, { status: 500 });
  }
};

/**
 * PATCH /api/channels/{id}
 * チャンネル情報を更新
 */
export const PATCH: RequestHandler = async ({ params, request }) => {
  try {
    const { id } = params;
    const updateData = await request.json();

    if (!id) {
      return json({ error: 'Channel ID is required' }, { status: 400 });
    }

    // 更新できるフィールドを制限
    const allowedFields = ['name', 'description', 'isSecret', 'isArchived', 'isPinned', 'folderId'];
    const validUpdateData = Object.entries(updateData).reduce((acc, [key, value]) => {
      if (allowedFields.includes(key)) {
        acc[key] = value;
      }
      return acc;
    }, {} as Record<string, unknown>);

    if (Object.keys(validUpdateData).length === 0) {
      return json({ error: '更新可能なフィールドが指定されていません' }, { status: 400 });
    }

    const channelRepository = new ChannelRepository();

    // 更新前にチャンネルの存在確認
    const existingChannel = await channelRepository.findById(id);
    if (!existingChannel) {
      return json({ error: 'チャンネルが見つかりません' }, { status: 404 });
    }

    const updatedChannel = await channelRepository.update(id, validUpdateData);

    return json({ channel: updatedChannel });
  } catch (error) {
    console.error('Error updating channel:', error);
    return json({
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    }, { status: 500 });
  }
};

/**
 * DELETE /api/channels/{id}
 * チャンネルを削除
 */
export const DELETE: RequestHandler = async ({ params }) => {
  try {
    const { id } = params;

    if (!id) {
      return json({ error: 'Channel ID is required' }, { status: 400 });
    }

    const channelRepository = new ChannelRepository();
    const deletedChannel = await channelRepository.delete(id);

    return json({ success: true, channel: deletedChannel });
  } catch (error) {
    console.error('Error deleting channel:', error);
    return json({
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    }, { status: 500 });
  }
};
