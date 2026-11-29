package application_test

import (
	"context"
	"crypto/hmac"
	"crypto/sha1" // #nosec G505 -- RFC 6238 test vector.
	"encoding/binary"
	"errors"
	"fmt"
	"testing"
	"time"

	"courses/internal/identity/application"
	"courses/internal/identity/domain"
	"courses/internal/identity/ports"
)

const twoFactorUserID = "40000000-0000-4000-8000-000000000001"
const twoFactorSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"

type twoFactorStore struct {
	state        ports.TwoFactor
	readState    *ports.TwoFactor
	set          int
	disableCalls int
	resetCalls   int
	lastCounter  int64
	codes        map[string]bool
}

func (s *twoFactorStore) GetTwoFactor(context.Context, string) (ports.TwoFactor, error) {
	if s.readState != nil {
		return *s.readState, nil
	}
	return s.state, nil
}

func (s *twoFactorStore) AdvanceTotpCounter(_ context.Context, _ string, version string, counter int64) (bool, error) {
	if !s.state.Enabled || s.state.Version != version || counter <= s.lastCounter {
		return false, nil
	}
	s.lastCounter = counter
	return true, nil
}

func (s *twoFactorStore) SetTotpSecret(_ context.Context, _ string, secret string) (bool, error) {
	s.set++
	if s.state.Enabled {
		return false, nil
	}
	s.state = ports.TwoFactor{Secret: secret, Version: fmt.Sprintf("version-%d", s.set)}
	return true, nil
}

func (s *twoFactorStore) ConfirmTotp(_ context.Context, _ string, version string, counter int64, codes []string) (ports.ConfirmOutcome, error) {
	switch {
	case s.state.Enabled:
		return ports.AlreadyEnabled, nil
	case s.state.Secret == "" || s.state.Version != version:
		return ports.SecretChanged, nil
	case counter <= s.lastCounter:
		return ports.StepUsed, nil
	}
	s.state.Enabled = true
	s.lastCounter = counter
	s.replaceCodes(codes)
	return ports.Enabled, nil
}

func (s *twoFactorStore) DisableTotp(_ context.Context, _ string, version string, proof ports.FactorProof) (ports.FactorOutcome, error) {
	s.disableCalls++
	outcome := s.checkProof(version, proof)
	if outcome == ports.Done {
		s.clear()
	}
	return outcome, nil
}

func (s *twoFactorStore) ReplaceRecoveryCodes(_ context.Context, _ string, version string, proof ports.FactorProof, codes []string) (ports.FactorOutcome, error) {
	outcome := s.checkProof(version, proof)
	if outcome == ports.Done {
		if proof.RecoveryCode == "" {
			s.lastCounter = proof.Counter
		}
		s.replaceCodes(codes)
	}
	return outcome, nil
}

func (s *twoFactorStore) ResetTotp(context.Context, string) error {
	s.resetCalls++
	s.clear()
	return nil
}

func (s *twoFactorStore) clear() {
	s.state = ports.TwoFactor{}
	s.lastCounter = 0
	s.codes = nil
}

func (s *twoFactorStore) checkProof(version string, proof ports.FactorProof) ports.FactorOutcome {
	if !s.state.Enabled || s.state.Secret == "" || s.state.Version != version {
		return ports.FactorChanged
	}
	if proof.RecoveryCode != "" {
		used, ok := s.codes[proof.RecoveryCode]
		if !ok || used {
			return ports.ProofInvalid
		}
	} else if proof.Counter <= s.lastCounter {
		return ports.ProofInvalid
	}
	return ports.Done
}

func (s *twoFactorStore) replaceCodes(codes []string) {
	s.codes = make(map[string]bool, len(codes))
	for _, code := range codes {
		s.codes[code] = false
	}
}

func (s *twoFactorStore) ConsumeCode(_ context.Context, _ string, code string) (bool, error) {
	used, ok := s.codes[code]
	if !s.state.Enabled || !ok || used {
		return false, nil
	}
	s.codes[code] = true
	return true, nil
}

type pendingStore struct {
	values map[string]ports.PendingTwoFactor
}

type passwordVerifier struct {
	err   error
	calls int
}

func (v *passwordVerifier) VerifyPassword(context.Context, string, string) error {
	v.calls++
	return v.err
}

