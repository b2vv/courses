//go:build integration

package postgres

import (
	"context"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
	postgrescontainer "github.com/testcontainers/testcontainers-go/modules/postgres"
)

func TestSA14Migration32(t *testing.T) {
	root, _, provider, pool := openTwoFactorDatabase(t, 31)
	ctx := sa14Case(t, root)
	version := sa14Encrypt(t, sa14Secret)
	owners := map[string]string{
		"enabled with codes":   sa14User(t, ctx, pool, version, true, sa14Step),
		"pending high counter": sa14User(t, ctx, pool, version, false, sa14Step),
		"pending secret only":  sa14User(t, ctx, pool, version, false, 0),
		"enabled flag only":    sa14User(t, ctx, pool, nil, true, 0),
		"counter only":         sa14User(t, ctx, pool, nil, false, sa14Step),
		"default with orphan":  sa14User(t, ctx, pool, nil, false, 0),
	}
	sa14Dirty(t, ctx, pool, owners["enabled with codes"], sa14Live)
	sa14Dirty(t, ctx, pool, owners["default with orphan"], sa14Live)
	applied, err := provider.UpTo(ctx, 32)
	sa14WantErr(t, err, nil)
	if len(applied) != 1 {
		t.Fatalf("applied %d migrations when advancing from 31 to 32", len(applied))
	}
	for arm, id := range owners {
		t.Run(arm, func(t *testing.T) {
			sa14Cleared(t, sa14Read(t, ctx, pool, id))
		})
	}
	sentinel := sa14User(t, ctx, pool, version, true, sa14Step)
	sa14Dirty(t, ctx, pool, sentinel, sa14Live)
	before := sa14Read(t, ctx, pool, sentinel)
	applied, err = provider.Up(ctx)
	sa14WantErr(t, err, nil)
	if len(applied) != 0 {
		t.Fatalf("second Up applied %d migrations, want zero", len(applied))
	}
	sa14Equal(t, sa14Read(t, ctx, pool, sentinel), before)
}

var sa14SeededIDs = []string{
	"40000000-0000-4000-8000-000000000001",
	"40000000-0000-4000-8000-000000000002",
	"40000000-0000-4000-8000-000000000003",
	"40000000-0000-4000-8000-0000000000d1",
	"40000000-0000-4000-8000-0000000000d2",
	"40000000-0000-4000-8000-0000000000d3",
	"40000000-0000-4000-8000-0000000000d4",
}

func testSA14IdentitySeed(t *testing.T, root context.Context, pool *pgxpool.Pool, container *postgrescontainer.PostgresContainer) {
	ctx := sa14Case(t, root)
	script, err := os.ReadFile(filepath.Join("..", "..", "..", "..", "sql", "seed-identities.sql"))
	sa14WantErr(t, err, nil)
	const scriptPath = "/tmp/sa14-seed-identities.sql"
	sa14WantErr(t, container.CopyToContainer(ctx, script, scriptPath, 0o644), nil)
	run := func(t *testing.T, ctx context.Context) (int, string) {
		t.Helper()
		status, output, err := container.Exec(ctx, []string{
			"psql", "-X", "-U", "courses", "-d", "two_factor_test", "-v", "ON_ERROR_STOP=1", "-f", scriptPath,
		})
		sa14WantErr(t, err, nil)
		log, err := io.ReadAll(output)
		sa14WantErr(t, err, nil)
		return status, string(log)
	}
	if status, output := run(t, ctx); status != 0 {
		t.Fatalf("initial seed exit=%d: %s", status, output)
	}
	f := sa14Setup(t, ctx, pool, true, false)
	version := sa14Encrypt(t, sa14Secret)
	dirty := func(t *testing.T, ctx context.Context) map[string]sa14Snapshot {
		t.Helper()
		snapshots := make(map[string]sa14Snapshot, len(sa14SeededIDs))
		for _, id := range sa14SeededIDs {
			sa14Exec(t, ctx, f.reader, `UPDATE users SET totp_secret=$2,totp_enabled=true,totp_last_counter=$3 WHERE id=$1`, id, version, sa14Step)
			sa14Dirty(t, ctx, f.reader, id, sa14Live)
			snapshots[id] = sa14Read(t, ctx, f.reader, id)
		}
		return snapshots
	}
	targetBefore := f.before
	t.Run("clears-all-seven-seeded-factors", func(t *testing.T) {
		ctx := sa14Case(t, root)
		dirty(t, ctx)
		if status, output := run(t, ctx); status != 0 {
			t.Fatalf("reseed exit=%d: %s", status, output)
		}
		for _, id := range sa14SeededIDs {
			sa14Cleared(t, sa14Read(t, ctx, f.reader, id))
		}
		sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), targetBefore)
	})
	t.Run("delete-error-rolls-back-all-seven", func(t *testing.T) {
		ctx := sa14Case(t, root)
		before := dirty(t, ctx)
		sa14FailureTrigger(t, ctx, f.reader, sa14SeededIDs[0], "DELETE", "recovery_codes", false)
		status, output := run(t, ctx)
		if status == 0 || !strings.Contains(output, "SA14 injected write failure") {
			t.Fatalf("wanted psql failure from the DELETE trigger, exit=%d: %s", status, output)
		}
		for _, id := range sa14SeededIDs {
			sa14Equal(t, sa14Read(t, ctx, f.reader, id), before[id])
		}
		sa14Equal(t, sa14Read(t, ctx, f.reader, f.id), targetBefore)
	})
}
