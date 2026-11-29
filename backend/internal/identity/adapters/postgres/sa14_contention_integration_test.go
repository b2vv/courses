//go:build integration

package postgres

import (
	"context"
	"errors"
	"testing"

	"courses/internal/identity/adapters/postgres/generated"
	"courses/internal/identity/domain"
	"courses/internal/identity/ports"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
)

func testSA14ContentionMatrix(t *testing.T, root context.Context, pool *pgxpool.Pool) {
	type guard struct {
		name    string
		outcome any
		err     error
	}
	enabled := func(outcome any) guard { return guard{name: "enabled", outcome: outcome} }
	version := func(outcome any) guard { return guard{name: "version", outcome: outcome} }
	counter := func(outcome any) guard { return guard{name: "counter", outcome: outcome} }
	live := func(outcome any) guard { return guard{name: "code-live", outcome: outcome} }
	owner := func(outcome any) guard { return guard{name: "owner", outcome: outcome} }
	deleted := guard{name: "deleted", outcome: ports.FactorOutcome(0), err: domain.ErrUserNotFound}
	factorTOTP := []guard{enabled(ports.FactorChanged), version(ports.FactorChanged), counter(ports.ProofInvalid), deleted}
	factorRecovery := []guard{enabled(ports.FactorChanged), version(ports.FactorChanged), live(ports.ProofInvalid), deleted, owner(ports.ProofInvalid)}
	rows := []struct {
		op     sa14Operation
		guards []guard
	}{
		{sa14Enroll, []guard{enabled(false), {name: "deleted", outcome: false, err: domain.ErrUserNotFound}}},
		{sa14Confirm, []guard{enabled(ports.AlreadyEnabled), version(ports.SecretChanged), counter(ports.StepUsed), {name: "deleted", outcome: ports.ConfirmOutcome(0), err: domain.ErrUserNotFound}}},
		{sa14DisableTOTP, factorTOTP},
		{sa14DisableRecovery, factorRecovery},
		{sa14RegenTOTP, factorTOTP},
		{sa14RegenRecovery, factorRecovery},
		{sa14Advance, []guard{enabled(false), version(false), counter(false), {name: "deleted", outcome: false}}},
		{sa14Consume, []guard{enabled(false), {name: "deleted", outcome: false}, live(false), owner(false)}},
		{sa14Reset, []guard{{name: "deleted", err: domain.ErrUserNotFound}, {name: "ordering"}}},
	}
	for _, row := range rows {
		for _, g := range row.guards {
			t.Run(string(row.op)+"/"+g.name, func(t *testing.T) {
				ctx := sa14Case(t, root)
				f := sa14Setup(t, ctx, pool, !row.op.pending() && g.name != "ordering", row.op == sa14Advance)
				if g.name == "deleted" {
					sa14Exec(t, ctx, pool, `UPDATE users SET disabled_at=updated_at WHERE id=$1`, f.id)
				}
				if g.name == "ordering" {
					// A delete ahead of the users lock would find this empty batch.
					sa14Exec(t, ctx, pool, `DELETE FROM recovery_codes WHERE user_id=$1`, f.id)
				}
				holder := sa14Hold(t, ctx, pool, f.id)
				if row.op.recovery() {
					var one int
					if err := holder.QueryRow(ctx, `SELECT 1 FROM recovery_codes WHERE user_id=$1 AND code_hash=$2 FOR UPDATE`, f.id, testKeys().RecoveryHash(sa14Live)).Scan(&one); err != nil {
						t.Fatal(err)
					}
				}
				codes := sa14Codes(t)
				done := sa14Run(ctx, func(ctx context.Context) sa14Result { return row.op.run(ctx, f, codes) })
				sa14WaitBlocked(t, ctx, f.reader, holder, 1)
				switch g.name {
				case "enabled":
					sa14Exec(t, ctx, holder, `UPDATE users SET totp_enabled=NOT totp_enabled WHERE id=$1`, f.id)
					if row.op == sa14Enroll {
						// Save the winning confirmation's batch without changing another enrol guard.
						queries := generated.New(holder)
						_, err := queries.DeleteRecoveryCodesForUser(ctx, f.id)
						sa14WantErr(t, err, nil)
						sa14WantErr(t, f.repo.insertRecoveryCodes(ctx, queries, f.id, codes), nil)
					}
				case "version":
					replacement := sa14Encrypt(t, sa14Secret)
					if replacement == f.version {
						t.Fatal("encryptions of the same plaintext did not produce distinct ciphertexts")
					}
					sa14Exec(t, ctx, holder, `UPDATE users SET totp_secret=$2 WHERE id=$1`, f.id, replacement)
				case "deleted":
					sa14Exec(t, ctx, holder, `UPDATE users SET deleted_at=updated_at WHERE id=$1`, f.id)
				case "counter":
					sa14Exec(t, ctx, holder, `UPDATE users SET totp_last_counter=$2 WHERE id=$1`, f.id, sa14Step)
				case "code-live":
					sa14Exec(t, ctx, holder, `UPDATE recovery_codes SET consumed_at=now() WHERE user_id=$1 AND code_hash=$2`, f.id, testKeys().RecoveryHash(sa14Live))
				case "owner":
					sa14Exec(t, ctx, holder, `UPDATE recovery_codes SET user_id=$1 WHERE user_id=$2 AND code_hash=$3`, f.bystander, f.id, testKeys().RecoveryHash(sa14Live))
				case "ordering":
					sa14Exec(t, ctx, holder, `UPDATE users SET totp_enabled=true,totp_last_counter=$2 WHERE id=$1`, f.id, sa14Step)
					sa14Dirty(t, ctx, holder, f.id, sa14Live)
				}
				expected := sa14Read(t, ctx, holder, f.id)
				expectedOther := sa14Read(t, ctx, holder, f.bystander)
				sa14WantErr(t, holder.Commit(ctx), nil)
				result := sa14Receive(t, ctx, done)
				actual := sa14Read(t, ctx, f.reader, f.id)
				if g.name == "ordering" {
					row.op.checkSuccess(t, result, actual, expected, codes)
				} else {
					result.check(t, g.outcome, g.err)
					sa14Equal(t, actual, expected)
				}
				sa14Equal(t, sa14Read(t, ctx, f.reader, f.bystander), expectedOther)
				if g.name == "owner" {
					// Restore the holder's intentional ownership change for the fixture's bystander check.
					sa14Exec(t, ctx, f.reader, `UPDATE recovery_codes SET user_id=$1 WHERE user_id=$2 AND code_hash=$3`, f.id, f.bystander, testKeys().RecoveryHash(sa14Live))
				}
			})
		}
	}
	t.Run("admin-reset/missing", func(t *testing.T) {
		ctx := sa14Case(t, root)
		f := sa14Setup(t, ctx, pool, true, false)
		sa14Exec(t, ctx, pool, `DELETE FROM users WHERE id=$1`, f.id)
		sa14WantErr(t, f.repo.ResetTotp(ctx, f.id), domain.ErrUserNotFound)
	})
}

