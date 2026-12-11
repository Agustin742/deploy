CREATE TABLE `member_tasks` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`member_id` varchar(36) NOT NULL,
	`author_email` varchar(255) NOT NULL,
	`title` varchar(160) NOT NULL,
	`description` text NOT NULL DEFAULT (''),
	`wants_deliverable` boolean NOT NULL DEFAULT false,
	`steps` text NOT NULL DEFAULT (''),
	`deliverable` text NOT NULL DEFAULT (''),
	`done_at` timestamp(3),
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `member_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `member_tasks` ADD CONSTRAINT `member_tasks_member_id_user_id_fk` FOREIGN KEY (`member_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `member_tasks_member_idx` ON `member_tasks` (`member_id`,`created_at`);