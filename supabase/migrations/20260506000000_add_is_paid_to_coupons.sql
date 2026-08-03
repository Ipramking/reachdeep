-- Add is_paid flag to coupon_codes.
-- Codes generated for free / gifted should have is_paid = false (default).
-- Only codes that were actually purchased count towards revenue estimates.

ALTER TABLE coupon_codes
  ADD COLUMN IF NOT EXISTS is_paid boolean NOT NULL DEFAULT false;

-- All existing codes were given out for free — mark them accordingly.
UPDATE coupon_codes SET is_paid = false;