var sa14Transitions = []struct {
	op       sa14Operation
	hookName string
}{
	{sa14Enroll, "SetTotpSecret"},
	{sa14Confirm, "ConfirmTotp"},
	{sa14DisableTOTP, "DisableTotp"},
	{sa14DisableRecovery, "DisableTotp"},
	{sa14RegenTOTP, "ReplaceRecoveryCodes"},
	{sa14RegenRecovery, "ReplaceRecoveryCodes"},
	{sa14Reset, "ResetTotp"},
	{sa14Consume, "ConsumeCode"},
}

func (r *Repository) setSA14Hooks(after func(context.Context, string, pgx.Tx), before func(context.Context, string, pgx.Tx) error) {
	r.afterDecision, r.beforeCommit = after, before
}

func testSA14LockLifetimeAndRollback(t *testing.T, root context.Context, pool *pgxpool.Pool) {
	for _, transition := range sa14Transitions {
		op := transition.op
		t.Run(string(op)+"/lock-lifetime", func(t *testing.T) {
			ctx := sa14Case(t, root)
			f := sa14Setup(t, ctx, pool, !op.pending(), false)
			type hookEvent struct {
				name, point string
				txid        int64
				err         error
			}
			reached := make(chan hookEvent)
			resume := make(chan struct{})
			hook := func(ctx context.Context, name, point string, tx pgx.Tx) {
				event := hookEvent{name: name, point: point}
				event.err = tx.QueryRow(ctx, `SELECT txid_current()`).Scan(&event.txid)
				select {
				case reached <- event:
				case <-ctx.Done():
					return
				}
				select {
				case <-resume:
				case <-ctx.Done():
				}
			}
			defer close(resume)
			f.repo.setSA14Hooks(
				func(ctx context.Context, name string, tx pgx.Tx) { hook(ctx, name, "afterDecision", tx) },
				func(ctx context.Context, name string, tx pgx.Tx) error {
					hook(ctx, name, "beforeCommit", tx)
					return nil
				},
			)
			codes := sa14Codes(t)
			done := sa14Run(ctx, func(ctx context.Context) sa14Result { return op.run(ctx, f, codes) })
			var txid int64
			for _, point := range []string{"afterDecision", "beforeCommit"} {
				select {
				case event := <-reached:
					sa14WantErr(t, event.err, nil)
					if event.name != transition.hookName || event.point != point || event.txid == 0 || txid != 0 && event.txid != txid {
						t.Fatalf("unexpected hook %+v, want %s/%s in transaction %d (0 means unassigned)", event, transition.hookName, point, txid)
					}
					txid = event.txid
				case result := <-done:
					t.Fatalf("operation ended before %s: %+v", point, result)
				case <-ctx.Done():
					t.Fatal(ctx.Err())
				}
				var one int
				err := f.reader.QueryRow(ctx, `SELECT 1 FROM users WHERE id=$1 FOR UPDATE NOWAIT`, f.id).Scan(&one)
				var pgErr *pgconn.PgError
				if !errors.As(err, &pgErr) || pgErr.Code != "55P03" {
					t.Fatalf("%s lock probe = %v, want SQLSTATE 55P03", point, err)
				}
				select {
				case resume <- struct{}{}:
				case <-ctx.Done():
					t.Fatal(ctx.Err())
				}
			}
			result := sa14Receive(t, ctx, done)
			op.checkSuccess(t, result, sa14Read(t, ctx, f.reader, f.id), f.before, codes)
		})
		t.Run(string(op)+"/rollback-before-commit", func(t *testing.T) {
			ctx := sa14Case(t, root)
			f := sa14Setup(t, ctx, pool, !op.pending(), false)
			called := ""
			f.repo.setSA14Hooks(nil, func(_ context.Context, name string, _ pgx.Tx) error {
				called = name
				return errors.New("force rollback after last write")
			})
			result := op.run(ctx, f, sa14Codes(t))
			sa14WantErr(t, result.err, domain.ErrDependencyUnavailable)
			if called != transition.hookName {
				t.Fatalf("beforeCommit invoked for %q, want %q", called, transition.hookName)
			}
			sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), f.before)
		})
	}
}

