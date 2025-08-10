// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    // interface Locals {}
    // interface PageData {}
    // interface PageState {}
    // interface Platform {}
  }

  interface Window {
    electronAPI?: {
      window: {
        minimize: () => Promise<void>;
        maximize: () => Promise<void>;
        close: () => Promise<void>;
        isMaximized: () => Promise<boolean>;
      };
      app: {
        getVersion: () => Promise<string>;
        getPlatform: () => Promise<string>;
        quit: () => Promise<void>;
        restart: () => Promise<void>;
        showMessageBox: (options: any) => Promise<any>;
      };
      fs: {
        showOpenDialog: (options: any) => Promise<any>;
        showSaveDialog: (options: any) => Promise<any>;
        readFile: (filePath: string) => Promise<any>;
        writeFile: (filePath: string, data: string) => Promise<any>;
      };
      notification: {
        show: (title: string, body: string, options?: any) => Promise<void>;
      };
      dev: {
        openDevTools: () => Promise<void>;
        reload: () => Promise<void>;
      };
      dataDirectory: {
        get: () => Promise<any>;
        select: () => Promise<any>;
      };
      secureStorage: {
        setAPIKey: (keyName: string, apiKey: string) => Promise<any>;
        getAPIKey: (keyName: string) => Promise<any>;
        hasAPIKey: (keyName: string) => Promise<any>;
        removeAPIKey: (keyName: string) => Promise<any>;
        getAllAPIKeyNames: () => Promise<any>;
        clearAllAPIKeys: () => Promise<any>;
        getStatus: () => Promise<any>;
      };
      shell: {
        openPath: (filePath: string) => Promise<{ success: boolean; error?: string }>;
      };
      toolContext: {
        setActiveChannelId: (channelId: string | null) => Promise<any>;
        getActiveChannelId: () => Promise<any>;
      };
    };
  }
}

export {};
