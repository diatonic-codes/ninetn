import { json } from '@sveltejs/kit';
import { loadMCPConfig, saveMCPConfig } from '$lib/services/assistant/tools/mcp';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
  try {
    const config = await loadMCPConfig();
    return json(config);
  } catch (error) {
    console.error('Failed to load MCP config:', error);
    return json({ error: 'Failed to load configuration' }, { status: 500 });
  }
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const config = await request.json();
    await saveMCPConfig(config);
    return json({ success: true });
  } catch (error) {
    console.error('Failed to save MCP config:', error);
    return json({ error: 'Failed to save configuration' }, { status: 500 });
  }
};