func testSA14TimestampFloor(t *testing.T, root context.Context, pool *pgxpool.Pool) {
	for _, op := range []sa14Operation{sa14Enroll, sa14Confirm, sa14DisableTOTP, sa14DisableRecovery, sa14RegenTOTP, sa14Advance, sa14Reset} {
		t.Run(string(op), func(t *testing.T) {
			ctx := sa14Case(t, root)
			f := sa14Setup(t, ctx, pool, !op.pending(), op == sa14Advance)
			holder := sa14Hold(t, ctx, pool, f.id)
			codes := sa14Codes(t)
			done := sa14Run(ctx, func(ctx context.Context) sa14Result { return op.run(ctx, f, codes) })
			sa14WaitBlocked(t, ctx, f.reader, holder, 1)
			var blockedAt pgtype.Timestamptz
			if err := holder.QueryRow(ctx, `SELECT clock_timestamp()`).Scan(&blockedAt); err != nil {
				t.Fatal(err)
			}
			n, err := generated.New(holder).SetUserDisabledAt(ctx, generated.SetUserDisabledAtParams{UserID: f.id, DisabledAt: blockedAt, UpdatedAt: blockedAt})
			sa14WantErr(t, err, nil)
			if n != 1 {
				t.Fatalf("block wrote %d rows", n)
			}
			before := sa14Read(t, ctx, holder, f.id)
			sa14WantErr(t, holder.Commit(ctx), nil)
			result := sa14Receive(t, ctx, done)
			after := sa14Read(t, ctx, f.reader, f.id)
			op.checkSuccess(t, result, after, before, codes)
			if !after.Disabled.Valid || !after.Disabled.Time.Equal(blockedAt.Time) || after.Updated.Time.Before(blockedAt.Time) {
				t.Fatalf("updated_at floor lost: updated=%v disabled=%v block timestamp=%v", after.Updated, after.Disabled, blockedAt)
			}
		})
	}
}
