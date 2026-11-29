//go:build integration

package postgres

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"io"
	"testing"
	"time"

	"courses/internal/identity/application"
	"courses/internal/identity/domain"
	"courses/internal/identity/ports"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// RFC 6238 fixture values at N-1 and N, using sa14Secret and sa14OtherSecret.
const (
	sa14PreviousCode      = "799203"
	sa14TOTP              = "561009"
	sa14OtherPreviousCode = "783405"
	sa14OtherTOTP         = "088865"
)

type sa14ReadBarrier struct {
	ports.TwoFactorStore
	first   chan ports.TwoFactor
	release chan struct{}
	read    bool
}

func (b *sa14ReadBarrier) GetTwoFactor(ctx context.Context, id string) (ports.TwoFactor, error) {
	s, err := b.TwoFactorStore.GetTwoFactor(ctx, id)
	if err != nil || b.read {
		return s, err
	}
	b.read = true
	select {
	case b.first <- s:
	case <-ctx.Done():
		return s, ctx.Err()
	}
	select {
	case <-b.release:
		return s, nil
	case <-ctx.Done():
		return s, ctx.Err()
	}
}

type sa14Pending struct {
	id string
}

func (p *sa14Pending) Put(context.Context, string, ports.PendingTwoFactor, time.Duration) error {
	return nil
}
func (p *sa14Pending) Take(context.Context, string) (ports.PendingTwoFactor, bool, error) {
	return ports.PendingTwoFactor{UserID: p.id}, true, nil
}

type sa14Sessions struct {
	ports.SessionStore
	rotations int
}

func (s *sa14Sessions) Rotate(context.Context, string, string, time.Time, time.Time) (ports.IssuedSession, error) {
	s.rotations++
	return ports.IssuedSession{}, errors.New("unexpected session rotation")
}

type sa14DisableSpy struct {
	ports.TwoFactorStore
	calls int
}

func (s *sa14DisableSpy) DisableTotp(ctx context.Context, user, version string, proof ports.FactorProof) (ports.FactorOutcome, error) {
	s.calls++
	return s.TwoFactorStore.DisableTotp(ctx, user, version, proof)
}

func sa14Service(f sa14Fixture, store ports.TwoFactorStore, sessions *sa14Sessions, step int64) *application.TwoFactor {
	return application.NewTwoFactor(store, f.repo, &sa14Pending{id: f.id}, sessions, func() time.Time {
		return time.Unix(step*30, 0).UTC()
	}, application.TwoFactorDependency{Passwords: f.repo})
}

func sa14PasswordFixture(t *testing.T, ctx context.Context, f sa14Fixture) {
	t.Helper()
	hash, err := f.repo.passwords.Hash(sa14Password)
	sa14WantErr(t, err, nil)
	sa14Exec(t, ctx, f.reader, `UPDATE users SET password_hash=$2 WHERE id=$1`, f.id, hash)
}

type sa14AppResult struct {
	codes []string
	err   error
}

func sa14Call(ctx context.Context, service *application.TwoFactor, f sa14Fixture, op sa14Operation, code string) sa14AppResult {
	switch op {
	case sa14Confirm:
		r, err := service.ConfirmTwoFactor(ctx, f.id, code)
		return sa14AppResult{r.RecoveryCodes, err}
	case sa14DisableTOTP, sa14DisableRecovery:
		return sa14AppResult{err: service.DisableTwoFactor(ctx, f.id, sa14Password, code)}
	case sa14RegenTOTP, sa14RegenRecovery:
		r, err := service.RegenerateRecoveryCodes(ctx, f.id, code)
		return sa14AppResult{r.RecoveryCodes, err}
	case sa14Advance:
		_, err := service.CompleteTwoFactor(ctx, application.CompleteTwoFactorInput{PendingID: "pending", Code: code})
		return sa14AppResult{err: err}
	case sa14Reset:
		return sa14AppResult{err: service.AdminDisableTwoFactor(ctx, domain.User{Role: domain.Admin}, f.id)}
	default:
		panic(op)
	}
}

func sa14ConfirmReplacement(t *testing.T, ctx context.Context, f sa14Fixture, step int64, code string) {
	t.Helper()
	prior := sa14Read(t, ctx, f.reader, f.id)
	result := sa14Call(ctx, sa14Service(f, f.repo, nil, step), f, sa14Confirm, code)
	sa14WantErr(t, result.err, nil)
	got := sa14Read(t, ctx, f.reader, f.id)
	if !got.Enabled || got.Counter != step || got.Version != prior.Version {
		t.Fatal("replacement confirmation did not enable its proved factor and step")
	}
	sa14Batch(t, got, prior, result.codes)
}

