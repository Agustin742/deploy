ALTER TABLE `purchases` ADD `subscription_id` varchar(64);--> statement-breakpoint
ALTER TABLE `purchases` ADD `subscription_status` varchar(32);--> statement-breakpoint
ALTER TABLE `purchases` ADD `subscription_updated_at` timestamp(3) NULL;--> statement-breakpoint
ALTER TABLE `purchases` ADD `paid_until` timestamp(3) NULL;--> statement-breakpoint
ALTER TABLE `purchases` ADD `access_end` timestamp(3) NULL;--> statement-breakpoint
CREATE INDEX `purchases_payer_email_idx` ON `purchases` (`payer_email`);