func (s *pendingStore) Put(_ context.Context, id string, data ports.PendingTwoFactor, _ time.Duration) error {
	if s.values == nil {
		s.values = map[string]ports.PendingTwoFactor{}
	}
	s.values[id] = data
	return nil
}
func (s *pendingStore) Take(_ context.Context, id string) (ports.PendingTwoFactor, bool, error) {
	data, ok := s.values[id]
	delete(s.values, id)
	return data, ok, nil
}

func TestConfirmTwoFactorEnablesAndReturnsRecoveryCodesOnce(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	store := &twoFactorStore{state: ports.TwoFactor{Secret: twoFactorSecret, Version: "pending"}}
	service := application.NewTwoFactor(store, store, nil, &sessions{}, func() time.Time { return now })
	result, err := service.ConfirmTwoFactor(context.Background(), twoFactorUserID, totp(twoFactorSecret, now))
	if err != nil {
		t.Fatal(err)
	}
	if !store.state.Enabled || len(result.RecoveryCodes) != domain.RecoveryCodeCount || len(store.codes) != domain.RecoveryCodeCount {
		t.Fatalf("confirmation not persisted: %+v", result)
	}
}

func TestEnrollTwoFactorPersistsAnUnconfirmedSecret(t *testing.T) {
	store := &twoFactorStore{}
	service := application.NewTwoFactor(store, store, nil, &sessions{}, time.Now)
	result, err := service.EnrollTwoFactor(context.Background(), twoFactorUserID)
	if err != nil || result.Secret == "" || result.URI == "" || store.set != 1 || store.state.Enabled {
		t.Fatalf("enroll = %+v, %v; state=%+v", result, err, store.state)
	}
}

func TestCompleteTwoFactorConsumesPendingAndCanUseTOTP(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	store := &twoFactorStore{state: ports.TwoFactor{Secret: twoFactorSecret, Enabled: true}}
	pending := &pendingStore{}
	issued := ports.IssuedSession{Session: domain.Session{ID: "50000000-0000-4000-8000-000000000001", UserID: twoFactorUserID, CreatedAt: now, ExpiresAt: now.Add(3 * 24 * time.Hour)}, Token: validToken('A')}
	service := application.NewTwoFactor(store, store, pending, &sessions{issued: issued}, func() time.Time { return now })
	if err := pending.Put(context.Background(), "pending", ports.PendingTwoFactor{UserID: twoFactorUserID, RememberMe: true}, time.Minute); err != nil {
		t.Fatal(err)
	}
	result, err := service.CompleteTwoFactor(context.Background(), application.CompleteTwoFactorInput{PendingID: "pending", Code: totp(twoFactorSecret, now)})
	if err != nil || result.Token != issued.Token {
		t.Fatalf("complete = %+v, %v", result, err)
	}
	if _, err := service.CompleteTwoFactor(context.Background(), application.CompleteTwoFactorInput{PendingID: "pending", Code: totp(twoFactorSecret, now)}); !errors.Is(err, domain.ErrAuthenticationRequired) {
		t.Fatalf("reused pending: %v", err)
	}
}

// TestCompleteTwoFactorRejectsReplayedTOTP pins SA13-B / I-F5: a TOTP code valid within its window
// is accepted once and then refused on a second login (fresh pending, same clock), because its step
// was consumed. Without the consume the same code would log in repeatedly for ~90s.
func TestCompleteTwoFactorRejectsReplayedTOTP(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	store := &twoFactorStore{state: ports.TwoFactor{Secret: twoFactorSecret, Enabled: true}}
	pending := &pendingStore{}
	// RememberMe is left false, so the completed session must carry the 12-hour ordinary lifetime;
	// a 72-hour issued session here would fail validTwoFactorIssuedSession as dependency_unavailable.
	issued := ports.IssuedSession{Session: domain.Session{ID: "50000000-0000-4000-8000-000000000001", UserID: twoFactorUserID, CreatedAt: now, ExpiresAt: now.Add(12 * time.Hour)}, Token: validToken('A')}
	service := application.NewTwoFactor(store, store, pending, &sessions{issued: issued}, func() time.Time { return now })
	code := totp(twoFactorSecret, now)
	if err := pending.Put(context.Background(), "p1", ports.PendingTwoFactor{UserID: twoFactorUserID}, time.Minute); err != nil {
		t.Fatal(err)
	}
	if _, err := service.CompleteTwoFactor(context.Background(), application.CompleteTwoFactorInput{PendingID: "p1", Code: code}); err != nil {
		t.Fatalf("first login: %v", err)
	}
	// A brand-new pending (as a real attacker replaying the captured code would mint) with the same
	// still-in-window code must now fail: the step is already consumed.
	if err := pending.Put(context.Background(), "p2", ports.PendingTwoFactor{UserID: twoFactorUserID}, time.Minute); err != nil {
		t.Fatal(err)
	}
	if _, err := service.CompleteTwoFactor(context.Background(), application.CompleteTwoFactorInput{PendingID: "p2", Code: code}); !errors.Is(err, domain.ErrInvalidTOTP) {
		t.Fatalf("replayed TOTP = %v, want ErrInvalidTOTP", err)
	}
}

