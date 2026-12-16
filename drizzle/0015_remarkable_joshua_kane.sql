CREATE TABLE `member_profiles` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL DEFAULT '',
	`what` varchar(255) NOT NULL DEFAULT '',
	`city` varchar(255) NOT NULL DEFAULT '',
	`help` varchar(255) NOT NULL DEFAULT '',
	`seeks` varchar(255) NOT NULL DEFAULT '',
	`about` text NOT NULL DEFAULT (''),
	`linkedin` varchar(500) NOT NULL DEFAULT '',
	`portfolio` varchar(500) NOT NULL DEFAULT '',
	`published` boolean NOT NULL DEFAULT false,
	`published_at` timestamp(3) NOT NULL DEFAULT (now()),
	`photo` mediumtext NOT NULL DEFAULT (''),
	`photo_version` varchar(16) NOT NULL DEFAULT '',
	CONSTRAINT `member_profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `member_profiles_user_idx` UNIQUE(`user_id`)
);
--> statement-breakpoint
ALTER TABLE `member_profiles` ADD CONSTRAINT `member_profiles_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `member_profiles_published_idx` ON `member_profiles` (`published`,`published_at`);