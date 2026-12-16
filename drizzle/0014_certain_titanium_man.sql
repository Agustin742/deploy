CREATE TABLE `event_attendance` (
	`event_id` bigint unsigned NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `event_attendance_event_id_user_id_pk` PRIMARY KEY(`event_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL DEFAULT '',
	`date` varchar(32) NOT NULL DEFAULT '',
	`time` varchar(5) NOT NULL DEFAULT '',
	`online` boolean NOT NULL DEFAULT false,
	`place` varchar(255) NOT NULL DEFAULT '',
	`link` varchar(500) NOT NULL,
	`host_going` boolean NOT NULL DEFAULT false,
	`image` mediumtext NOT NULL DEFAULT (''),
	`image_version` varchar(16) NOT NULL DEFAULT '',
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `event_attendance` ADD CONSTRAINT `event_attendance_event_id_events_id_fk` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `event_attendance` ADD CONSTRAINT `event_attendance_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `event_attendance_user_idx` ON `event_attendance` (`user_id`);--> statement-breakpoint
CREATE INDEX `events_date_idx` ON `events` (`date`);