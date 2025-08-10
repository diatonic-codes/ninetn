import { json } from '@sveltejs/kit';
import { join, dirname } from 'path';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
  try {
    const USER_DATA_DIR = process.env.USER_DATA_DIR || './app_data';
    const configPath = join(USER_DATA_DIR, 'mcp.json');
    const directory = dirname(configPath);

    return json({
      configPath,
      directory,
    });
  } catch (error) {
    console.error('Failed to get MCP config path:', error);
    return json({ error: 'Failed to get configuration path' }, { status: 500 });
  }
};
