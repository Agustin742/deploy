CREATE TABLE `suggestions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`body` text NOT NULL DEFAULT (''),
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `suggestions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `suggestions` ADD CONSTRAINT `suggestions_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `suggestions_created_idx` ON `suggestions` (`created_at`);--> statement-breakpoint
CREATE INDEX `suggestions_user_idx` ON `suggestions` (`user_id`,`created_at`);