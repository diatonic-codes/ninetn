import { MultiServerMCPClient, type ClientConfig } from '@langchain/mcp-adapters';

export function createMCPClient(config: ClientConfig) {
  const client = new MultiServerMCPClient(config);
  return client;
}
