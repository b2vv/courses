package ports

import (
	"context"
	"time"
)

// TwoFactor is the durable TOTP state for one identity.
type TwoFactor struct {
	Secret  string
	Enabled bool
	// Version is the opaque stored representation of Secret, empty when no secret is stored.
	Version string
}

// FactorProof carries either a verified TOTP counter or a plaintext recovery code.
type FactorProof struct {
	Counter      int64
	RecoveryCode string
}

type ConfirmOutcome uint8

const (
	Enabled ConfirmOutcome = iota + 1
	AlreadyEnabled
	SecretChanged
	StepUsed
)

type FactorOutcome uint8

const (
	Done FactorOutcome = iota + 1
	FactorChanged
	ProofInvalid
)

type TwoFactorStore interface {
	GetTwoFactor(ctx context.Context, userID string) (TwoFactor, error)
	SetTotpSecret(ctx context.Context, userID, secret string) (bool, error)
	ConfirmTotp(ctx context.Context, userID, version string, counter int64, codes []string) (ConfirmOutcome, error)
	DisableTotp(ctx context.Context, userID, version string, proof FactorProof) (FactorOutcome, error)
	ReplaceRecoveryCodes(ctx context.Context, userID, version string, proof FactorProof, codes []string) (FactorOutcome, error)
	ResetTotp(ctx context.Context, userID string) error
	AdvanceTotpCounter(ctx context.Context, userID, version string, counter int64) (bool, error)
}

// RecoveryCodeStore consumes a matching live recovery code for an enabled factor.
// The adapter hashes the plaintext code.
type RecoveryCodeStore interface {
	ConsumeCode(ctx context.Context, userID, code string) (bool, error)
}

type PendingTwoFactor struct {
	UserID     string
	RememberMe bool
	// LoginRateLimitKey carries the login throttle key from the password step to
	// the second-factor step so that a successful CompleteTwoFactor — and only a
	// success — resets it. The 2FA-required login path therefore stays counted
	// until the second factor completes (audit H1 / SA01 Bug A).
	LoginRateLimitKey string
}

type PendingTwoFactorStore interface {
	Put(context.Context, string, PendingTwoFactor, time.Duration) error
	Take(context.Context, string) (PendingTwoFactor, bool, error)
}

// PasswordVerifier is deliberately separate from PasswordHasher: callers of a
// password re-authentication flow must not obtain password hashes.
type PasswordVerifier interface {
	VerifyPassword(context.Context, string, string) error
}
