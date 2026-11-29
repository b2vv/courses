//go:build integration

package postgres

import (
	"context"
	"errors"
	"reflect"
	"slices"
	"testing"
	"time"

	passwords "courses/internal/identity/adapters/argon2id"
	"courses/internal/identity/domain"
	"courses/internal/identity/ports"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	sa14Secret            = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
	sa14OtherSecret       = "GA4TQNZWGU2DGMRRGA4TQNZWGU2DGMRR"
	sa14Step        int64 = 59000000
	sa14Live              = "LIVE-0001"
	sa14Used              = "USED-0001"
	sa14Password          = "sa14-test-password"
)

var sa14Earlier = time.Date(2020, 1, 1, 0, 0, 0, 0, time.UTC)

type sa14DB interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
	QueryRow(context.Context, string, ...any) pgx.Row
	Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
}

type sa14CodeRow struct {
	ID, Hash string
	Consumed pgtype.Timestamptz
}

type sa14Snapshot struct {
	Version                    pgtype.Text
	Enabled                    bool
	Counter                    int64
	Updated, Disabled, Deleted pgtype.Timestamptz
	Codes                      []sa14CodeRow
}

func sa14Read(t *testing.T, ctx context.Context, db sa14DB, id string) sa14Snapshot {
	t.Helper()
	var s sa14Snapshot
	if err := db.QueryRow(ctx, `SELECT totp_secret,totp_enabled,totp_last_counter,updated_at,disabled_at,deleted_at
		FROM users WHERE id=$1`, id).Scan(&s.Version, &s.Enabled, &s.Counter, &s.Updated, &s.Disabled, &s.Deleted); err != nil {
		t.Fatal(err)
	}
	rows, err := db.Query(ctx, `SELECT id::text, code_hash, consumed_at FROM recovery_codes WHERE user_id=$1 ORDER BY id`, id)
	if err != nil {
		t.Fatal(err)
	}
	s.Codes, err = pgx.CollectRows(rows, pgx.RowToStructByPos[sa14CodeRow])
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func sa14Equal(t *testing.T, got, want sa14Snapshot) {
	t.Helper()
	if !slices.Equal(got.Codes, want.Codes) {
		t.Errorf("recovery rows changed: got %d rows, want exact prior multiset of %d rows", len(got.Codes), len(want.Codes))
	}
	got.Codes, want.Codes = nil, nil
	if !reflect.DeepEqual(got, want) {
		t.Errorf("factor row changed: got enabled=%t counter=%d updated=%v disabled=%v deleted=%v; want enabled=%t counter=%d updated=%v disabled=%v deleted=%v (ciphertext also compared)",
			got.Enabled, got.Counter, got.Updated, got.Disabled, got.Deleted, want.Enabled, want.Counter, want.Updated, want.Disabled, want.Deleted)
	}
}

func sa14Exec(t *testing.T, ctx context.Context, db sa14DB, query string, args ...any) {
	t.Helper()
	if _, err := db.Exec(ctx, query, args...); err != nil {
		t.Fatal(err)
	}
}

func sa14Case(t *testing.T, ctx context.Context) context.Context {
	t.Helper()
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	t.Cleanup(cancel)
	return ctx
}

func sa14Encrypt(t *testing.T, secret string) string {
	t.Helper()
	version, err := testKeys().EncryptSecret(secret)
	if err != nil {
		t.Fatal(err)
	}
	return version
}

func sa14User(t *testing.T, ctx context.Context, db sa14DB, version any, enabled bool, counter int64) string {
	t.Helper()
	var id string
	err := db.QueryRow(ctx, `INSERT INTO users(id,email,display_name,role,password_hash,email_verified,created_at,updated_at,totp_secret,totp_enabled,totp_last_counter)
		SELECT id,id::text || '@example.test','SA14','student',$1,true,$2,$2,$3,$4,$5 FROM (SELECT gen_random_uuid() AS id) u RETURNING id::text`,
		"$argon2id$v=19$m=65536,t=3,p=2$c3R1ZGVudC1kZW1vLXNsdA$5S1MhXX3wgDMnIKuygFRfUNVvTtRktPECxV3ZUBg0is", sa14Earlier, version, enabled, counter).Scan(&id)
	if err != nil {
		t.Fatal(err)
	}
	return id
}

func sa14Dirty(t *testing.T, ctx context.Context, db sa14DB, id, live string) {
	t.Helper()
	sa14Exec(t, ctx, db, `INSERT INTO recovery_codes(id,user_id,code_hash,consumed_at)
		VALUES(gen_random_uuid(),$1,$2,NULL),(gen_random_uuid(),$1,$3,$4)`, id, testKeys().RecoveryHash(live), testKeys().RecoveryHash(sa14Used), sa14Earlier)
}

type sa14Fixture struct {
	repo                   *Repository
	reader                 *pgxpool.Conn
	id, bystander, version string
	before                 sa14Snapshot
}

func sa14Setup(t *testing.T, ctx context.Context, pool *pgxpool.Pool, enabled, sameCiphertext bool) sa14Fixture {
	t.Helper()
	version := sa14Encrypt(t, sa14Secret)
	f := sa14Fixture{repo: NewRepository(pool, passwords.NewVerifier(), testKeys()), version: version}
	f.id = sa14User(t, ctx, pool, version, enabled, sa14Step-2)
	sa14Dirty(t, ctx, pool, f.id, sa14Live)
	bystanderVersion := sa14Encrypt(t, sa14OtherSecret)
	if sameCiphertext {
		bystanderVersion = version
	}
	f.bystander = sa14User(t, ctx, pool, bystanderVersion, true, sa14Step-2)
	sa14Dirty(t, ctx, pool, f.bystander, "LIVE-0002")
	var err error
	f.reader, err = pool.Acquire(ctx)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(f.reader.Release)
	f.before = sa14Read(t, ctx, f.reader, f.id)
	bystanderBefore := sa14Read(t, ctx, f.reader, f.bystander)
	t.Cleanup(func() {
		check, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		sa14Equal(t, sa14Read(t, check, f.reader, f.bystander), bystanderBefore)
		sa14Exec(t, check, f.reader, `DELETE FROM users WHERE id IN ($1,$2)`, f.id, f.bystander)
	})
	return f
}

func sa14Batch(t *testing.T, snapshot, prior sa14Snapshot, codes []string) {
	t.Helper()
	want := make(map[string]int, len(codes))
	for _, code := range codes {
		want[testKeys().RecoveryHash(code)]++
	}
	if len(codes) != domain.RecoveryCodeCount || len(snapshot.Codes) != len(codes) {
		t.Fatalf("returned %d codes, stored %d rows, want %d each", len(codes), len(snapshot.Codes), domain.RecoveryCodeCount)
	}
	for _, row := range snapshot.Codes {
		if slices.ContainsFunc(prior.Codes, func(old sa14CodeRow) bool { return old.ID == row.ID }) || row.Consumed.Valid || want[row.Hash] == 0 {
			t.Fatal("stored batch has a prior row, a consumed row, or an unexpected hash")
		}
		want[row.Hash]--
	}
}

func sa14Cleared(t *testing.T, s sa14Snapshot) {
	t.Helper()
	if s.Version.Valid || s.Enabled || s.Counter != 0 || len(s.Codes) != 0 {
		t.Fatalf("factor not cleared: secret present=%t enabled=%t counter=%d rows=%d", s.Version.Valid, s.Enabled, s.Counter, len(s.Codes))
	}
}

func sa14WantErr(t *testing.T, got, want error) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Fatalf("error = %v, want %v", got, want)
	}
}