func TestCompleteTwoFactorConsumesARecoveryCode(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	recoveryCode := "ABCD-EFGH"
	store := &twoFactorStore{state: ports.TwoFactor{Secret: twoFactorSecret, Enabled: true}, codes: map[string]bool{recoveryCode: false}}
	pending := &pendingStore{}
	issued := ports.IssuedSession{Session: domain.Session{ID: "50000000-0000-4000-8000-000000000001", UserID: twoFactorUserID, CreatedAt: now, ExpiresAt: now.Add(12 * time.Hour)}, Token: validToken('A')}
	service := application.NewTwoFactor(store, store, pending, &sessions{issued: issued}, func() time.Time { return now })
	if err := pending.Put(context.Background(), "pending", ports.PendingTwoFactor{UserID: twoFactorUserID}, time.Minute); err != nil {
		t.Fatal(err)
	}
	if _, err := service.CompleteTwoFactor(context.Background(), application.CompleteTwoFactorInput{PendingID: "pending", Code: recoveryCode}); err != nil {
		t.Fatal(err)
	}
	if !store.codes[recoveryCode] {
		t.Fatal("recovery code was not consumed")
	}
}

func TestAdminDisableTwoFactorRequiresAdmin(t *testing.T) {
	service := application.NewTwoFactor(&twoFactorStore{}, nil, nil, &sessions{}, time.Now)
	err := service.AdminDisableTwoFactor(context.Background(), domain.User{Role: domain.Student}, twoFactorUserID)
	if !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("err = %v", err)
	}
}

func TestAdminDisableTwoFactorRemovesSecretAndRecoveryCodes(t *testing.T) {
	store := &twoFactorStore{state: ports.TwoFactor{Secret: twoFactorSecret, Enabled: true}, codes: map[string]bool{"unused": false}}
	service := application.NewTwoFactor(store, store, nil, &sessions{}, time.Now)
	actor := domain.User{ID: "40000000-0000-4000-8000-000000000002", Role: domain.Admin}
	if err := service.AdminDisableTwoFactor(context.Background(), actor, twoFactorUserID); err != nil {
		t.Fatal(err)
	}
	if store.resetCalls != 1 || len(store.codes) != 0 {
		t.Fatalf("admin disable calls: store=%+v", store)
	}
}

func TestDisableAndRegenerateRequireASecondFactor(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	store, verifier := &twoFactorStore{state: ports.TwoFactor{Secret: twoFactorSecret, Enabled: true}, codes: map[string]bool{"unused": false}}, &passwordVerifier{}
	service := application.NewTwoFactor(store, store, nil, &sessions{}, func() time.Time { return now }, application.TwoFactorDependency{Passwords: verifier})
	if err := service.DisableTwoFactor(context.Background(), twoFactorUserID, "password", totp(twoFactorSecret, now)); err != nil {
		t.Fatal(err)
	}
	if store.disableCalls != 1 || len(store.codes) != 0 || verifier.calls != 1 {
		t.Fatalf("disable calls: store=%+v verifier=%+v", store, verifier)
	}
	store.state = ports.TwoFactor{Secret: twoFactorSecret, Enabled: true}
	result, err := service.RegenerateRecoveryCodes(context.Background(), twoFactorUserID, totp(twoFactorSecret, now))
	if err != nil || len(result.RecoveryCodes) != domain.RecoveryCodeCount || len(store.codes) != domain.RecoveryCodeCount {
		t.Fatalf("regenerate = %+v, %v", result, err)
	}
}

