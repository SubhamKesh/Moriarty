-- Set Hardware participation fee to ₹99/person and Software to ₹49/person
ALTER TABLE payment_settings
  MODIFY COLUMN hardware_fee_per_person_inr INT UNSIGNED NOT NULL DEFAULT 99,
  MODIFY COLUMN software_fee_per_person_inr INT UNSIGNED NOT NULL DEFAULT 49;

UPDATE payment_settings
SET hardware_fee_per_person_inr = 99,
    software_fee_per_person_inr = 49
WHERE id = 1;
