//go:build integration

package postgres

import (
	"context"
	"errors"
	"testing"
	"time"

	"courses/internal/discussion/application"
	"courses/internal/discussion/domain"
	"courses/internal/discussion/ports"
	"github.com/jackc/pgx/v5/pgxpool"
)

func testCommentResponseRollback(t *testing.T, ctx context.Context, pool *pgxpool.Pool, repository *Repository) {
	// Only the response SELECT reads users.display_name. The view raises once the
	// new body is visible, so parent and authorization reads can still succeed.
	if _, err := pool.Exec(ctx, `
CREATE SCHEMA dp2_response_failure;
CREATE FUNCTION dp2_response_failure.display_name(user_id uuid, name text)
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.discussion_comments WHERE author_id=user_id AND body='DP2-SRV1 response failure') THEN
    RAISE EXCEPTION 'forced comment response read failure';
  END IF;
  RETURN name;
END
$$;
CREATE VIEW dp2_response_failure.users AS
SELECT id, deleted_at, dp2_response_failure.display_name(id, display_name) AS display_name
FROM public.users;
`); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := pool.Exec(context.Background(), `DROP SCHEMA dp2_response_failure CASCADE`); err != nil {
			t.Error(err)
		}
	})
	config := pool.Config()
	config.ConnConfig.RuntimeParams["search_path"] = "dp2_response_failure,public"
	faultPool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		t.Fatal(err)
	}
	defer faultPool.Close()

	service := application.New(NewRepository(faultPool), time.Now)
	owner := domain.Actor{UserID: discussionOwner, EmailVerified: true}
	existing := insertModerationRoot(t, repository, moderationLessonA, owner.UserID, "original body").Comment
	const failBody = "DP2-SRV1 response failure"
	for _, parent := range []struct {
		name string
		id   *string
	}{{"POST root", nil}, {"POST reply", &existing.ID}} {
		t.Run(parent.name, func(t *testing.T) {
			_, err := service.Publish(ctx, owner, application.PublishRequest{
				LessonID: existing.LessonID, ParentID: parent.id, Body: failBody,
			})
			if !errors.Is(err, domain.ErrDependencyUnavailable) {
				t.Fatalf("publish error=%v", err)
			}
			var count int
			if err := pool.QueryRow(ctx, `SELECT count(*) FROM discussion_comments WHERE lesson_id=$1::uuid AND body=$2`, existing.LessonID, failBody).Scan(&count); err != nil || count != 0 {
				t.Fatalf("failed publish left %d comments, query err=%v", count, err)
			}
		})
	}
	t.Run("PATCH edit", func(t *testing.T) {
		if _, err := service.Update(ctx, owner, existing.ID, failBody); !errors.Is(err, domain.ErrDependencyUnavailable) {
			t.Fatalf("update error=%v", err)
		}
		record, err := repository.Get(ctx, owner.UserID, existing.ID)
		if err != nil || record.Comment.Body != existing.Body || record.Comment.EditedAt != nil {
			t.Fatalf("failed edit changed comment to %+v, read err=%v", record.Comment, err)
		}
	})
}

