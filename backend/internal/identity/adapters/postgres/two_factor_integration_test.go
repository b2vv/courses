//go:build integration

package postgres

import (
	"context"
	"database/sql"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"

	passwords "courses/internal/identity/adapters/argon2id"
	"courses/internal/identity/ports"
	containers "courses/internal/testsupport/containers"
	"github.com/jackc/pgx/v5/pgxpool"
	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/testcontainers/testcontainers-go"
	postgrescontainer "github.com/testcontainers/testcontainers-go/modules/postgres"
	"github.com/testcontainers/testcontainers-go/wait"
)

const twoFactorUserID = "44000000-0000-4000-8000-000000000001"

// The same isolated database harness serves the adapter cases and the version-31 migration fixture.
func openTwoFactorDatabase(t *testing.T, through int64) (context.Context, *postgrescontainer.PostgresContainer, *goose.Provider, *pgxpool.Pool) {
	t.Helper()

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	t.Cleanup(cancel)
	container, err := containers.Start(ctx, func(ctx context.Context) (*postgrescontainer.PostgresContainer, error) {
		return postgrescontainer.Run(ctx, "postgres:17.5",
			postgrescontainer.WithDatabase("two_factor_test"),
			postgrescontainer.WithUsername("courses"),
			postgrescontainer.WithPassword("ephemeral-test-only"),
			testcontainers.WithWaitStrategy(wait.ForLog("database system is ready to accept connections").WithOccurrence(2).WithStartupTimeout(3*time.Minute)),
		)
	})
	if err != nil {
		t.Fatalf("PostgreSQL integration requires Docker: %v", err)
	}
	t.Cleanup(func() {
		cleanup, stop := context.WithTimeout(context.Background(), 15*time.Second)
		defer stop()
		if err := container.Terminate(cleanup); err != nil {
			t.Errorf("terminate test container: %v", err)
		}
	})
	connection, err := container.ConnectionString(ctx, "sslmode=disable")
	if err != nil {
		t.Fatal(err)
	}
	database, err := sql.Open("pgx", connection)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = database.Close() })
	migrations := filepath.Join("..", "..", "..", "..", "migrations")
	provider, err := goose.NewProvider(goose.DialectPostgres, database, os.DirFS(migrations), goose.WithDisableGlobalRegistry(true))
	if err != nil {
		t.Fatal(err)
	}
	if through == 0 {
		_, err = provider.Up(ctx)
	} else {
		_, err = provider.UpTo(ctx, through)
	}
	if err != nil {
		t.Fatal(err)
	}
	pool, err := pgxpool.New(ctx, connection)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)

	return ctx, container, provider, pool
}

