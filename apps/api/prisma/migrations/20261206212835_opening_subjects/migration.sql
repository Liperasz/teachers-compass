-- AlterTable
ALTER TABLE `openings` ADD COLUMN `subjects` JSON NULL;

-- lê de novo a página de cada vaga ativa para achar as áreas (em segundo plano, uma por vez)
UPDATE `openings` SET `detail_checked_at` = NULL WHERE `active` = true;