func testSA14ApplicationBinding(t *testing.T, root context.Context, pool *pgxpool.Pool) {
	rows := []struct {
		name                          string
		op                            sa14Operation
		want                          error
		confirmReplacement, resetOnly bool
	}{
		{"confirm/pending-replacement", sa14Confirm, domain.ErrInvalidTOTP, false, false},
		{"confirm/enabled-replacement", sa14Confirm, domain.ErrTwoFactorAlreadyEnabled, true, false},
		{"confirm/reset", sa14Confirm, domain.ErrInvalidTOTP, false, true},
		{"self-disable/totp", sa14DisableTOTP, domain.ErrTwoFactorNotEnabled, true, false},
		{"self-disable/recovery", sa14DisableRecovery, domain.ErrTwoFactorNotEnabled, true, false},
		{"regenerate/totp", sa14RegenTOTP, domain.ErrTwoFactorNotEnabled, true, false},
		{"regenerate/recovery", sa14RegenRecovery, domain.ErrTwoFactorNotEnabled, true, false},
		{"login-counter", sa14Advance, domain.ErrInvalidTOTP, true, false},
	}
	for _, row := range rows {
		t.Run(row.name, func(t *testing.T) {
			ctx := sa14Case(t, root)
			f := sa14Setup(t, ctx, pool, row.op != sa14Confirm, row.op == sa14Advance)
			if row.op == sa14DisableTOTP || row.op == sa14DisableRecovery {
				sa14PasswordFixture(t, ctx, f)
			}
			barrier := &sa14ReadBarrier{TwoFactorStore: f.repo, first: make(chan ports.TwoFactor, 1), release: make(chan struct{}, 1)}
			sessions := &sa14Sessions{}
			service := sa14Service(f, barrier, sessions, sa14Step)
			code := sa14TOTP
			if row.op.recovery() {
				code = sa14Live
			}
			done := sa14Run(ctx, func(ctx context.Context) sa14AppResult { return sa14Call(ctx, service, f, row.op, code) })
			if seen := sa14Receive(t, ctx, barrier.first); seen.Version != f.version || seen.Secret != sa14Secret {
				t.Fatal("first read did not bind proof to S1")
			}
			if row.op != sa14Confirm || row.resetOnly {
				sa14WantErr(t, f.repo.ResetTotp(ctx, f.id), nil)
				sa14Cleared(t, sa14Read(t, ctx, f.reader, f.id))
			}
			if !row.resetOnly {
				stored, err := f.repo.SetTotpSecret(ctx, f.id, sa14OtherSecret)
				sa14Result{stored, err}.check(t, true, nil)
			}
			if row.confirmReplacement {
				if row.op.recovery() {
					codes := sa14Codes(t)
					// The same presented proof is deliberately live on S2, isolating the version guard.
					codes[0] = sa14Live
					pending := sa14Read(t, ctx, f.reader, f.id)
					sa14Dirty(t, ctx, f.reader, f.id, "LIVE-0003")
					prior := sa14Read(t, ctx, f.reader, f.id)
					out, err := f.repo.ConfirmTotp(ctx, f.id, pending.Version.String, sa14Step-1, codes)
					sa14Result{out, err}.check(t, ports.Enabled, nil)
					sa14Batch(t, sa14Read(t, ctx, f.reader, f.id), prior, codes)
				} else {
					if row.op != sa14Confirm {
						sa14Dirty(t, ctx, f.reader, f.id, "LIVE-0003")
					}
					sa14ConfirmReplacement(t, ctx, f, sa14Step-1, sa14OtherPreviousCode)
				}
			}
			expected := sa14Read(t, ctx, f.reader, f.id)
			barrier.release <- struct{}{}
			result := sa14Receive(t, ctx, done)
			sa14WantErr(t, result.err, row.want)
			if len(result.codes) != 0 || sessions.rotations != 0 {
				t.Fatal("stale proof returned a batch or rotated a session")
			}
			sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), expected)
			if row.op == sa14Confirm && !row.confirmReplacement && !row.resetOnly {
				sa14ConfirmReplacement(t, ctx, f, sa14Step, sa14OtherTOTP)
			}
		})
	}
}

