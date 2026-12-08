CREATE TABLE `appointments` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`member_id` varchar(36) NOT NULL,
	`staff_user_id` varchar(36) NOT NULL,
	`start_at` timestamp(3) NOT NULL,
	`end_at` timestamp(3) NOT NULL,
	`google_event_id` varchar(255) NOT NULL,
	`meet_url` varchar(512) NOT NULL DEFAULT '',
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `appointments_id` PRIMARY KEY(`id`),
	CONSTRAINT `appointments_staff_start_uq` UNIQUE(`staff_user_id`,`start_at`)
);
--> statement-breakpoint
CREATE TABLE `calendar_connections` (
	`user_id` varchar(36) NOT NULL,
	`google_email` varchar(255) NOT NULL,
	`refresh_token` text NOT NULL,
	`scopes` varchar(512) NOT NULL,
	`connected_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `calendar_connections_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `scheduling_settings` (
	`user_id` varchar(36) NOT NULL,
	`availability` json NOT NULL,
	`updated_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `scheduling_settings_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_member_id_user_id_fk` FOREIGN KEY (`member_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_staff_user_id_user_id_fk` FOREIGN KEY (`staff_user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `calendar_connections` ADD CONSTRAINT `calendar_connections_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scheduling_settings` ADD CONSTRAINT `scheduling_settings_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `appointments_member_start_idx` ON `appointments` (`member_id`,`start_at`);