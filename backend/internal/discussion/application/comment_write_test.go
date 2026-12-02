package application

import (
	"context"
	"errors"
	"testing"

	"courses/internal/discussion/domain"
	"courses/internal/discussion/ports"
)

func TestCommentWriteUsesRepositoryResponse(t *testing.T) {
	for _, operation := range []string{"root", "reply", "edit"} {
		t.Run(operation, func(t *testing.T) {
			fake := newReviewFake()
			name := "Stored author"
			fake.comment = ports.CommentRecord{
				Comment: domain.Comment{ID: "existing", LessonID: "lesson", AuthorID: reviewAuthor, Body: "before"},
				Course:  fake.lesson.Course,
			}
			fake.commentWriteResult = ports.CommentRecord{
				Comment:     domain.Comment{ID: "stored", AuthorID: reviewAuthor, Body: "from repository"},
				DisplayName: &name,
				Course:      fake.lesson.Course,
			}
			ctx := context.Background()
			service := reviewService(fake)
			actor := Actor{UserID: reviewAuthor, EmailVerified: true}

			var got Comment
			var err error
			var wantReads, wantRoots, wantReplies int
			switch operation {
			case "root":
				wantRoots = 1
				got, err = service.Publish(ctx, actor, PublishRequest{LessonID: "lesson", Body: "new"})
			case "reply":
				wantReads, wantReplies = 1, 1
				got, err = service.Publish(ctx, actor, PublishRequest{LessonID: "lesson", ParentID: &fake.comment.Comment.ID, Body: "new"})
			case "edit":
				wantReads = 1
				got, err = service.Update(ctx, actor, fake.comment.Comment.ID, "new")
			}
			if err != nil || got.ID != "stored" || got.Author == nil || *got.Author != name || got.Body == nil || *got.Body != "from repository" || !got.CanEdit {
				t.Fatalf("returned comment=%+v err=%v", got, err)
			}
			if fake.commentReads != wantReads || fake.inserted != wantRoots || fake.replied != wantReplies {
				t.Fatalf("reads=%d roots=%d replies=%d", fake.commentReads, fake.inserted, fake.replied)
			}
		})
	}
}

func TestModerationWritePassesAuditAndReturnsRepositoryError(t *testing.T) {
	for _, operation := range []string{"author remove", "moderator remove", "dismiss comment reports", "dismiss review reports"} {
		t.Run(operation, func(t *testing.T) {
			fake := newReviewFake()
			fake.comment = ports.CommentRecord{Comment: domain.Comment{ID: "comment", AuthorID: reviewAuthor}, Course: fake.course, CourseID: reviewCourse}
			fake.commentWriteErr = domain.ErrDependencyUnavailable
			ctx := context.Background()
			service := reviewService(fake)
			actor := Actor{UserID: reviewOwner}
			want := ports.ModerationLogEntry{CourseID: reviewCourse, ActorID: reviewOwner, ActorRole: "instructor", CreatedAt: service.now()}
			reason := "reviewed"

			var err error
			switch operation {
			case "author remove":
				err = service.Remove(ctx, Actor{UserID: reviewAuthor}, "comment")
			case "moderator remove":
				want.CommentID, want.Action = "comment", "remove"
				err = service.Remove(ctx, actor, "comment")
			case "dismiss comment reports":
				want.CommentID, want.Action, want.Reason = "comment", "dismiss", &reason
				err = service.DismissReports(ctx, actor, "comment", " reviewed ")
			case "dismiss review reports":
				want.ReviewID, want.Action, want.Reason = reviewID, "dismiss", &reason
				err = service.DismissReviewReports(ctx, actor, reviewID, " reviewed ")
			}
			if !errors.Is(err, domain.ErrDependencyUnavailable) || fake.removeCalls+fake.dismisses != 1 {
				t.Fatalf("remove calls=%d dismiss calls=%d err=%v", fake.removeCalls, fake.dismisses, err)
			}
			if operation == "author remove" {
				if fake.audit != nil {
					t.Fatalf("author remove audit=%+v", fake.audit)
				}
				return
			}
			if fake.audit == nil {
				t.Fatal("missing audit entry")
			}
			got := *fake.audit
			if (got.Reason == nil) != (want.Reason == nil) || dereference(got.Reason) != dereference(want.Reason) {
				t.Fatalf("audit reason=%q", dereference(got.Reason))
			}
			got.Reason, want.Reason = nil, nil
			if got != want {
				t.Fatalf("audit=%+v want=%+v", got, want)
			}
		})
	}
}