func sa14Hold(t *testing.T, ctx context.Context, pool *pgxpool.Pool, id string) pgx.Tx {
	t.Helper()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		cleanup, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		if err := tx.Rollback(cleanup); err != nil && !errors.Is(err, pgx.ErrTxClosed) {
			t.Error(err)
		}
	})
	var one int
	if err := tx.QueryRow(ctx, `SELECT 1 FROM users WHERE id=$1 FOR UPDATE`, id).Scan(&one); err != nil {
		t.Fatal(err)
	}
	return tx
}

func sa14WaitBlocked(t *testing.T, ctx context.Context, observer *pgxpool.Conn, tx pgx.Tx, want int) {
	t.Helper()
	tick := time.NewTicker(10 * time.Millisecond)
	defer tick.Stop()
	for {
		var blocked int
		err := observer.QueryRow(ctx, `WITH RECURSIVE waiters(pid) AS (
			VALUES ($1::int)
			UNION
			SELECT activity.pid FROM pg_stat_activity activity JOIN waiters
			  ON waiters.pid=ANY(pg_blocking_pids(activity.pid))
			WHERE activity.datname=current_database()
		) SELECT count(*)-1 FROM waiters`, tx.Conn().PgConn().PID()).Scan(&blocked)
		if err != nil {
			t.Fatalf("waiting for %d blocked operations: %v", want, err)
		}
		if blocked == want {
			return
		}
		select {
		case <-tick.C:
		case <-ctx.Done():
			t.Fatalf("saw %d of %d blocked operations: %v", blocked, want, ctx.Err())
		}
	}
}