func testModerationAuditRollback(t *testing.T, ctx context.Context, pool *pgxpool.Pool, repository *Repository) {
	now := time.Now().UTC()
	owner := domain.Actor{UserID: discussionOwner}
	service := application.New(repository, func() time.Time { return now })
	comment := insertModerationRoot(t, repository, moderationLessonA, discussionStudent, "DP2-SRV1 moderation target")
	commentID := comment.Comment.ID
	review, err := repository.CreateReview(ctx, ports.ReviewRecord{
		CourseID: moderationCourse, AuthorID: discussionStudent, Stars: 3, Body: "DP2-SRV1 review moderation target",
		CompletedLessons: 1, TotalLessons: 2, CreatedAt: now,
	})
	if err != nil {
		t.Fatal(err)
	}
	for _, reporter := range []string{discussionReporter, discussionReporter2} {
		if err := repository.InsertReport(ctx, domain.Report{CommentID: commentID, ReporterID: reporter}, now); err != nil {
			t.Fatal(err)
		}
		if err := repository.InsertReviewReport(ctx, review.ID, reporter, now); err != nil {
			t.Fatal(err)
		}
	}

	// NOT VALID leaves existing fixture history alone and rejects matching new
	// audit rows. A removal has no reason, so reject it by comment ID and action.
	const failReason = "DP2-SRV1 audit failure"
	if _, err := pool.Exec(ctx, `ALTER TABLE discussion_moderation_log ADD CONSTRAINT dp2_fail_audit
CHECK ((action <> 'remove' OR comment_id IS DISTINCT FROM '`+commentID+`'::uuid)
       AND reason IS DISTINCT FROM '`+failReason+`') NOT VALID`); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := pool.Exec(context.Background(), `ALTER TABLE discussion_moderation_log DROP CONSTRAINT IF EXISTS dp2_fail_audit`); err != nil {
			t.Error(err)
		}
	})

	operations := []struct {
		name string
		run  func() error
		open string
		args []any
		want int
	}{
		{
			name: "moderator remove",
			run:  func() error { return service.Remove(ctx, owner, commentID) },
			open: `SELECT count(*) FROM discussion_comments WHERE id=$1::uuid AND body=$2 AND removed_at IS NULL AND removed_by IS NULL`,
			args: []any{commentID, comment.Comment.Body},
			want: 1,
		},
		{
			name: "dismiss comment reports",
			run:  func() error { return service.DismissReports(ctx, owner, commentID, failReason) },
			open: `SELECT count(*) FROM discussion_comment_reports WHERE comment_id=$1::uuid AND dismissed_at IS NULL AND dismissed_by IS NULL`,
			args: []any{commentID},
			want: 2,
		},
		{
			name: "dismiss review reports",
			run:  func() error { return service.DismissReviewReports(ctx, owner, review.ID, failReason) },
			open: `SELECT count(*) FROM discussion_review_reports WHERE review_id=$1::uuid AND dismissed_at IS NULL AND dismissed_by IS NULL`,
			args: []any{review.ID},
			want: 2,
		},
	}
	for _, operation := range operations {
		t.Run(operation.name, func(t *testing.T) {
			if err := operation.run(); !errors.Is(err, domain.ErrDependencyUnavailable) {
				t.Fatalf("audit failure error=%v", err)
			}
			var count int
			if err := pool.QueryRow(ctx, operation.open, operation.args...).Scan(&count); err != nil || count != operation.want {
				t.Fatalf("unchanged rows=%d want=%d err=%v", count, operation.want, err)
			}
			if err := pool.QueryRow(ctx, `SELECT count(*) FROM discussion_moderation_log WHERE comment_id=$1::uuid OR review_id=$2::uuid`, commentID, review.ID).Scan(&count); err != nil || count != 0 {
				t.Fatalf("failed operation left %d audit rows, query err=%v", count, err)
			}
		})
	}

	if _, err := pool.Exec(ctx, `ALTER TABLE discussion_moderation_log DROP CONSTRAINT dp2_fail_audit`); err != nil {
		t.Fatal(err)
	}
	for _, operation := range operations {
		if err := operation.run(); err != nil {
			t.Fatalf("retry %s: %v", operation.name, err)
		}
		var count int
		if err := pool.QueryRow(ctx, operation.open, operation.args...).Scan(&count); err != nil || count != 0 {
			t.Fatalf("retry %s left %d open rows, query err=%v", operation.name, count, err)
		}
	}
	var logs int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM discussion_moderation_log WHERE comment_id=$1::uuid OR review_id=$2::uuid`, commentID, review.ID).Scan(&logs); err != nil || logs != 3 {
		t.Fatalf("successful retries left %d audit rows, want 3, query err=%v", logs, err)
	}
}
