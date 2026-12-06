-- CreateTable
CREATE TABLE `openings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `source` VARCHAR(32) NOT NULL,
    `external_id` VARCHAR(512) NOT NULL,
    `title` TEXT NOT NULL,
    `organization` VARCHAR(512) NOT NULL,
    `position` TEXT NOT NULL,
    `state` VARCHAR(2) NOT NULL,
    `cities` JSON NOT NULL,
    `vacancies` INTEGER NULL,
    `max_salary` DECIMAL(12, 2) NULL,
    `education_level` VARCHAR(255) NULL,
    `registration_text` VARCHAR(255) NOT NULL,
    `registration_start` DATE NULL,
    `registration_end` DATE NULL,
    `kind` VARCHAR(16) NOT NULL,
    `level` VARCHAR(16) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `first_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `notified_registration_end` DATE NULL,
    `notified_at` DATETIME(3) NULL,

    UNIQUE INDEX `openings_source_external_id_key`(`source`, `external_id`(191)),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bot_settings` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `filters` JSON NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `collect_times` JSON NOT NULL,
    `mode` VARCHAR(16) NOT NULL DEFAULT 'each',

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `telegram_chats` (
    `chat_id` BIGINT NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `approved` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`chat_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `opening_id` INTEGER NOT NULL,
    `chat_id` BIGINT NOT NULL,
    `type` VARCHAR(16) NOT NULL,
    `sent_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notifications_sent_at_idx`(`sent_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `collection_runs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `source` VARCHAR(32) NOT NULL,
    `trigger` VARCHAR(16) NOT NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finished_at` DATETIME(3) NULL,
    `found` INTEGER NOT NULL DEFAULT 0,
    `new_count` INTEGER NOT NULL DEFAULT 0,
    `error` TEXT NULL,

    INDEX `collection_runs_started_at_idx`(`started_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_opening_id_fkey` FOREIGN KEY (`opening_id`) REFERENCES `openings`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_chat_id_fkey` FOREIGN KEY (`chat_id`) REFERENCES `telegram_chats`(`chat_id`) ON DELETE CASCADE ON UPDATE CASCADE;