func testSA14ConfirmationRaces(t *testing.T, root context.Context, pool *pgxpool.Pool) {
	for _, tc := range []struct {
		name   string
		codes  [2]string
		steps  [2]int64
		holder bool
	}{
		{"same-step", [2]string{sa14TOTP, sa14TOTP}, [2]int64{sa14Step, sa14Step}, false},
		{"older-first", [2]string{sa14PreviousCode, sa14TOTP}, [2]int64{sa14Step - 1, sa14Step}, false},
		{"newer-first", [2]string{sa14TOTP, sa14PreviousCode}, [2]int64{sa14Step, sa14Step - 1}, false},
		{"both-blocked", [2]string{sa14TOTP, sa14PreviousCode}, [2]int64{sa14Step, sa14Step - 1}, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx := sa14Case(t, root)
			f := sa14Setup(t, ctx, pool, false, false)
			prior := f.before
			var holder pgx.Tx
			if tc.holder {
				holder = sa14Hold(t, ctx, pool, f.id)
			}
			var done [2]<-chan sa14AppResult
			var barriers [2]*sa14ReadBarrier
			for i := range barriers {
				b := &sa14ReadBarrier{TwoFactorStore: f.repo, first: make(chan ports.TwoFactor, 1), release: make(chan struct{}, 1)}
				barriers[i] = b
				service := sa14Service(f, b, nil, sa14Step)
				done[i] = sa14Run(ctx, func(ctx context.Context) sa14AppResult {
					return sa14Call(ctx, service, f, sa14Confirm, tc.codes[i])
				})
			}
			for _, b := range barriers {
				seen := sa14Receive(t, ctx, b.first)
				if seen.Enabled || seen.Version != f.version {
					t.Fatal("contender did not observe pending S1")
				}
			}
			barriers[0].release <- struct{}{}
			if tc.holder {
				barriers[1].release <- struct{}{}
				sa14WaitBlocked(t, ctx, f.reader, holder, 2)
				prior = sa14Read(t, ctx, holder, f.id)
				sa14WantErr(t, holder.Commit(ctx), nil)
			}
			results := [2]sa14AppResult{sa14Receive(t, ctx, done[0]), {}}
			var winnerSnapshot sa14Snapshot
			if !tc.holder {
				winnerSnapshot = sa14Read(t, ctx, f.reader, f.id)
				barriers[1].release <- struct{}{}
			}
			results[1] = sa14Receive(t, ctx, done[1])
			winner := 0
			if tc.holder && results[0].err != nil {
				winner = 1
			}
			sa14WantErr(t, results[winner].err, nil)
			sa14WantErr(t, results[1-winner].err, domain.ErrTwoFactorAlreadyEnabled)
			if len(results[1-winner].codes) != 0 {
				t.Fatal("losing confirmation returned recovery codes")
			}
			got := sa14Read(t, ctx, f.reader, f.id)
			if !got.Enabled || got.Counter != tc.steps[winner] || got.Version != prior.Version || !got.Updated.Time.After(prior.Updated.Time) || got.Disabled != prior.Disabled || got.Deleted != prior.Deleted {
				t.Fatal("stored factor does not match the winning confirmation")
			}
			sa14Batch(t, got, prior, results[winner].codes)
			if !tc.holder {
				sa14Equal(t, got, winnerSnapshot)
			}
		})
	}
}

type sa14FailThirdUUID struct {
	reads int
}

func (r *sa14FailThirdUUID) Read(p []byte) (int, error) {
	r.reads++
	if r.reads == 3 {
		return 0, io.ErrUnexpectedEOF
	}
	return rand.Read(p)
}

func testSA14BatchFailureAndRetry(t *testing.T, root context.Context, pool *pgxpool.Pool) {
	for _, op := range []sa14Operation{sa14Confirm, sa14RegenTOTP, sa14RegenRecovery} {
		t.Run(string(op), func(t *testing.T) {
			ctx := sa14Case(t, root)
			f := sa14Setup(t, ctx, pool, op != sa14Confirm, false)
			bad := f
			random := &sa14FailThirdUUID{}
			bad.repo = newRepository(pool, f.repo.passwords, random, testKeys())
			code := sa14TOTP
			if op.recovery() {
				code = sa14Live
			}
			result := sa14Call(ctx, sa14Service(bad, bad.repo, nil, sa14Step), bad, op, code)
			sa14WantErr(t, result.err, domain.ErrDependencyUnavailable)
			if random.reads != 3 || len(result.codes) != 0 {
				t.Fatal("failure did not happen at the third code insert")
			}
			sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), f.before)
			retry := sa14Call(ctx, sa14Service(f, f.repo, nil, sa14Step), f, op, code)
			sa14WantErr(t, retry.err, nil)
			got := sa14Read(t, ctx, f.reader, f.id)
			out := any(ports.Done)
			if op == sa14Confirm {
				out = ports.Enabled
			}
			op.checkSuccess(t, sa14Result{out, nil}, got, f.before, retry.codes)
			if op == sa14RegenTOTP {
				replay := sa14Call(ctx, sa14Service(f, f.repo, nil, sa14Step), f, op, code)
				sa14WantErr(t, replay.err, domain.ErrRecoveryCodeInvalid)
				sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), got)
			}
		})
	}
}

