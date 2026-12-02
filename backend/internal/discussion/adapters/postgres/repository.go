package postgres

import (
	"context"
	"encoding/base64"
	"errors"
	"strings"
	"time"

	"courses/internal/contracts/access"
	"courses/internal/discussion/domain"
	"courses/internal/discussion/ports"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
)

// This is the filtered current-video selector, shared in shape with transcript and playback;
// course uses its deliberately different sorting selector to report UI state. discussion must
// not copy that sorting form: a processing upload is not the playable asset.
const lessonFactsQuery = `SELECT courses.instructor_id::text, courses.status,
  courses.price_minor IS NOT NULL, grants.state, lessons.is_preview,
  COALESCE(current_asset.id::text, ''), COALESCE(current_asset.generation, 0), current_asset.duration_seconds
FROM course_lessons AS lessons
JOIN course_modules AS modules ON modules.id = lessons.module_id
JOIN courses ON courses.id = modules.course_id
LEFT JOIN course_grants AS grants
  ON grants.user_id = $1::text::uuid AND grants.course_id = courses.id
LEFT JOIN LATERAL (
  SELECT assets.id, assets.generation, assets.duration_seconds
  FROM video_assets AS assets
  WHERE assets.lesson_id = lessons.id AND assets.state = 'ready' AND assets.evicted_at IS NULL
  ORDER BY assets.generation DESC
  LIMIT 1
) AS current_asset ON true
WHERE lessons.id = $2::text::uuid`

const rootsQuery = `SELECT c.id::text, c.lesson_id::text, c.author_id::text, c.parent_id::text,
  c.body, c.position_ms, c.created_at, c.edited_at, c.removed_at, c.removed_by::text, u.display_name,
  courses.id::text, courses.instructor_id::text, courses.status
FROM discussion_comments AS c
JOIN course_lessons AS lessons ON lessons.id = c.lesson_id
JOIN course_modules AS modules ON modules.id = lessons.module_id
JOIN courses ON courses.id = modules.course_id
LEFT JOIN users AS u ON u.id = c.author_id AND u.deleted_at IS NULL
WHERE c.lesson_id = $1::text::uuid AND c.parent_id IS NULL
  AND ($2::timestamptz IS NULL OR (c.created_at, c.id) < ($2, $3::text::uuid))
  AND (c.removed_at IS NULL OR EXISTS (
    SELECT 1 FROM discussion_comments AS replies
    WHERE replies.parent_id = c.id AND replies.removed_at IS NULL
  ))
ORDER BY c.created_at DESC, c.id DESC
LIMIT $4`

const repliesQuery = `SELECT c.id::text, c.lesson_id::text, c.author_id::text, c.parent_id::text,
  c.body, c.position_ms, c.created_at, c.edited_at, c.removed_at, c.removed_by::text, u.display_name,
  courses.id::text, courses.instructor_id::text, courses.status
FROM discussion_comments AS c
JOIN course_lessons AS lessons ON lessons.id = c.lesson_id
JOIN course_modules AS modules ON modules.id = lessons.module_id
JOIN courses ON courses.id = modules.course_id
LEFT JOIN users AS u ON u.id = c.author_id AND u.deleted_at IS NULL
WHERE c.parent_id = ANY($1::uuid[])
ORDER BY c.parent_id, c.created_at, c.id`

const commentQuery = `SELECT c.id::text, c.lesson_id::text, c.author_id::text, c.parent_id::text,
  c.body, c.position_ms, c.created_at, c.edited_at, c.removed_at, c.removed_by::text, u.display_name,
  courses.id::text, courses.instructor_id::text, courses.status,
  courses.price_minor IS NOT NULL, grants.state, lessons.is_preview
FROM discussion_comments AS c
JOIN course_lessons AS lessons ON lessons.id = c.lesson_id
JOIN course_modules AS modules ON modules.id = lessons.module_id
JOIN courses ON courses.id = modules.course_id
LEFT JOIN course_grants AS grants
  ON grants.user_id = $1::text::uuid AND grants.course_id = courses.id
LEFT JOIN users AS u ON u.id = c.author_id AND u.deleted_at IS NULL
WHERE c.id = $2::text::uuid`