func TestEnrollTwoFactorMapsStoreRefusal(t *testing.T) {
	pending := ports.TwoFactor{Secret: twoFactorSecret, Version: "pending"}
	enabled := pending
	enabled.Enabled = true
	store := &twoFactorStore{state: enabled, readState: &pending}
	service := application.NewTwoFactor(store, store, nil, nil, time.Now)

	result, err := service.EnrollTwoFactor(context.Background(), twoFactorUserID)
	if !errors.Is(err, domain.ErrTwoFactorAlreadyEnabled) || result != (application.EnrollTwoFactorResult{}) {
		t.Fatalf("enroll result = %+v, %v", result, err)
	}
	if store.set != 1 || store.state != enabled {
		t.Fatal("store must refuse the write and preserve the enabled factor")
	}
}

func TestEnrollTwoFactorUsesStoreDecisionWhenReadWouldReportEnabled(t *testing.T) {
	enabled := ports.TwoFactor{Secret: twoFactorSecret, Version: "previous", Enabled: true}
	store := &twoFactorStore{readState: &enabled}
	service := application.NewTwoFactor(store, store, nil, nil, time.Now)

	result, err := service.EnrollTwoFactor(context.Background(), twoFactorUserID)
	if err != nil || result.Secret == "" || result.URI == "" {
		t.Fatalf("enroll result = %+v, %v", result, err)
	}
	if store.set != 1 || store.state.Secret != result.Secret || store.state.Enabled {
		t.Fatal("store must persist the new unconfirmed secret")
	}
}

func TestConfirmTwoFactorMapsStoreOutcomes(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	code := totp(twoFactorSecret, now)
	pending := ports.TwoFactor{Secret: twoFactorSecret, Version: "pending"}
	cases := []struct {
		name    string
		state   ports.TwoFactor
		counter int64
		want    error
	}{
		{"already enabled takes precedence", ports.TwoFactor{Secret: twoFactorSecret, Version: "replacement", Enabled: true}, now.Unix() / 30, domain.ErrTwoFactorAlreadyEnabled},
		{"secret changed", ports.TwoFactor{Secret: twoFactorSecret, Version: "replacement"}, 0, domain.ErrInvalidTOTP},
		{"step used", pending, now.Unix() / 30, domain.ErrInvalidTOTP},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			store := &twoFactorStore{state: tc.state, readState: &pending, lastCounter: tc.counter}
			service := application.NewTwoFactor(store, store, nil, nil, func() time.Time { return now })

			result, err := service.ConfirmTwoFactor(context.Background(), twoFactorUserID, code)
			if !errors.Is(err, tc.want) || len(result.RecoveryCodes) != 0 {
				t.Fatalf("confirm returned %d codes and %v, want 0 codes and %v", len(result.RecoveryCodes), err, tc.want)
			}
			if store.state != tc.state || store.lastCounter != tc.counter || len(store.codes) != 0 {
				t.Fatal("refused confirmation changed factor state")
			}
		})
	}
}

func TestFactorChangesMapStoreOutcomes(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	const recoveryCode = "ABCD-EFGH"
	proofs := []struct {
		name string
		code string
	}{
		{"TOTP", totp(twoFactorSecret, now)},
		{"recovery", recoveryCode},
	}
	cases := []struct {
		name    string
		changed bool
		used    bool
		want    error
	}{
		{"invalid proof", false, true, domain.ErrRecoveryCodeInvalid},
		{"factor changed", true, false, domain.ErrTwoFactorNotEnabled},
		{"factor changed with used proof", true, true, domain.ErrTwoFactorNotEnabled},
	}
	for _, operation := range []string{"disable", "regenerate"} {
		for _, proof := range proofs {
			for _, tc := range cases {
				t.Run(operation+"/"+proof.name+"/"+tc.name, func(t *testing.T) {
					read := ports.TwoFactor{Secret: twoFactorSecret, Enabled: true, Version: "original"}
					state := read
					if tc.changed {
						state.Version = "replacement"
					}
					var counter int64
					if tc.used {
						counter = now.Unix() / 30
					}
					store := &twoFactorStore{state: state, readState: &read, lastCounter: counter, codes: map[string]bool{recoveryCode: tc.used}}
					service := application.NewTwoFactor(store, store, nil, nil, func() time.Time { return now }, application.TwoFactorDependency{Passwords: &passwordVerifier{}})

					var err error
					if operation == "disable" {
						err = service.DisableTwoFactor(context.Background(), twoFactorUserID, "password", proof.code)
					} else {
						var result application.ConfirmTwoFactorResult
						result, err = service.RegenerateRecoveryCodes(context.Background(), twoFactorUserID, proof.code)
						if len(result.RecoveryCodes) != 0 {
							t.Fatal("refused regeneration returned recovery codes")
						}
					}
					if !errors.Is(err, tc.want) {
						t.Fatalf("error = %v, want %v", err, tc.want)
					}
					if store.state != state || store.lastCounter != counter || len(store.codes) != 1 || store.codes[recoveryCode] != tc.used {
						t.Fatal("refused change altered factor state or its proof")
					}
				})
			}
		}
	}
}

