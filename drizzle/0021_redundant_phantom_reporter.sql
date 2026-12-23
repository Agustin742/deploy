ALTER TABLE `appointments` ADD `payment_id` varchar(32);--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_payment_uq` UNIQUE(`payment_id`);--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_payment_id_payments_id_fk` FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON DELETE no action ON UPDATE no action;