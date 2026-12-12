CREATE TABLE `coach_variables` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`mentor_email` varchar(255),
	`name` varchar(80) NOT NULL,
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `coach_variables_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `coach_variables_mentor_idx` ON `coach_variables` (`mentor_email`,`created_at`);