type Repository struct{ pool *pgxpool.Pool }

func NewRepository(pool *pgxpool.Pool) *Repository { return &Repository{pool: pool} }

func (repository *Repository) LessonFacts(ctx context.Context, userID, lessonID string) (ports.LessonFacts, error) {
	var result ports.LessonFacts
	var status string
	var paid, preview bool
	var membership pgtype.Text
	var duration pgtype.Numeric
	err := repository.pool.QueryRow(ctx, lessonFactsQuery, userID, lessonID).Scan(
		&result.Course.OwnerID, &status, &paid, &membership, &preview,
		&result.AssetID, &result.Generation, &duration,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return ports.LessonFacts{}, domain.ErrNotFound
	}
	if err != nil {
		return ports.LessonFacts{}, persistenceError(err)
	}
	result.Course.Status = domain.Status(status)
	result.Course.Paid = paid
	result.Course.Entitled = membership.Valid && membership.String == "active"
	result.Course.Membership = membershipState(membership)
	result.Course.Preview = preview
	if value, err := duration.Float64Value(); err == nil && value.Valid {
		result.DurationSecs = &value.Float64
	}
	return result, nil
}

func (repository *Repository) List(ctx context.Context, lessonID, cursor string, limit int) (ports.CommentPage, error) {
	if limit <= 0 {
		limit = 50
	}
	if limit > 50 {
		limit = 50
	}
	stamp, id, err := decodeCursor(cursor)
	if err != nil {
		return ports.CommentPage{}, err
	}
	rows, err := repository.pool.Query(ctx, rootsQuery, lessonID, stamp, id, limit+1)
	if err != nil {
		return ports.CommentPage{}, persistenceError(err)
	}
	defer rows.Close()
	roots := make([]ports.CommentRecord, 0, limit+1)
	for rows.Next() {
		record, err := scanRecord(rows)
		if err != nil {
			return ports.CommentPage{}, err
		}
		roots = append(roots, record)
	}
	if err := rows.Err(); err != nil {
		return ports.CommentPage{}, persistenceError(err)
	}
	page := ports.CommentPage{}
	if len(roots) > limit {
		last := roots[limit-1].Comment
		page.NextCursor = encodeCursor(last.CreatedAt, last.ID)
		roots = roots[:limit]
	}
	if len(roots) == 0 {
		return page, nil
	}
	ids := make([]string, len(roots))
	for i := range roots {
		ids[i] = roots[i].Comment.ID
	}
	replyRows, err := repository.pool.Query(ctx, repliesQuery, ids)
	if err != nil {
		return ports.CommentPage{}, persistenceError(err)
	}
	defer replyRows.Close()
	replies := make(map[string][]ports.CommentRecord)
	for replyRows.Next() {
		record, err := scanRecord(replyRows)
		if err != nil {
			return ports.CommentPage{}, err
		}
		if record.Comment.ParentID != nil {
			replies[*record.Comment.ParentID] = append(replies[*record.Comment.ParentID], record)
		}
	}
	if err := replyRows.Err(); err != nil {
		return ports.CommentPage{}, persistenceError(err)
	}
	page.Threads = make([]ports.Thread, len(roots))
	for i, root := range roots {
		page.Threads[i] = ports.Thread{Root: root, Replies: replies[root.Comment.ID]}
	}
	return page, nil
}

func (repository *Repository) Get(ctx context.Context, userID, id string) (ports.CommentRecord, error) {
	return getComment(ctx, repository.pool, userID, id)
}

func getComment(ctx context.Context, q queryer, userID, id string) (ports.CommentRecord, error) {
	return scanRecordFields(q.QueryRow(ctx, commentQuery, userID, id), recordScanTail{accessFacts: true})
}

