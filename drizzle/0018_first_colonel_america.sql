CREATE TABLE `payments` (
	`id` varchar(32) NOT NULL,
	`purchase_id` varchar(36) NOT NULL,
	`status` varchar(32) NOT NULL,
	`amount` decimal(12,2) NOT NULL,
	`received` decimal(12,2) NOT NULL,
	`provider_updated_at` timestamp(3) NOT NULL,
	`counted_at` timestamp(3) NULL,
	CONSTRAINT `payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `purchases` (
	`id` varchar(36) NOT NULL,
	`plan_id` varchar(32) NOT NULL,
	`email` varchar(255) NOT NULL,
	`payer_email` varchar(255) NOT NULL,
	`amount` decimal(12,2) NOT NULL,
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `purchases_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_purchase_id_purchases_id_fk` FOREIGN KEY (`purchase_id`) REFERENCES `purchases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `payments_purchase_idx` ON `payments` (`purchase_id`);--> statement-breakpoint
CREATE INDEX `purchases_email_idx` ON `purchases` (`email`);