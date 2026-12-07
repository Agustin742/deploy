ALTER TABLE `allowed_emails` ADD `role` varchar(16) DEFAULT 'member' NOT NULL;--> statement-breakpoint
ALTER TABLE `allowed_emails` ADD `mentor_email` varchar(255);