func TestDisableTwoFactorRejectsWrongPasswordBeforeUsingAnEligibleProof(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	const recoveryCode = "ABCD-EFGH"
	for _, proof := range []struct{ name, code string }{
		{"TOTP", totp(twoFactorSecret, now)},
		{"recovery", recoveryCode},
	} {
		t.Run(proof.name, func(t *testing.T) {
			state := ports.TwoFactor{Secret: twoFactorSecret, Enabled: true, Version: "current"}
			store := &twoFactorStore{state: state, codes: map[string]bool{recoveryCode: false}}
			verifier := &passwordVerifier{err: domain.ErrInvalidCredentials}
			service := application.NewTwoFactor(store, store, nil, nil, func() time.Time { return now }, application.TwoFactorDependency{Passwords: verifier})

			err := service.DisableTwoFactor(context.Background(), twoFactorUserID, "wrong-password", proof.code)
			if !errors.Is(err, domain.ErrInvalidCredentials) || verifier.calls != 1 || store.disableCalls != 0 {
				t.Fatalf("error = %v, password checks = %d, disable calls = %d", err, verifier.calls, store.disableCalls)
			}
			if used, present := store.codes[recoveryCode]; store.state != state || store.lastCounter != 0 || !present || used {
				t.Fatal("wrong password altered the factor or its proof")
			}
		})
	}
}

func TestCompleteTwoFactorRateLimitsRepeatedInvalidProofs(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	pending, attempts := &pendingStore{}, &limiter{allowed: true}
	store := &twoFactorStore{state: ports.TwoFactor{Secret: twoFactorSecret, Enabled: true}}
	service := application.NewTwoFactor(store, store, pending, &sessions{}, func() time.Time { return now }, application.TwoFactorDependency{Limiter: attempts})
	if err := pending.Put(context.Background(), "pending", ports.PendingTwoFactor{UserID: twoFactorUserID}, time.Minute); err != nil {
		t.Fatal(err)
	}
	if _, err := service.CompleteTwoFactor(context.Background(), application.CompleteTwoFactorInput{PendingID: "pending", Code: "000000"}); !errors.Is(err, domain.ErrInvalidTOTP) {
		t.Fatal(err)
	}
	attempts.allowed = false
	// The 2FA attempt budget must be keyed on the account, not the ephemeral
	// pending id: otherwise an attacker who knows the password mints a fresh
	// pending id per login (identity.Login) and refills the TOTP guess budget
	// each time (audit H1 / SA01 Bug B).
	if _, err := service.CompleteTwoFactor(context.Background(), application.CompleteTwoFactorInput{PendingID: "pending", Code: "000000"}); !errors.Is(err, domain.ErrRateLimited) || attempts.key != "two-factor:"+twoFactorUserID {
		t.Fatalf("err=%v key=%q", err, attempts.key)
	}
}

