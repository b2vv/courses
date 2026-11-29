-- +goose Up
-- SA14 resets existing two-factor state because older writes cannot establish which factor
-- issued a batch of recovery codes. Affected accounts can re-enrol.
-- Owner decision D5 (2026-11-28) authorizes this one-time, forward-only reset.
SET LOCAL lock_timeout = '5s';

UPDATE users
SET totp_secret = NULL,
    totp_enabled = false,
    totp_last_counter = 0
WHERE totp_secret IS NOT NULL
   OR totp_enabled
   OR totp_last_counter <> 0;

DELETE FROM recovery_codes;

-- +goose Down
-- Irreversible: the reset discards 2FA enrolment state that cannot be reconstructed. The down step is
-- intentionally empty so a downgrade leaves the (already-cleared) state as-is.
SELECT 1;
