CREATE TABLE `reminder_emails` (
	`user_id` varchar(36) NOT NULL,
	`last_sent_on` varchar(32) NOT NULL DEFAULT '',
	`last_keys` text NOT NULL DEFAULT (''),
	`unsubscribed_at` timestamp(3),
	CONSTRAINT `reminder_emails_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
ALTER TABLE `reminder_emails` ADD CONSTRAINT `reminder_emails_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;