func sa14Run[T any](ctx context.Context, call func(context.Context) T) <-chan T {
	done := make(chan T, 1)
	go func() { done <- call(ctx) }()
	return done
}

func sa14Receive[T any](t *testing.T, ctx context.Context, ch <-chan T) T {
	t.Helper()
	select {
	case value := <-ch:
		return value
	case <-ctx.Done():
		t.Fatal(ctx.Err())
		var zero T
		return zero
	}
}

type sa14Operation string

const (
	sa14Enroll          sa14Operation = "enrol"
	sa14Confirm         sa14Operation = "confirm"
	sa14DisableTOTP     sa14Operation = "self-disable/totp"
	sa14DisableRecovery sa14Operation = "self-disable/recovery"
	sa14RegenTOTP       sa14Operation = "regenerate/totp"
	sa14RegenRecovery   sa14Operation = "regenerate/recovery"
	sa14Advance         sa14Operation = "login-counter"
	sa14Consume         sa14Operation = "login-recovery"
	sa14Reset           sa14Operation = "admin-reset"
)

func (op sa14Operation) recovery() bool {
	return op == sa14DisableRecovery || op == sa14RegenRecovery || op == sa14Consume
}

func (op sa14Operation) pending() bool {
	return op == sa14Enroll || op == sa14Confirm
}

func (op sa14Operation) codeOnly() bool {
	return op == sa14Consume || op == sa14RegenRecovery
}

func (op sa14Operation) run(ctx context.Context, f sa14Fixture, codes []string) sa14Result {
	proof := ports.FactorProof{Counter: sa14Step}
	if op.recovery() {
		proof = ports.FactorProof{RecoveryCode: sa14Live}
	}
	switch op {
	case sa14Enroll:
		ok, err := f.repo.SetTotpSecret(ctx, f.id, sa14OtherSecret)
		return sa14Result{outcome: ok, err: err}
	case sa14Confirm:
		out, err := f.repo.ConfirmTotp(ctx, f.id, f.version, sa14Step, codes)
		return sa14Result{outcome: out, err: err}
	case sa14DisableTOTP, sa14DisableRecovery:
		out, err := f.repo.DisableTotp(ctx, f.id, f.version, proof)
		return sa14Result{outcome: out, err: err}
	case sa14RegenTOTP, sa14RegenRecovery:
		out, err := f.repo.ReplaceRecoveryCodes(ctx, f.id, f.version, proof, codes)
		return sa14Result{outcome: out, err: err}
	case sa14Advance:
		ok, err := f.repo.AdvanceTotpCounter(ctx, f.id, f.version, sa14Step)
		return sa14Result{outcome: ok, err: err}
	case sa14Consume:
		ok, err := f.repo.ConsumeCode(ctx, f.id, sa14Live)
		return sa14Result{outcome: ok, err: err}
	case sa14Reset:
		return sa14Result{err: f.repo.ResetTotp(ctx, f.id)}
	default:
		panic(op)
	}
}

type sa14Result struct {
	outcome any
	err     error
}

func (r sa14Result) check(t *testing.T, want any, err error) {
	t.Helper()
	sa14WantErr(t, r.err, err)
	if r.outcome != want {
		t.Fatalf("outcome = %v (%T), want %v (%T)", r.outcome, r.outcome, want, want)
	}
}

