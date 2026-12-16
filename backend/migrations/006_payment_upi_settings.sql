ALTER TABLE payment_settings
  ADD COLUMN upi_id VARCHAR(120) NULL AFTER software_fee_per_person_inr,
  ADD COLUMN payee_name VARCHAR(120) NULL DEFAULT 'Moriarty Hackathon' AFTER upi_id;