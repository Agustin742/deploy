CREATE TABLE `board_answers` (
	`note_id` bigint unsigned NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`text` varchar(255) NOT NULL DEFAULT '',
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	`seen_at` timestamp(3),
	CONSTRAINT `board_answers_note_id_user_id_pk` PRIMARY KEY(`note_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `board_notes` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`kind` varchar(16) NOT NULL,
	`text` varchar(255) NOT NULL DEFAULT '',
	`hint` varchar(255) NOT NULL DEFAULT '',
	`joinable` boolean NOT NULL DEFAULT false,
	`contact` varchar(300) NOT NULL DEFAULT '',
	`happens_at` timestamp(3),
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	`ends_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `board_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `board_offers` (
	`user_id` varchar(36) NOT NULL,
	`offer_key` varchar(100) NOT NULL,
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `board_offers_user_id_offer_key_pk` PRIMARY KEY(`user_id`,`offer_key`)
);
--> statement-breakpoint
ALTER TABLE `board_answers` ADD CONSTRAINT `board_answers_note_id_board_notes_id_fk` FOREIGN KEY (`note_id`) REFERENCES `board_notes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `board_answers` ADD CONSTRAINT `board_answers_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `board_notes` ADD CONSTRAINT `board_notes_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `board_offers` ADD CONSTRAINT `board_offers_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `board_answers_user_idx` ON `board_answers` (`user_id`);--> statement-breakpoint
CREATE INDEX `board_notes_ends_idx` ON `board_notes` (`ends_at`);--> statement-breakpoint
CREATE INDEX `board_notes_user_idx` ON `board_notes` (`user_id`,`ends_at`);