func (op sa14Operation) checkSuccess(t *testing.T, result sa14Result, got, before sa14Snapshot, codes []string) {
	t.Helper()
	updated := got.Updated.Time
	if op.codeOnly() && !updated.Equal(before.Updated.Time) || !op.codeOnly() && !updated.After(sa14Earlier) {
		t.Errorf("unexpected updated_at %v for %s (prior value %v)", updated, op, before.Updated.Time)
	}
	switch op {
	case sa14Enroll:
		result.check(t, true, nil)
		plain, err := testKeys().DecryptSecret(got.Version.String)
		if !got.Version.Valid || err != nil || plain != sa14OtherSecret || got.Version == before.Version || got.Enabled {
			t.Fatal("enrol did not install the new pending factor")
		}
		before.Version, before.Updated = got.Version, got.Updated
		sa14Equal(t, got, before)
	case sa14Confirm:
		result.check(t, ports.Enabled, nil)
		if !got.Enabled || got.Version != before.Version || got.Counter != sa14Step {
			t.Fatal("confirm did not enable the proved factor and step")
		}
		sa14Batch(t, got, before, codes)
	case sa14DisableTOTP, sa14DisableRecovery:
		result.check(t, ports.Done, nil)
		sa14Cleared(t, got)
	case sa14Reset:
		result.check(t, nil, nil)
		sa14Cleared(t, got)
	case sa14RegenTOTP, sa14RegenRecovery:
		result.check(t, ports.Done, nil)
		want := before.Counter
		if op == sa14RegenTOTP {
			want = sa14Step
		}
		if !got.Enabled || got.Version != before.Version || got.Counter != want {
			t.Fatal("regeneration changed the factor or recorded the wrong counter")
		}
		sa14Batch(t, got, before, codes)
	case sa14Advance:
		result.check(t, true, nil)
		before.Counter, before.Updated = sa14Step, got.Updated
		sa14Equal(t, got, before)
	case sa14Consume:
		result.check(t, true, nil)
		expected := slices.Clone(before.Codes)
		for i, row := range expected {
			if row.Hash == testKeys().RecoveryHash(sa14Live) {
				consumed := slices.IndexFunc(got.Codes, func(actual sa14CodeRow) bool { return actual.ID == row.ID })
				if consumed < 0 || !got.Codes[consumed].Consumed.Valid {
					t.Fatal("live code was not consumed")
				}
				expected[i].Consumed = got.Codes[consumed].Consumed
			}
		}
		before.Codes = expected
		sa14Equal(t, got, before)
	}
}

func sa14Codes(t *testing.T) []string {
	t.Helper()
	codes, err := domain.GenerateRecoveryCodes()
	if err != nil {
		t.Fatal(err)
	}
	return codes
}

type sa14QueryTracer struct {
	queries    int
	afterFirst func(context.Context) error
	err        error
}

func (tr *sa14QueryTracer) TraceQueryStart(ctx context.Context, _ *pgx.Conn, _ pgx.TraceQueryStartData) context.Context {
	tr.queries++
	return ctx
}

func (tr *sa14QueryTracer) TraceQueryEnd(ctx context.Context, _ *pgx.Conn, _ pgx.TraceQueryEndData) {
	if tr.queries == 1 {
		tr.err = tr.afterFirst(ctx)
	}
}

func testSA14SingleFactorRead(t *testing.T, root context.Context, pool *pgxpool.Pool) {
	ctx := sa14Case(t, root)
	f := sa14Setup(t, ctx, pool, false, false)
	tr := &sa14QueryTracer{afterFirst: func(ctx context.Context) error {
		ok, err := f.repo.SetTotpSecret(ctx, f.id, sa14OtherSecret)
		if err == nil && !ok {
			return errors.New("replacement enrolment refused")
		}
		return err
	}}
	cfg := pool.Config()
	cfg.ConnConfig.Tracer = tr
	traced, err := pgxpool.NewWithConfig(ctx, cfg)
	sa14WantErr(t, err, nil)
	defer traced.Close()
	read := NewRepository(traced, f.repo.passwords, testKeys())
	state, err := read.GetTwoFactor(ctx, f.id)
	sa14WantErr(t, err, nil)
	sa14WantErr(t, tr.err, nil)
	current := sa14Read(t, ctx, f.reader, f.id)
	if tr.queries != 1 || state.Secret != sa14Secret || state.Version != f.version || state.Enabled || current.Version == f.before.Version {
		t.Fatalf("factor read issued %d queries or returned data from different row versions", tr.queries)
	}
}
