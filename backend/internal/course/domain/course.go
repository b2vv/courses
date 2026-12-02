package domain

import (
	"encoding/hex"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

type Error string

func (e Error) Error() string { return string(e) }

const (
	ErrInvalidCourse         Error = "invalid_course"
	ErrInvalidQuery          Error = "invalid_query"
	ErrInvalidSlug           Error = "invalid_slug"
	ErrCourseNotFound        Error = "course_not_found"
	ErrDependencyUnavailable Error = "dependency_unavailable"
)

type Status string

const (
	Draft     Status = "draft"
	Published Status = "published"
	Archived  Status = "archived"
)

// Length ceilings for course text fields. Title, summary and description count Unicode code
// points (validText uses utf8.RuneCountInString); slug is ASCII-only so bytes, runes and
// characters coincide. These are the one source shared by the validators here and in
// authoring.go and the maxLength the overlay publishes — TestAdminCourseLengthCensus pins the
// domain constant and the emitted maxLength together so neither drifts (§16.22 follow-up,
// 2026-10-29).
const (
	MaximumTitle       = 200
	MaximumSummary     = 500
	MaximumDescription = 20000
	MaximumSlug        = 120
)

// CourseStatuses is the complete course status set.
var CourseStatuses = []Status{Draft, Published, Archived}

type Course struct {
	ID          string
	Slug        string
	Title       string
	Summary     string
	Description string
	Status      Status
	CreatedAt   time.Time
	UpdatedAt   time.Time
	PublishedAt *time.Time
	Price       *Price
	Paid        bool
	Rating      *Rating
	LessonCount int
}

type Rating struct {
	Average float64
	Count   int
}

type Price struct {
	Minor    int64
	Currency string
}

type ProgramLesson struct {
	Title     string
	IsPreview bool
}

type ProgramModule struct {
	Title   string
	Lessons []ProgramLesson
}

type CourseDetail struct {
	Course
	Program []ProgramModule
}

func NewCourse(course Course) (Course, error) {
	if !validID(course.ID) || ValidateSlug(course.Slug) != nil || !validText(course.Title, MaximumTitle) || !validText(course.Summary, MaximumSummary) || !validText(course.Description, MaximumDescription) {
		return Course{}, ErrInvalidCourse
	}
	if !slices.Contains(CourseStatuses, course.Status) {
		return Course{}, ErrInvalidCourse
	}
	if course.CreatedAt.IsZero() || course.UpdatedAt.Before(course.CreatedAt) {
		return Course{}, ErrInvalidCourse
	}
	if course.Status == Published && course.PublishedAt == nil || course.Status == Draft && course.PublishedAt != nil {
		return Course{}, ErrInvalidCourse
	}
	if course.PublishedAt != nil && (course.PublishedAt.Before(course.CreatedAt) || course.PublishedAt.After(course.UpdatedAt)) {
		return Course{}, ErrInvalidCourse
	}
	if course.Price != nil && (course.Price.Minor <= 0 || course.Price.Currency != "UAH") || course.Paid != (course.Price != nil) {
		return Course{}, ErrInvalidCourse
	}
	return course, nil
}

func validID(value string) bool {
	if len(value) != 36 || value[8] != '-' || value[13] != '-' || value[18] != '-' || value[23] != '-' || strings.ToLower(value) != value {
		return false
	}
	decoded, err := hex.DecodeString(strings.ReplaceAll(value, "-", ""))
	return err == nil && len(decoded) == 16 && value != "00000000-0000-0000-0000-000000000000"
}

func validText(value string, maximum int) bool {
	return utf8.ValidString(value) && !strings.ContainsRune(value, 0) && strings.TrimSpace(value) != "" && utf8.RuneCountInString(value) <= maximum
}

func ValidateSlug(slug string) error {
	if len(slug) == 0 || len(slug) > MaximumSlug || slug[0] == '-' || slug[len(slug)-1] == '-' {
		return ErrInvalidSlug
	}
	previousHyphen := false
	for _, char := range slug {
		if char == '-' {
			if previousHyphen {
				return ErrInvalidSlug
			}
			previousHyphen = true
		} else {
			if char < 'a' || char > 'z' {
				if char < '0' || char > '9' {
					return ErrInvalidSlug
				}
			}
			previousHyphen = false
		}
	}
	return nil
}