func TestTwoFactorRepositoryAgainstPostgreSQL(t *testing.T) {
	ctx, container, _, pool := openTwoFactorDatabase(t, 0)

	repository := NewRepository(pool, passwords.NewVerifier(), testKeys())
	if _, err := pool.Exec(ctx, `INSERT INTO users(id,email,display_name,role,password_hash,created_at,updated_at)
		VALUES($1, 'two-factor@example.test', 'Two Factor User', 'student', '$argon2id$v=19$m=65536,t=3,p=2$c3R1ZGVudC1kZW1vLXNsdA$5S1MhXX3wgDMnIKuygFRfUNVvTtRktPECxV3ZUBg0is', now(), now())`, twoFactorUserID); err != nil {
		t.Fatal(err)
	}

	enroll := func(t *testing.T) string {
		t.Helper()
		stored, err := repository.SetTotpSecret(ctx, twoFactorUserID, "JBSWY3DPEHPK3PXP")
		if err != nil || !stored {
			t.Fatalf("store enrolled secret = %t, %v", stored, err)
		}
		state, err := repository.GetTwoFactor(ctx, twoFactorUserID)
		if err != nil || state.Version == "" {
			t.Fatalf("read enrolled version: %v", err)
		}
		return state.Version
	}
	confirm := func(t *testing.T, version string, counter int64, codes []string) {
		t.Helper()
		outcome, err := repository.ConfirmTotp(ctx, twoFactorUserID, version, counter, codes)
		if err != nil || outcome != ports.Enabled {
			t.Fatalf("confirm = %v, %v", outcome, err)
		}
	}
	reset := func(t *testing.T) {
		t.Helper()
		if err := repository.ResetTotp(ctx, twoFactorUserID); err != nil {
			t.Fatal(err)
		}
	}

	t.Run("TOTP state follows enrollment lifecycle", func(t *testing.T) {
		state, err := repository.GetTwoFactor(ctx, twoFactorUserID)
		if err != nil || state.Secret != "" || state.Enabled {
			t.Fatalf("default state=%+v err=%v", state, err)
		}
		version := enroll(t)
		// The secret is encrypted at rest: the stored column must not be the plaintext, but must decrypt
		// back to it (SA13-I / I-F6a).
		var storedSecret string
		if err := pool.QueryRow(ctx, `SELECT totp_secret FROM users WHERE id=$1`, twoFactorUserID).Scan(&storedSecret); err != nil {
			t.Fatal(err)
		}
		if storedSecret == "JBSWY3DPEHPK3PXP" {
			t.Fatal("totp_secret stored as plaintext")
		}
		if decrypted, err := testKeys().DecryptSecret(storedSecret); err != nil || decrypted != "JBSWY3DPEHPK3PXP" {
			t.Fatalf("stored ciphertext did not decrypt: got %q err=%v", decrypted, err)
		}
		state, err = repository.GetTwoFactor(ctx, twoFactorUserID)
		if err != nil || state.Secret != "JBSWY3DPEHPK3PXP" || state.Enabled || state.Version != storedSecret {
			t.Fatalf("pending state=%+v err=%v", state, err)
		}
		confirm(t, version, 1, nil)
		state, err = repository.GetTwoFactor(ctx, twoFactorUserID)
		if err != nil || !state.Enabled {
			t.Fatalf("enabled state=%+v err=%v", state, err)
		}
		outcome, err := repository.DisableTotp(ctx, twoFactorUserID, version, ports.FactorProof{Counter: 2})
		if err != nil || outcome != ports.Done {
			t.Fatalf("disable = %v, %v", outcome, err)
		}
		state, err = repository.GetTwoFactor(ctx, twoFactorUserID)
		if err != nil || state.Secret != "" || state.Enabled {
			t.Fatalf("disabled state=%+v err=%v", state, err)
		}
	})

	t.Run("AdvanceTotpCounter consumes each step at most once (I-F5)", func(t *testing.T) {
		reset(t)
		version := enroll(t)
		confirm(t, version, 100, nil)
		cases := []struct {
			name    string
			counter int64
			want    bool
		}{
			{"replay of the recorded step", 100, false},
			{"older step", 99, false},
			{"newer step advances", 101, true},
			{"replay of the just-consumed step", 101, false},
		}
		for _, tc := range cases {
			advanced, err := repository.AdvanceTotpCounter(ctx, twoFactorUserID, version, tc.counter)
			if err != nil || advanced != tc.want {
				t.Fatalf("%s: advanced=%t err=%v, want %t", tc.name, advanced, err, tc.want)
			}
		}
		// Concurrent replay: two submissions of the same fresh step must yield exactly one success,
		// which is what stops a captured code being used twice in the same instant.
		if _, err := pool.Exec(ctx, `UPDATE users SET totp_last_counter=0 WHERE id=$1`, twoFactorUserID); err != nil {
			t.Fatal(err)
		}
		const racers = 8
		var wg sync.WaitGroup
		results := make([]bool, racers)
		errs := make([]error, racers)
		start := make(chan struct{})
		for i := 0; i < racers; i++ {
			wg.Add(1)
			go func(index int) {
				defer wg.Done()
				<-start
				results[index], errs[index] = repository.AdvanceTotpCounter(ctx, twoFactorUserID, version, 500)
			}(i)
		}
		close(start)
		wg.Wait()
		wins := 0
		for i := 0; i < racers; i++ {
			if errs[i] != nil {
				t.Fatalf("racer %d: %v", i, errs[i])
			}
			if results[i] {
				wins++
			}
		}
		if wins != 1 {
			t.Fatalf("concurrent advance of the same step: %d winners, want exactly 1", wins)
		}
	})

	t.Run("recovery codes are consumed once and can be deleted", func(t *testing.T) {
		codes := make([]string, 10)
		for index := range codes {
			codes[index] = "CODE" + string(rune('A'+index)) + "-0000"
		}
		reset(t)
		confirm(t, enroll(t), 1, codes)
		// Codes are stored as a keyed HMAC, not reversible and not the plaintext: the row must equal the
		// keyed hash of the code (SA13-I / I-F6b).
		hashes := make(map[string]int, len(codes))
		for _, code := range codes {
			hashes[testKeys().RecoveryHash(code)]++
		}
		rows, err := pool.Query(ctx, `SELECT code_hash FROM recovery_codes WHERE user_id=$1`, twoFactorUserID)
		if err != nil {
			t.Fatal(err)
		}
		defer rows.Close()
		for rows.Next() {
			var storedHash string
			if err := rows.Scan(&storedHash); err != nil {
				t.Fatal(err)
			}
			if hashes[storedHash] != 1 {
				t.Fatal("unexpected or duplicate recovery hash")
			}
			delete(hashes, storedHash)
		}
		if err := rows.Err(); err != nil {
			t.Fatal(err)
		}
		if len(hashes) != 0 {
			t.Fatalf("%d recovery codes were not stored as keyed HMACs", len(hashes))
		}
		consumed, err := repository.ConsumeCode(ctx, twoFactorUserID, codes[0])
		if err != nil || !consumed {
			t.Fatalf("first consume consumed=%t err=%v", consumed, err)
		}
		consumed, err = repository.ConsumeCode(ctx, twoFactorUserID, codes[0])
		if err != nil || consumed {
			t.Fatalf("replayed consume consumed=%t err=%v", consumed, err)
		}
		consumed, err = repository.ConsumeCode(ctx, twoFactorUserID, "UNKN-OWN0")
		if err != nil || consumed {
			t.Fatalf("unknown consume consumed=%t err=%v", consumed, err)
		}
		reset(t)
		var remaining int
		if err := pool.QueryRow(ctx, `SELECT count(*) FROM recovery_codes WHERE user_id=$1`, twoFactorUserID).Scan(&remaining); err != nil {
			t.Fatal(err)
		}
		if remaining != 0 {
			t.Fatalf("remaining recovery codes=%d", remaining)
		}
	})
	for _, tc := range []struct {
		name string
		run  func(*testing.T, context.Context, *pgxpool.Pool)
	}{
		{"SA14ContentionMatrix", testSA14ContentionMatrix},
		{"SA14LockLifetimeAndRollback", testSA14LockLifetimeAndRollback},
		{"SA14TimestampFloor", testSA14TimestampFloor},
		{"SA14ApplicationBinding", testSA14ApplicationBinding},
		{"SA14ConfirmationRaces", testSA14ConfirmationRaces},
		{"SA14BatchFailureAndRetry", testSA14BatchFailureAndRetry},
		{"SA14ProofBoundaries", testSA14ProofBoundaries},
		{"SA14ResetFailure", testSA14ResetFailure},
		{"SA14SingleFactorRead", testSA14SingleFactorRead},
	} {
		t.Run(tc.name, func(t *testing.T) { tc.run(t, ctx, pool) })
	}
	t.Run("SA14IdentitySeed", func(t *testing.T) { testSA14IdentitySeed(t, ctx, pool, container) })

}
