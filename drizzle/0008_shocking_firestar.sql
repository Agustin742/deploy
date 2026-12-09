CREATE TABLE `session_requests` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`member_id` varchar(36) NOT NULL,
	`staff_user_id` varchar(36) NOT NULL,
	`start_at` timestamp(3) NOT NULL,
	`end_at` timestamp(3) NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'pending',
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `session_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `session_requests` ADD CONSTRAINT `session_requests_member_id_user_id_fk` FOREIGN KEY (`member_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `session_requests` ADD CONSTRAINT `session_requests_staff_user_id_user_id_fk` FOREIGN KEY (`staff_user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `session_requests_member_idx` ON `session_requests` (`member_id`,`start_at`);--> statement-breakpoint
CREATE INDEX `session_requests_staff_start_idx` ON `session_requests` (`staff_user_id`,`start_at`);