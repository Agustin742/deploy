CREATE TABLE `member_notes` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`member_id` varchar(36) NOT NULL,
	`author_email` varchar(255) NOT NULL,
	`kind` varchar(16) NOT NULL DEFAULT 'note',
	`body` text NOT NULL DEFAULT (''),
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `member_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `member_notes` ADD CONSTRAINT `member_notes_member_id_user_id_fk` FOREIGN KEY (`member_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `member_notes_member_idx` ON `member_notes` (`member_id`,`created_at`);