func testSA14ProofBoundaries(t *testing.T, root context.Context, pool *pgxpool.Pool) {
	t.Run("enrol/already-enabled", func(t *testing.T) {
		ctx := sa14Case(t, root)
		f := sa14Setup(t, ctx, pool, false, false)
		codes := sa14Codes(t)
		sa14Confirm.run(ctx, f, codes).check(t, ports.Enabled, nil)
		enabled := sa14Read(t, ctx, f.reader, f.id)
		sa14Batch(t, enabled, f.before, codes)
		sa14Enroll.run(ctx, f, nil).check(t, false, nil)
		sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), enabled)
	})
	t.Run("confirm/dirty-step-used", func(t *testing.T) {
		ctx := sa14Case(t, root)
		f := sa14Setup(t, ctx, pool, false, false)
		sa14Exec(t, ctx, f.reader, `UPDATE users SET totp_last_counter=$2 WHERE id=$1`, f.id, sa14Step)
		prior := sa14Read(t, ctx, f.reader, f.id)
		sa14Confirm.run(ctx, f, sa14Codes(t)).check(t, ports.StepUsed, nil)
		sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), prior)
	})
	t.Run("login/pending-counter-and-orphan", func(t *testing.T) {
		ctx := sa14Case(t, root)
		f := sa14Setup(t, ctx, pool, false, true)
		sa14Advance.run(ctx, f, nil).check(t, false, nil)
		sa14Consume.run(ctx, f, nil).check(t, false, nil)
		sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), f.before)
		stored, err := f.repo.SetTotpSecret(ctx, f.id, sa14OtherSecret)
		sa14Result{stored, err}.check(t, true, nil)
		sa14ConfirmReplacement(t, ctx, f, sa14Step, sa14OtherTOTP)
		confirmed := sa14Read(t, ctx, f.reader, f.id)
		sa14Consume.run(ctx, f, nil).check(t, false, nil)
		sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), confirmed)
	})
	t.Run("login/deleted-recovery", func(t *testing.T) {
		ctx := sa14Case(t, root)
		f := sa14Setup(t, ctx, pool, false, false)
		codes := sa14Codes(t)
		codes[0] = sa14Live
		sa14Confirm.run(ctx, f, codes).check(t, ports.Enabled, nil)
		sa14Batch(t, sa14Read(t, ctx, f.reader, f.id), f.before, codes)
		sa14Exec(t, ctx, f.reader, `UPDATE users SET disabled_at=updated_at,deleted_at=updated_at WHERE id=$1`, f.id)
		deleted := sa14Read(t, ctx, f.reader, f.id)
		sa14Consume.run(ctx, f, nil).check(t, false, nil)
		sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), deleted)
	})
	t.Run("login/confirm-step-replay", func(t *testing.T) {
		ctx := sa14Case(t, root)
		f := sa14Setup(t, ctx, pool, false, true)
		sessions := &sa14Sessions{}
		service := sa14Service(f, f.repo, sessions, sa14Step)
		sa14ConfirmReplacement(t, ctx, f, sa14Step, sa14TOTP)
		confirmed := sa14Read(t, ctx, f.reader, f.id)
		r := sa14Call(ctx, service, f, sa14Advance, sa14TOTP)
		sa14WantErr(t, r.err, domain.ErrInvalidTOTP)
		if sessions.rotations != 0 {
			t.Fatal("confirmation step rotated a session")
		}
		sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), confirmed)
	})
	for _, op := range []sa14Operation{sa14DisableTOTP, sa14DisableRecovery, sa14RegenTOTP, sa14RegenRecovery} {
		t.Run(string(op)+"/used-proof-and-stale-version", func(t *testing.T) {
			ctx := sa14Case(t, root)
			f := sa14Setup(t, ctx, pool, true, false)
			sa14WantErr(t, f.repo.ResetTotp(ctx, f.id), nil)
			sa14Cleared(t, sa14Read(t, ctx, f.reader, f.id))
			stored, err := f.repo.SetTotpSecret(ctx, f.id, sa14OtherSecret)
			sa14Result{stored, err}.check(t, true, nil)
			sa14Dirty(t, ctx, f.reader, f.id, "LIVE-0003")
			pending := sa14Read(t, ctx, f.reader, f.id)
			codes := sa14Codes(t)
			codes[0] = sa14Live
			out, err := f.repo.ConfirmTotp(ctx, f.id, pending.Version.String, sa14Step-1, codes)
			sa14Result{out, err}.check(t, ports.Enabled, nil)
			replacement := sa14Read(t, ctx, f.reader, f.id)
			sa14Batch(t, replacement, pending, codes)
			op.run(ctx, f, codes).check(t, ports.FactorChanged, nil)
			sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), replacement)
			current := f
			current.version = replacement.Version.String
			if op.recovery() {
				sa14Consume.run(ctx, current, nil).check(t, true, nil)
			} else {
				sa14Advance.run(ctx, current, nil).check(t, true, nil)
			}
			used := sa14Read(t, ctx, f.reader, f.id)
			op.run(ctx, current, codes).check(t, ports.ProofInvalid, nil)
			sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), used)
			op.run(ctx, f, codes).check(t, ports.FactorChanged, nil)
			sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), used)
		})
	}
	for _, tc := range []struct{ name, code string }{{"totp", sa14TOTP}, {"recovery", sa14Live}} {
		t.Run("self-disable/wrong-password/"+tc.name, func(t *testing.T) {
			ctx := sa14Case(t, root)
			f := sa14Setup(t, ctx, pool, true, false)
			sa14PasswordFixture(t, ctx, f)
			spy := &sa14DisableSpy{TwoFactorStore: f.repo}
			err := sa14Service(f, spy, nil, sa14Step).DisableTwoFactor(ctx, f.id, "wrong-password", tc.code)
			sa14WantErr(t, err, domain.ErrInvalidCredentials)
			if spy.calls != 0 {
				t.Fatal("wrong password reached the factor transition")
			}
			sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), f.before)
		})
	}
}

