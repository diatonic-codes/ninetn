-- CreateTable
CREATE TABLE "Users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "settings" JSONB,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Folders" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "parent_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Folders_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "Folders" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Channels" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "folder_id" TEXT,
    "is_secret" BOOLEAN NOT NULL DEFAULT false,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Channels_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "Folders" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Memos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "channel_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "metadata" JSONB,
    "original_id" TEXT,
    "is_rememo" BOOLEAN NOT NULL DEFAULT false,
    "is_hidden" BOOLEAN NOT NULL DEFAULT false,
    "is_secret" BOOLEAN NOT NULL DEFAULT false,
    "has_attachment" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Memos_original_id_fkey" FOREIGN KEY ("original_id") REFERENCES "Memos" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Memos_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "Channels" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Attachments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "source" TEXT,
    "title" TEXT,
    "summary" TEXT,
    "size" INTEGER,
    "mime_type" TEXT,
    "status" TEXT NOT NULL,
    "error_message" TEXT,
    "metadata" JSONB,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MemoAttachments" (
    "memo_id" TEXT NOT NULL,
    "attachment_id" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("memo_id", "attachment_id"),
    CONSTRAINT "MemoAttachments_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachments" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MemoAttachments_memo_id_fkey" FOREIGN KEY ("memo_id") REFERENCES "Memos" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DraftMemos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "channel_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "metadata" JSONB,
    "original_id" TEXT,
    "is_rememo" BOOLEAN NOT NULL DEFAULT false,
    "has_attachment" BOOLEAN NOT NULL DEFAULT false,
    "approval_status" TEXT NOT NULL DEFAULT 'pending',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DraftMemos_original_id_fkey" FOREIGN KEY ("original_id") REFERENCES "Memos" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DraftMemos_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "Channels" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PromptTemplates" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "expanded_text" TEXT NOT NULL,
    "is_built_in" BOOLEAN NOT NULL DEFAULT false,
    "category" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PromptSnippets" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "expanded_text" TEXT NOT NULL,
    "is_built_in" BOOLEAN NOT NULL DEFAULT false,
    "category" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Models" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "display_name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model_name" TEXT NOT NULL,
    "api_key_name" TEXT,
    "endpoint" TEXT,
    "system_message" TEXT,
    "max_input_tokens" INTEGER NOT NULL DEFAULT 32768,
    "max_output_tokens" INTEGER NOT NULL DEFAULT 8092,
    "settings" JSONB NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MemoTags" (
    "memo_id" TEXT NOT NULL,
    "tag_id" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("memo_id", "tag_id"),
    CONSTRAINT "MemoTags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "Tags" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MemoTags_memo_id_fkey" FOREIGN KEY ("memo_id") REFERENCES "Memos" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Bookmarks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "memo_id" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Bookmarks_memo_id_fkey" FOREIGN KEY ("memo_id") REFERENCES "Memos" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AssistantExecutions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "llm_id" TEXT NOT NULL,
    "raw_input" TEXT NOT NULL,
    "parameters" JSONB,
    "memo_references" JSONB,
    "request" JSONB,
    "response" JSONB,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "total_tokens" INTEGER,
    "execution_time_ms" INTEGER,
    "generation_settings" JSONB,
    "status" TEXT NOT NULL,
    "error_message" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssistantExecutions_llm_id_fkey" FOREIGN KEY ("llm_id") REFERENCES "Models" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Tags" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "color" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "idx_channels_folder_id" ON "Channels"("folder_id");

-- CreateIndex
CREATE INDEX "idx_channels_is_pinned" ON "Channels"("is_pinned");

-- CreateIndex
CREATE INDEX "idx_memos_channel_id" ON "Memos"("channel_id");

-- CreateIndex
CREATE INDEX "idx_memos_type" ON "Memos"("type");

-- CreateIndex
CREATE INDEX "idx_memos_original_id" ON "Memos"("original_id");

-- CreateIndex
CREATE INDEX "idx_memos_is_rememo" ON "Memos"("is_rememo");

-- CreateIndex
CREATE INDEX "idx_memos_is_hidden" ON "Memos"("is_hidden");

-- CreateIndex
CREATE INDEX "idx_attachments_source" ON "Attachments"("source");

-- CreateIndex
CREATE INDEX "idx_attachments_type" ON "Attachments"("type");

-- CreateIndex
CREATE INDEX "idx_attachments_status" ON "Attachments"("status");

-- CreateIndex
CREATE INDEX "idx_draft_memos_channel_id" ON "DraftMemos"("channel_id");

-- CreateIndex
CREATE INDEX "idx_draft_memos_approval_status" ON "DraftMemos"("approval_status");

-- CreateIndex
CREATE INDEX "idx_draft_memos_type" ON "DraftMemos"("type");

-- CreateIndex
CREATE INDEX "idx_draft_memos_original_id" ON "DraftMemos"("original_id");

-- CreateIndex
CREATE UNIQUE INDEX "PromptTemplates_name_key" ON "PromptTemplates"("name");

-- CreateIndex
CREATE INDEX "idx_prompt_templates_name" ON "PromptTemplates"("name");

-- CreateIndex
CREATE INDEX "idx_prompt_templates_is_built_in" ON "PromptTemplates"("is_built_in");

-- CreateIndex
CREATE UNIQUE INDEX "PromptSnippets_name_key" ON "PromptSnippets"("name");

-- CreateIndex
CREATE INDEX "idx_prompt_snippets_name" ON "PromptSnippets"("name");

-- CreateIndex
CREATE INDEX "idx_prompt_snippets_is_built_in" ON "PromptSnippets"("is_built_in");

-- CreateIndex
CREATE INDEX "idx_assistant_executions_llm_id" ON "AssistantExecutions"("llm_id");

-- CreateIndex
CREATE INDEX "idx_assistant_executions_status" ON "AssistantExecutions"("status");

-- CreateIndex
CREATE INDEX "idx_assistant_executions_created_at" ON "AssistantExecutions"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "Tags_name_key" ON "Tags"("name");

-- CreateIndex
CREATE INDEX "idx_tags_name" ON "Tags"("name");