func (repository *Repository) InsertRoot(ctx context.Context, comment domain.Comment) (ports.CommentRecord, error) {
	tx, err := repository.pool.Begin(ctx)
	if err != nil {
		return ports.CommentRecord{}, persistenceError(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	return insertComment(ctx, tx, comment)
}

func (repository *Repository) InsertReply(ctx context.Context, comment domain.Comment) (ports.CommentRecord, error) {
	tx, err := repository.pool.Begin(ctx)
	if err != nil {
		return ports.CommentRecord{}, domain.ErrDependencyUnavailable
	}
	defer func() { _ = tx.Rollback(ctx) }()
	var parentLesson, parentID, body string
	var removedAt pgtype.Timestamptz
	err = tx.QueryRow(ctx, `SELECT lesson_id::text, id::text, body, removed_at FROM discussion_comments WHERE id=$1::text::uuid AND parent_id IS NULL FOR UPDATE`, *comment.ParentID).Scan(&parentLesson, &parentID, &body, &removedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return ports.CommentRecord{}, domain.ErrParentInvalid
	}
	if err != nil {
		return ports.CommentRecord{}, persistenceError(err)
	}
	if removedAt.Valid || parentLesson != comment.LessonID {
		return ports.CommentRecord{}, domain.ErrParentInvalid
	}
	var count int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM discussion_comments WHERE parent_id=$1::text::uuid AND removed_at IS NULL`, parentID).Scan(&count); err != nil {
		return ports.CommentRecord{}, persistenceError(err)
	}
	if err := domain.ValidateReplyCount(count); err != nil {
		return ports.CommentRecord{}, err
	}
	return insertComment(ctx, tx, comment)
}

type queryer interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}

// insertComment runs after any reply checks, with the caller responsible for rollback.
func insertComment(ctx context.Context, tx pgx.Tx, comment domain.Comment) (ports.CommentRecord, error) {
	var id string
	err := tx.QueryRow(ctx, `INSERT INTO discussion_comments(lesson_id,author_id,parent_id,body,position_ms) VALUES($1::text::uuid,$2::text::uuid,$3::text::uuid,$4,$5) RETURNING id::text`, comment.LessonID, comment.AuthorID, comment.ParentID, comment.Body, comment.PositionMs).Scan(&id)
	if err != nil {
		return ports.CommentRecord{}, persistenceError(err)
	}
	return readCommentAndCommit(ctx, tx, comment.AuthorID, id)
}

func (repository *Repository) UpdateBody(ctx context.Context, id, authorID, body string, now time.Time) (ports.CommentRecord, error) {
	tx, err := repository.pool.Begin(ctx)
	if err != nil {
		return ports.CommentRecord{}, persistenceError(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	tag, err := tx.Exec(ctx, `UPDATE discussion_comments SET body=$3, edited_at=$4 WHERE id=$1::text::uuid AND author_id=$2::text::uuid AND removed_at IS NULL`, id, authorID, body, now)
	if err != nil {
		return ports.CommentRecord{}, persistenceError(err)
	}
	if tag.RowsAffected() == 0 {
		return ports.CommentRecord{}, domain.ErrNotFound
	}
	return readCommentAndCommit(ctx, tx, authorID, id)
}

func readCommentAndCommit(ctx context.Context, tx pgx.Tx, userID, id string) (ports.CommentRecord, error) {
	record, err := getComment(ctx, tx, userID, id)
	if err != nil {
		return ports.CommentRecord{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return ports.CommentRecord{}, persistenceError(err)
	}
	return record, nil
}

func (repository *Repository) Remove(ctx context.Context, id, actorID string, now time.Time, audit *ports.ModerationLogEntry) error {
	const remove = `UPDATE discussion_comments SET body=NULL, removed_at=COALESCE(removed_at,$2), removed_by=COALESCE(removed_by,$3::text::uuid) WHERE id=$1::text::uuid`
	if audit == nil {
		_, err := repository.pool.Exec(ctx, remove, id, now, actorID)
		if err != nil {
			return persistenceError(err)
		}
		return nil
	}
	return repository.execWithModerationLog(ctx, *audit, remove, id, now, actorID)
}

func scanRecord(row interface{ Scan(...any) error }) (ports.CommentRecord, error) {
	return scanRecordFields(row, recordScanTail{})
}

type recordScanTail struct {
	lessonTitle *string
	openReports *int
	accessFacts bool
}

func scanModerationRecord(row interface{ Scan(...any) error }, openReports *int) (ports.ModerationCommentRecord, error) {
	var lessonTitle string
	record, err := scanRecordFields(row, recordScanTail{lessonTitle: &lessonTitle, openReports: openReports})
	if err != nil {
		return ports.ModerationCommentRecord{}, err
	}
	return ports.ModerationCommentRecord{CommentRecord: record, LessonTitle: lessonTitle}, nil
}

func scanRecordFields(row interface{ Scan(...any) error }, tail recordScanTail) (ports.CommentRecord, error) {
	var c ports.CommentRecord
	var status string
	var paid, preview bool
	var membership pgtype.Text
	var parentID, body pgtype.Text
	var position pgtype.Int8
	var edited, removed pgtype.Timestamptz
	var removedBy, display pgtype.Text
	values := []any{&c.Comment.ID, &c.Comment.LessonID, &c.Comment.AuthorID, &parentID, &body, &position, &c.Comment.CreatedAt, &edited, &removed, &removedBy, &display, &c.CourseID, &c.Course.OwnerID, &status}
	if tail.accessFacts {
		values = append(values, &paid, &membership, &preview)
	}
	if tail.lessonTitle != nil {
		values = append(values, tail.lessonTitle)
	}
	if tail.openReports != nil {
		values = append(values, tail.openReports)
	}
	err := row.Scan(values...)
	if errors.Is(err, pgx.ErrNoRows) {
		return ports.CommentRecord{}, domain.ErrNotFound
	}
	if err != nil {
		return ports.CommentRecord{}, persistenceError(err)
	}
	c.Comment.ParentID = textPointer(parentID)
	if body.Valid {
		c.Comment.Body = body.String
	}
	if position.Valid {
		c.Comment.PositionMs = &position.Int64
	}
	if edited.Valid {
		c.Comment.EditedAt = &edited.Time
	}
	if removed.Valid {
		c.Comment.RemovedAt = &removed.Time
	}
	if removedBy.Valid {
		c.Comment.RemovedBy = &removedBy.String
	}
	if display.Valid {
		c.DisplayName = &display.String
	}
	c.Course.Status = domain.Status(status)
	c.Course.Paid = paid
	c.Course.Entitled = membership.Valid && membership.String == "active"
	c.Course.Membership = membershipState(membership)
	c.Course.Preview = preview
	return c, nil
}

func membershipState(state pgtype.Text) access.Membership {
	if !state.Valid {
		return access.MembershipNone
	}
	return access.Membership(state.String)
}

func textPointer(value pgtype.Text) *string {
	if !value.Valid {
		return nil
	}
	return &value.String
}

func encodeCursor(at time.Time, id string) string {
	return base64.RawURLEncoding.EncodeToString([]byte(at.UTC().Format(time.RFC3339Nano) + "|" + id))
}

func decodeCursor(value string) (*time.Time, *string, error) {
	if value == "" {
		return nil, nil, nil
	}
	decoded, err := base64.RawURLEncoding.DecodeString(value)
	if err != nil {
		return nil, nil, domain.ErrInvalidCursor
	}
	parts := strings.Split(string(decoded), "|")
	if len(parts) != 2 {
		return nil, nil, domain.ErrInvalidCursor
	}
	at, err := time.Parse(time.RFC3339Nano, parts[0])
	if err != nil || !cursorUUIDValid(parts[1]) {
		return nil, nil, domain.ErrInvalidCursor
	}
	return &at, &parts[1], nil
}

// cursorUUIDValid reports whether s is a syntactically valid UUID. A cursor whose id is not a
// UUID would otherwise reach a ::uuid cast in SQL and surface as Postgres 22P02 →
// ErrDependencyUnavailable (HTTP 503); rejecting it here makes it ErrInvalidCursor (HTTP 400).
// SA13-A (audit-2026-10-24 §LOW D-F2); mirrors the orders cursor decoders.
func cursorUUIDValid(s string) bool {
	var id pgtype.UUID
	return id.Scan(s) == nil
}

func persistenceError(err error) error {
	if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
		return err
	}
	return domain.ErrDependencyUnavailable
}