func sa14FailureTrigger(t *testing.T, ctx context.Context, db sa14DB, id, event, table string, requireCleared bool) func() {
	t.Helper()
	// Only constant identifiers and a fixture-generated UUID reach this DDL.
	row := "OLD"
	if event == "UPDATE" {
		row = "NEW"
	}
	body := "RAISE EXCEPTION 'SA14 injected write failure';"
	if requireCleared {
		// Observe the clear inside the same transaction. A delete performed first
		// succeeds and the test detects that the requested failure never happened.
		body = `IF EXISTS (SELECT 1 FROM users WHERE id=OLD.user_id
			AND totp_secret IS NULL AND NOT totp_enabled AND totp_last_counter=0) THEN
			RAISE EXCEPTION 'SA14 injected write failure';
		END IF;
		RETURN OLD;`
	}
	sa14Exec(t, ctx, db, "CREATE FUNCTION sa14_fail_write() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN "+body+" END; $$")
	column := "id"
	if table == "recovery_codes" {
		column = "user_id"
	}
	sa14Exec(t, ctx, db, fmt.Sprintf(`CREATE TRIGGER sa14_fail_write BEFORE %s ON %s FOR EACH ROW
		WHEN (%s.%s = '%s'::uuid) EXECUTE FUNCTION sa14_fail_write()`, event, table, row, column, id))
	dropped := false
	drop := func() {
		if dropped {
			return
		}
		dropped = true
		cleanup, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		sa14Exec(t, cleanup, db, "DROP FUNCTION sa14_fail_write() CASCADE")
	}
	t.Cleanup(drop)
	return drop
}

func testSA14ResetFailure(t *testing.T, root context.Context, pool *pgxpool.Pool) {
	for _, op := range []sa14Operation{sa14Reset, sa14DisableTOTP, sa14DisableRecovery} {
		for _, failure := range []struct{ event, table string }{{"UPDATE", "users"}, {"DELETE", "recovery_codes"}} {
			t.Run(string(op)+"/"+failure.event, func(t *testing.T) {
				ctx := sa14Case(t, root)
				f := sa14Setup(t, ctx, pool, true, false)
				if op != sa14Reset {
					sa14PasswordFixture(t, ctx, f)
				}
				service := sa14Service(f, f.repo, nil, sa14Step)
				code := sa14TOTP
				if op.recovery() {
					code = sa14Live
				}
				drop := sa14FailureTrigger(t, ctx, f.reader, f.id, failure.event, failure.table, failure.event == "DELETE")
				failed := sa14Call(ctx, service, f, op, code)
				sa14WantErr(t, failed.err, domain.ErrDependencyUnavailable)
				sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), f.before)
				drop()
				retry := sa14Call(ctx, service, f, op, code)
				sa14WantErr(t, retry.err, nil)
				sa14Cleared(t, sa14Read(t, ctx, f.reader, f.id))
			})
		}
	}
}
