-- CreateTable
CREATE TABLE `SeasonTeam` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `season` INTEGER NOT NULL,
    `teamName` VARCHAR(191) NOT NULL,
    `captainName` VARCHAR(191) NOT NULL,
    `iconPlayerName` VARCHAR(191) NOT NULL,
    `initialPurse` INTEGER NOT NULL DEFAULT 30,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    INDEX `SeasonTeam_season_idx`(`season`),
    UNIQUE INDEX `SeasonTeam_season_teamName_key`(`season`, `teamName`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- CreateTable
CREATE TABLE `SeasonPlayer` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `season` INTEGER NOT NULL,
    `playerNumber` INTEGER NOT NULL,
    `playerName` VARCHAR(191) NOT NULL,
    `category` ENUM('DIAMOND', 'GOLD', 'SILVER', 'COPPER') NOT NULL,
    `status` ENUM('AVAILABLE', 'SOLD', 'UNSOLD') NOT NULL DEFAULT 'AVAILABLE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    INDEX `SeasonPlayer_season_status_idx`(`season`, `status`),
    UNIQUE INDEX `SeasonPlayer_season_playerNumber_key`(`season`, `playerNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- CreateTable
CREATE TABLE `SeasonBid` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `season` INTEGER NOT NULL,
    `playerId` INTEGER NOT NULL,
    `teamId` INTEGER NOT NULL,
    `amount` INTEGER NOT NULL,
    `sequence` INTEGER NOT NULL,
    `isWinning` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `SeasonBid_season_playerId_idx`(`season`, `playerId`),
    UNIQUE INDEX `SeasonBid_season_playerId_sequence_key`(`season`, `playerId`, `sequence`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- CreateTable
CREATE TABLE `SeasonPurchase` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `season` INTEGER NOT NULL,
    `teamId` INTEGER NOT NULL,
    `playerId` INTEGER NOT NULL,
    `purchasePoints` INTEGER NOT NULL,
    `purchasedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `SeasonPurchase_playerId_key`(`playerId`),
    INDEX `SeasonPurchase_season_teamId_idx`(`season`, `teamId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- CreateTable
CREATE TABLE `SeasonAuctionState` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `season` INTEGER NOT NULL,
    `currentPlayerId` INTEGER NULL,
    `auctionStatus` ENUM('NOT_STARTED', 'LIVE', 'COMPLETED') NOT NULL DEFAULT 'NOT_STARTED',
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `SeasonAuctionState_season_key`(`season`),
    INDEX `SeasonAuctionState_season_idx`(`season`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- AddForeignKey
ALTER TABLE `SeasonBid` ADD CONSTRAINT `SeasonBid_playerId_fkey` FOREIGN KEY (`playerId`) REFERENCES `SeasonPlayer`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE `SeasonBid` ADD CONSTRAINT `SeasonBid_teamId_fkey` FOREIGN KEY (`teamId`) REFERENCES `SeasonTeam`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE `SeasonPurchase` ADD CONSTRAINT `SeasonPurchase_teamId_fkey` FOREIGN KEY (`teamId`) REFERENCES `SeasonTeam`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE `SeasonPurchase` ADD CONSTRAINT `SeasonPurchase_playerId_fkey` FOREIGN KEY (`playerId`) REFERENCES `SeasonPlayer`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