// TestCompleteTwoFactorResetsLoginLimitOnSuccess pins SA01 Option 1: a
// successful second factor must reset the login rate limiter using the key that
// Login carried into the pending. This is the only point where the 2FA-required
// login path is allowed to clear the login throttle.
func TestCompleteTwoFactorResetsLoginLimitOnSuccess(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	loginKey := "login:learner@example.com:203.0.113.7"
	limit := &limiter{allowed: true}
	pending := &pendingStore{}
	issued := ports.IssuedSession{Session: domain.Session{ID: "50000000-0000-4000-8000-000000000001", UserID: twoFactorUserID, CreatedAt: now, ExpiresAt: now.Add(12 * time.Hour)}, Token: validToken('A')}
	store := &twoFactorStore{state: ports.TwoFactor{Secret: twoFactorSecret, Enabled: true}}
	service := application.NewTwoFactor(store, store, pending, &sessions{issued: issued}, func() time.Time { return now }, application.TwoFactorDependency{Limiter: limit})
	if err := pending.Put(context.Background(), "pending", ports.PendingTwoFactor{UserID: twoFactorUserID, LoginRateLimitKey: loginKey}, time.Minute); err != nil {
		t.Fatal(err)
	}
	if _, err := service.CompleteTwoFactor(context.Background(), application.CompleteTwoFactorInput{PendingID: "pending", Code: totp(twoFactorSecret, now)}); err != nil {
		t.Fatal(err)
	}
	// Success clears both the login throttle (Bug A) and the per-account 2FA
	// attempt budget (so repeated successful logins are not self-throttled).
	reset := map[string]bool{}
	for _, key := range limit.resetKeys {
		reset[key] = true
	}
	if !reset[loginKey] || !reset["two-factor:"+twoFactorUserID] {
		t.Fatalf("success must reset both the login key and the per-account 2FA key: resetKeys=%v", limit.resetKeys)
	}
}

// TestLoginDoesNotResetRateLimitUntilSecondFactor pins SA01 Bug A: the
// 2FA-required branch of Login must NOT reset the login rate limiter. Resetting
// it there lets an attacker who knows the password log in unboundedly (each call
// succeeds on the password and clears the 5/15min login counter), minting a fresh
// pending id every time and defeating the login throttle entirely.
func TestLoginDoesNotResetRateLimitUntilSecondFactor(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	user := validUser(now)
	loginLimiter := &limiter{allowed: true}
	store := &twoFactorStore{state: ports.TwoFactor{Secret: twoFactorSecret, Enabled: true}}
	twoFactor := application.NewTwoFactor(store, store, &pendingStore{}, &sessions{}, func() time.Time { return now }, application.TwoFactorDependency{NewPending: func() (string, error) { return "pending", nil }})
	identity := application.NewIdentity(&credentials{user: user}, &sessions{}, func() time.Time { return now }, loginLimiter).WithTwoFactor(twoFactor)
	if _, err := identity.Login(context.Background(), application.LoginInput{Email: user.Email, Password: "password"}); !errors.Is(err, domain.ErrTwoFactorRequired) {
		t.Fatalf("login err=%v, want ErrTwoFactorRequired", err)
	}
	if loginLimiter.resetCalls != 0 {
		t.Fatalf("login reset the rate limiter on the 2FA-required branch (resetCalls=%d); it must stay counted until the second factor completes", loginLimiter.resetCalls)
	}
}

func TestLoginDefersSessionUntilSecondFactor(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	user := validUser(now)
	pending := &pendingStore{}
	store := &twoFactorStore{state: ports.TwoFactor{Secret: twoFactorSecret, Enabled: true}}
	service := application.NewTwoFactor(store, store, pending, &sessions{}, func() time.Time { return now }, application.TwoFactorDependency{NewPending: func() (string, error) { return "pending", nil }})
	identity := application.NewIdentity(&credentials{user: user}, &sessions{}, func() time.Time { return now }).WithTwoFactor(service)
	result, err := identity.Login(context.Background(), application.LoginInput{Email: user.Email, Password: "password", RememberMe: true})
	if !errors.Is(err, domain.ErrTwoFactorRequired) || result.PendingID != "pending" || pending.values["pending"].UserID != user.ID || !pending.values["pending"].RememberMe {
		t.Fatalf("login result=%+v err=%v pending=%+v", result, err, pending.values)
	}
}

func totp(secret string, at time.Time) string {
	key := []byte("12345678901234567890")
	message := make([]byte, 8)
	binary.BigEndian.PutUint64(message, uint64(at.Unix()/30))
	h := hmac.New(sha1.New, key)
	_, _ = h.Write(message)
	sum := h.Sum(nil)
	_ = secret
	offset := sum[len(sum)-1] & 15
	value := binary.BigEndian.Uint32(sum[offset:offset+4]) & 0x7fffffff
	return fmt.Sprintf("%06d", value%1_000_000)
}
