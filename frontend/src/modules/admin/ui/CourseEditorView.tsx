import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { ReactNode } from 'react';
import { useFieldArray, useForm, useController, useWatch } from 'react-hook-form';
import type {
  Control,
  FieldPath,
  FieldPathByValue,
  FieldValues,
  UseFormReturn,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import * as Aria from 'react-aria-components';
import { AuthoringQueryError } from '../../../app/composition/admin-queries';
import { newLessonId, newModuleId } from '../../../contracts/course';
import type {
  AdminCourseDraft,
  AuthoringErrorCode,
  CoursePrice,
  CourseStatus,
  CourseTree,
  CourseTreeEdit,
  InstructorOption,
} from '../../../contracts/course';
import type { AuthenticatedUser } from '../../identity';
import {
  Button,
  Checkbox,
  ConfirmActionDialog,
  Dialog,
  Link,
  LessonSectionHeader,
  PageHeader,
  Select,
  Skeleton,
  TextArea,
  TextField,
  Tooltip,
} from '../../../presentation/ui';
import { CoursePriceField } from './CoursePriceField';
import { LessonLanguageTabs } from './LessonLanguageTabs';
import type { LessonLanguageServices } from './LessonLanguageTabs';
import type { CourseEditorDrafts } from '../../transcript';
import { LessonVideoField } from '../../media';
import { DocumentLibrary } from './DocumentLibrary';
import type { CourseEditorTranscripts } from '../../transcript';
import type { CourseEditorVideo } from '../../media';

const statusVariant: Record<CourseStatus, string> = {
  draft: 'warning',
  published: 'success',
  archived: 'neutral',
};

type CourseFormValues = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  instructorId: string;
  modules: Array<{
    id: CourseTreeEdit['modules'][number]['id'];
    title: string;
    lessons: Array<{
      id: CourseTreeEdit['modules'][number]['lessons'][number]['id'];
      title: string;
      isPreview: boolean;
    }>;
  }>;
};

type CourseEditorViewProps = {
  course: CourseTree;
  actor: AuthenticatedUser;
  ownerOptions: readonly InstructorOption[] | null;
  onSave: (current: CourseTree, edit: CourseTreeEdit) => Promise<CourseTree>;
  onSetPrice?: (current: CourseTree, price: CoursePrice | null) => Promise<CourseTree>;
  onTransition: (current: CourseTree, status: CourseStatus) => Promise<CourseTree>;
  onDelete: (current: CourseTree) => Promise<void>;
  onAuthenticationRequired: () => void;
  video?: CourseEditorVideo;
  drafts?: CourseEditorDrafts;
  transcripts?: CourseEditorTranscripts;
  languages?: LessonLanguageServices;
  /** Admin-only sections, rendered after the course's own (e.g. granting access). */
  adminTools?: ReactNode;
};

type CourseCreateDialogProps = {
  actor: AuthenticatedUser;
  ownerOptions: readonly InstructorOption[] | null;
  onCreate: (draft: AdminCourseDraft) => Promise<CourseTree>;
  onSlugTaken: (slug: string) => Promise<CourseTree['id'] | undefined>;
  onAuthenticationRequired: () => void;
};

type DraftFormValues = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  instructorId: string;
};

type StringFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPathByValue<Values, string>;
  label: string;
  maximum: number;
  required?: boolean;
  slug?: boolean;
  multiline?: boolean;
  isDisabled?: boolean;
  description?: string;
};

function StringField<Values extends FieldValues>({
  control,
  name,
  label,
  maximum,
  required = false,
  slug = false,
  multiline = false,
  isDisabled = false,
  description,
}: StringFieldProps<Values>) {
  const { t } = useTranslation();
  const { field, fieldState } = useController({
    control,
    name,
    rules: {
      validate: (raw) => {
        const value = String(raw);
        if (required && value.trim().length === 0) return t('administration.validation.required');
        if ([...value].length > maximum) return t('administration.validation.maximum', { maximum });
        if (value.includes('\u0000')) return t('administration.validation.invalidText');
        if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value))
          return t('administration.validation.slug');
        return true;
      },
    },
  });
  const props = {
    label,
    ref: field.ref,
    value: String(field.value),
    name: field.name,
    onChange: field.onChange,
    onBlur: field.onBlur,
    isDisabled,
    isRequired: required,
    isInvalid: fieldState.invalid,
    ...(fieldState.error?.message === undefined ? {} : { errorMessage: fieldState.error.message }),
    ...(description === undefined ? {} : { description }),
  };
  return multiline ? <TextArea {...props} /> : <TextField {...props} />;
}

const courseTextFields = ['title', 'slug', 'summary', 'description'] as const;
const courseFieldLabels = {
  title: 'administration.courseTitle',
  slug: 'administration.slug',
  summary: 'administration.summary',
  description: 'administration.description',
} as const;

function FormErrorSummary<Values extends FieldValues>({
  form,
  fields,
  onSelect,
}: {
  form: UseFormReturn<Values>;
  fields: Array<{ name: FieldPath<Values>; label: string }>;
  /** Overrides the default focus so the parent can reveal a field on a hidden tab first. */
  onSelect?: (name: FieldPath<Values>) => void;
}) {
  const { t } = useTranslation();
  const summary = useRef<HTMLDivElement>(null);
  const { errors, submitCount } = form.formState;
  const invalidFields = fields.filter(
    ({ name }) => form.getFieldState(name, { ...form.formState, errors }).invalid,
  );
  useEffect(() => {
    if (submitCount > 0) summary.current?.focus();
  }, [submitCount]);
  if (submitCount === 0 || invalidFields.length === 0) return null;
  return (
    <div ref={summary} className="ui-error-summary" role="alert" tabIndex={-1}>
      <strong>{t('administration.validationSummary')}</strong>
      <ul>
        {invalidFields.map(({ name, label }) => (
          <li key={name}>
            <Link onPress={() => (onSelect ? onSelect(name) : form.setFocus(name))}>{label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function formValues(course: CourseTree): CourseFormValues {
  return {
    slug: course.slug,
    title: course.title,
    summary: course.summary,
    description: course.description,
    instructorId: course.instructorId,
    modules: course.modules.map((module) => ({
      id: module.id,
      title: module.title,
      lessons: module.lessons.map((lesson) => ({ ...lesson })),
    })),
  };
}

function ownerName(
  instructorId: string,
  actor: AuthenticatedUser,
  options: readonly InstructorOption[] | null,
) {
  return (
    options?.find((option) => option.id === instructorId)?.displayName ??
    (actor.id === instructorId ? actor.displayName : instructorId)
  );
}

function errorMessage(code: AuthoringErrorCode, t: ReturnType<typeof useTranslation>['t']) {
  switch (code) {
    case 'authentication_required':
      return t('administration.error.authenticationRequired');
    case 'origin_forbidden':
      return t('administration.error.originForbidden');
    case 'forbidden':
    case 'course_forbidden':
      return t('administration.error.forbidden');
    case 'slug_taken':
      return t('administration.error.slugTaken');
    case 'slug_immutable':
      return t('administration.error.slugImmutable');
    case 'invalid_owner':
      return t('administration.error.invalidOwner');
    case 'invalid_status_transition':
      return t('administration.error.invalidStatusTransition');
    case 'course_not_deletable':
      return t('administration.error.courseNotDeletable');
    case 'lesson_limit':
      return t('administration.error.lessonLimit');
    case 'course_modified':
      return t('administration.conflict');
    case 'course_not_found':
      return t('administration.error.courseNotFound');
    case 'invalid_request':
      return t('administration.error.invalidRequest');
    case 'request_cancelled':
      return t('administration.error.requestCancelled');
    case 'request_timeout':
      return t('administration.error.requestTimeout');
    case 'dependency_unavailable':
    case 'invalid_response':
      return t('administration.error.unavailable');
  }
}

function errorCode(error: unknown): AuthoringErrorCode | undefined {
  return error instanceof AuthoringQueryError ? error.code : undefined;
}

function OwnerField({
  form,
  actor,
  options,
}: {
  form: UseFormReturn<CourseFormValues>;
  actor: AuthenticatedUser;
  options: readonly InstructorOption[] | null;
}) {
  const { t } = useTranslation();
  const instructorId = form.watch('instructorId');
  if (actor.role !== 'admin' || options === null || options.length === 0)
    return (
      <div className="admin-readonly-field">
        <span>{t('administration.owner')}</span>
        <strong>{ownerName(instructorId, actor, options)}</strong>
        {actor.role === 'admin' && <small>{t('administration.ownerPickerUnavailable')}</small>}
      </div>
    );

  return (
    <Select
      label={t('administration.owner')}
      options={options.map((option) => ({ id: option.id, label: option.displayName }))}
      selectedKey={instructorId}
      onSelectionChange={(key) => form.setValue('instructorId', String(key), { shouldDirty: true })}
      placeholder={t('ui.selectPlaceholder')}
    />
  );
}

function PreviewField({
  control,
  name,
  label,
}: {
  control: Control<CourseFormValues>;
  name: FieldPathByValue<CourseFormValues, boolean>;
  label: string;
}) {
  const { field } = useController({ control, name });
  return (
    <Checkbox isSelected={field.value} onChange={field.onChange} onBlur={field.onBlur}>
      {label}
    </Checkbox>
  );
}

type MoveDirection = 'up' | 'down';

function MoveRowButton({
  direction,
  label,
  onMove,
}: {
  direction: MoveDirection;
  label: string;
  onMove: () => void;
}) {
  return (
    <Tooltip content={label}>
      <Button
        type="button"
        variant="secondary"
        aria-label={label}
        data-move={direction}
        onPress={onMove}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={direction === 'up' ? 'M8 13V3M3 8l5-5 5 5' : 'M8 3v10M3 8l5 5 5-5'} />
        </svg>
      </Button>
    </Tooltip>
  );
}

function focusMovedRow(container: HTMLElement | null, id: string, direction: MoveDirection) {
  const row = container?.querySelector(`[data-row-id="${id}"]`);
  const opposite = direction === 'up' ? 'down' : 'up';
  const button =
    row?.querySelector(
      `:scope > .admin-row-actions [data-move="${direction}"], :scope > .admin-lesson-body > .admin-row-actions [data-move="${direction}"]`,
    ) ??
    row?.querySelector(
      `:scope > .admin-row-actions [data-move="${opposite}"], :scope > .admin-lesson-body > .admin-row-actions [data-move="${opposite}"]`,
    );
  if (button instanceof HTMLElement) button.focus();
}

function DeleteRowButton({
  label,
  confirmLabel,
  isSaved,
  onRemove,
}: {
  label: string;
  confirmLabel: string;
  isSaved: boolean;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  if (!isSaved)
    return (
      <ConfirmActionDialog
        trigger={
          <Button type="button" variant="danger">
            {label}
          </Button>
        }
        title={`${label}?`}
        consequence={t('confirmAction.removeUnsavedCourseRowConsequence')}
        confirmLabel={confirmLabel}
        onConfirm={async () => onRemove()}
      />
    );
  return (
    <Dialog
      triggerLabel={label}
      trigger={
        <Button type="button" variant="danger">
          {label}
        </Button>
      }
      title={label}
      closeLabel={t('common.cancel')}
    >
      {(close) => (
        <>
          <p>{t('administration.deleteRowHint')}</p>
          <Button
            type="button"
            variant="danger"
            onPress={() => {
              close();
              onRemove();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      )}
    </Dialog>
  );
}

function LessonFields({
  form,
  courseId,
  transcriptKnowledge,
  moduleIndex,
  expanded,
  setExpanded,
  savedLessonIds,
  video,
  drafts,
  transcripts,
  languages,
  onTranscriptKnown,
}: {
  form: UseFormReturn<CourseFormValues>;
  courseId: string;
  transcriptKnowledge: Readonly<Record<string, boolean>>;
  moduleIndex: number;
  expanded: Readonly<Record<string, boolean>>;
  setExpanded: (id: string, expanded: boolean) => void;
  savedLessonIds: ReadonlySet<string>;
  video: CourseEditorVideo | undefined;
  drafts: CourseEditorDrafts | undefined;
  transcripts: CourseEditorTranscripts | undefined;
  languages: LessonLanguageServices | undefined;
  onTranscriptKnown: (lessonId: string, hasTranscript: boolean) => void;
}) {
  const { t } = useTranslation();
  const [videoStatus, setVideoStatus] = useState<Record<string, string>>({});
  const onVideoStatus = useCallback((id: string, status: string) => {
    setVideoStatus((current) => (current[id] === status ? current : { ...current, [id]: status }));
  }, []);
  const lessons = useFieldArray({
    control: form.control,
    name: `modules.${moduleIndex}.lessons`,
    keyName: 'formKey',
  });
  const rows = useRef<HTMLDivElement>(null);
  function move(index: number, direction: MoveDirection) {
    const id = lessons.fields[index]?.id;
    flushSync(() => lessons.move(index, index + (direction === 'up' ? -1 : 1)));
    if (id !== undefined) focusMovedRow(rows.current, id, direction);
  }
  function remove(index: number) {
    flushSync(() => lessons.remove(index));
    // Wait for the dialog focus scope to release the editor after the trigger is removed.
    requestAnimationFrame(() => {
      if (rows.current === null) return;
      const count = form.getValues(`modules.${moduleIndex}.lessons`).length;
      if (count > 0)
        form.setFocus(`modules.${moduleIndex}.lessons.${Math.min(index, count - 1)}.title`);
      else rows.current.querySelector<HTMLButtonElement>(':scope > [data-add-row]')?.focus();
    });
  }
  const lessonCount = form
    .watch('modules')
    .reduce((total, module) => total + module.lessons.length, 0);

  return (
    <div className="admin-lessons" ref={rows}>
      {lessons.fields.map((lesson, lessonIndex) => {
        return (
          <fieldset className="admin-lesson" key={lesson.formKey} data-row-id={lesson.id}>
            <legend>
              <h3>{t('administration.lessonNumber', { number: lessonIndex + 1 })}</h3>
            </legend>
            <div className="admin-editor-grid">
              <StringField
                control={form.control}
                name={`modules.${moduleIndex}.lessons.${lessonIndex}.title`}
                label={t('administration.lessonTitle', {
                  lesson: lessonIndex + 1,
                  module: moduleIndex + 1,
                })}
                maximum={200}
                required
              />
              <PreviewField
                control={form.control}
                name={`modules.${moduleIndex}.lessons.${lessonIndex}.isPreview`}
                label={t('administration.lessonPreview', {
                  lesson: lessonIndex + 1,
                  module: moduleIndex + 1,
                })}
              />
            </div>
            <div className="admin-lesson-summary">
              {videoStatus[lesson.id] !== undefined && (
                <span className="admin-video-state">
                  {t('administration.lessonVideoStatus', { status: videoStatus[lesson.id] })}
                </span>
              )}
              {transcriptKnowledge[lesson.id] !== undefined && (
                <span className="admin-video-state">
                  {t(
                    transcriptKnowledge[lesson.id]
                      ? 'administration.lessonTranscriptYes'
                      : 'administration.lessonTranscriptNo',
                  )}
                </span>
              )}
              {savedLessonIds.has(lesson.id) && (
                <Link
                  href={`/admin/courses/${courseId}/lessons/${lesson.id}`}
                  aria-label={t('administration.editLessonContentLabel', {
                    lesson: lessonIndex + 1,
                    module: moduleIndex + 1,
                  })}
                >
                  {t('administration.editLessonContent')}
                </Link>
              )}
              <Button
                type="button"
                variant="secondary"
                aria-label={t(
                  expanded[lesson.id]
                    ? 'administration.collapseLessonLabel'
                    : 'administration.expandLessonLabel',
                  { lesson: lessonIndex + 1, module: moduleIndex + 1 },
                )}
                aria-expanded={expanded[lesson.id] === true}
                aria-controls={`lesson-body-${lesson.id}`}
                onPress={() => setExpanded(lesson.id, !expanded[lesson.id])}
              >
                {t(
                  expanded[lesson.id]
                    ? 'administration.collapseLesson'
                    : 'administration.expandLesson',
                )}
              </Button>
            </div>
            <div
              id={`lesson-body-${lesson.id}`}
              className="admin-lesson-body"
              hidden={!expanded[lesson.id]}
            >
              {video !== undefined && (
                <LessonVideoField
                  lessonId={lesson.id}
                  isSaved={savedLessonIds.has(lesson.id)}
                  {...video}
                  onStatusKnown={onVideoStatus}
                />
              )}
              {savedLessonIds.has(lesson.id) && (
                <section className="admin-lesson-languages">
                  <LessonSectionHeader
                    title={t('administration.lessonLanguages')}
                    status={t('administration.savedImmediately')}
                  />
                  <LessonLanguageTabs
                    lessonId={lesson.id}
                    video={video}
                    drafts={drafts}
                    transcripts={transcripts}
                    languages={languages}
                    onTranscriptKnown={onTranscriptKnown}
                  />
                </section>
              )}
              <div className="admin-row-actions">
                {lessonIndex > 0 && (
                  <MoveRowButton
                    direction="up"
                    label={t('administration.moveLessonUp', {
                      lesson: lessonIndex + 1,
                      module: moduleIndex + 1,
                    })}
                    onMove={() => move(lessonIndex, 'up')}
                  />
                )}
                {lessonIndex < lessons.fields.length - 1 && (
                  <MoveRowButton
                    direction="down"
                    label={t('administration.moveLessonDown', {
                      lesson: lessonIndex + 1,
                      module: moduleIndex + 1,
                    })}
                    onMove={() => move(lessonIndex, 'down')}
                  />
                )}
                <DeleteRowButton
                  label={t('administration.deleteLesson', {
                    lesson: lessonIndex + 1,
                    module: moduleIndex + 1,
                  })}
                  confirmLabel={t('administration.confirmDeleteLesson')}
                  isSaved={savedLessonIds.has(lesson.id)}
                  onRemove={() => remove(lessonIndex)}
                />
              </div>
            </div>
          </fieldset>
        );
      })}
      <Button
        type="button"
        variant="secondary"
        data-add-row
        isDisabled={lessonCount >= 120}
        onPress={() => {
          const id = newLessonId();
          setExpanded(id, true);
          lessons.append({ id, title: '', isPreview: false });
        }}
      >
        {t('administration.addLesson', { number: moduleIndex + 1 })}
      </Button>
    </div>
  );
}

function ModuleFields({
  form,
  courseId,
  transcriptKnowledge,
  savedLessonIds,
  video,
  drafts,
  transcripts,
  languages,
  onTranscriptKnown,
}: {
  form: UseFormReturn<CourseFormValues>;
  courseId: string;
  transcriptKnowledge: Readonly<Record<string, boolean>>;
  savedLessonIds: ReadonlySet<string>;
  video: CourseEditorVideo | undefined;
  drafts: CourseEditorDrafts | undefined;
  transcripts: CourseEditorTranscripts | undefined;
  languages: LessonLanguageServices | undefined;
  onTranscriptKnown: (lessonId: string, hasTranscript: boolean) => void;
}) {
  const { t } = useTranslation();
  const modules = useFieldArray({ control: form.control, name: 'modules', keyName: 'formKey' });
  const rows = useRef<HTMLElement>(null);
  function move(index: number, direction: MoveDirection) {
    const id = modules.fields[index]?.id;
    flushSync(() => modules.move(index, index + (direction === 'up' ? -1 : 1)));
    if (id !== undefined) focusMovedRow(rows.current, id, direction);
  }
  function remove(index: number) {
    flushSync(() => modules.remove(index));
    // Wait for the dialog focus scope to release the editor after the trigger is removed.
    requestAnimationFrame(() => {
      if (rows.current === null) return;
      const count = form.getValues('modules').length;
      if (count > 0) form.setFocus(`modules.${Math.min(index, count - 1)}.title`);
      else rows.current.querySelector<HTMLButtonElement>(':scope > [data-add-row]')?.focus();
    });
  }

  const [expanded, updateExpanded] = useState<Record<string, boolean>>(() => {
    const ids = form
      .getValues('modules')
      .flatMap((module) => module.lessons.map((lesson) => lesson.id));
    return Object.fromEntries(ids.map((id) => [id, ids.length === 1]));
  });
  const setExpanded = (id: string, value: boolean) =>
    updateExpanded((current) => ({ ...current, [id]: value }));

  return (
    <section className="admin-program ui-card" aria-labelledby="course-program-heading" ref={rows}>
      <div className="admin-section-heading">
        <div>
          <h2 id="course-program-heading">{t('administration.program')}</h2>
        </div>
        <span>{t('administration.moduleCount', { count: modules.fields.length })}</span>
      </div>
      <div className="admin-modules">
        {modules.fields.map((module, moduleIndex) => (
          <fieldset className="admin-module" key={module.formKey} data-row-id={module.id}>
            <legend>{t('administration.moduleNumber', { number: moduleIndex + 1 })}</legend>
            <StringField
              control={form.control}
              name={`modules.${moduleIndex}.title`}
              label={t('administration.moduleTitle', { number: moduleIndex + 1 })}
              maximum={200}
              required
            />
            <LessonFields
              form={form}
              moduleIndex={moduleIndex}
              courseId={courseId}
              transcriptKnowledge={transcriptKnowledge}
              expanded={expanded}
              setExpanded={setExpanded}
              savedLessonIds={savedLessonIds}
              video={video}
              drafts={drafts}
              transcripts={transcripts}
              languages={languages}
              onTranscriptKnown={onTranscriptKnown}
            />
            <div className="admin-row-actions">
              {moduleIndex > 0 && (
                <MoveRowButton
                  direction="up"
                  label={t('administration.moveModuleUp', { number: moduleIndex + 1 })}
                  onMove={() => move(moduleIndex, 'up')}
                />
              )}
              {moduleIndex < modules.fields.length - 1 && (
                <MoveRowButton
                  direction="down"
                  label={t('administration.moveModuleDown', { number: moduleIndex + 1 })}
                  onMove={() => move(moduleIndex, 'down')}
                />
              )}
              <DeleteRowButton
                label={t('administration.deleteModule', { number: moduleIndex + 1 })}
                confirmLabel={t('administration.confirmDeleteModule')}
                isSaved={form
                  .getValues(`modules.${moduleIndex}.lessons`)
                  .some((lesson) => savedLessonIds.has(lesson.id))}
                onRemove={() => remove(moduleIndex)}
              />
            </div>
          </fieldset>
        ))}
      </div>
      <Button
        type="button"
        variant="secondary"
        data-add-row
        isDisabled={modules.fields.length >= 40}
        onPress={() => modules.append({ id: newModuleId(), title: '', lessons: [] })}
      >
        {t('administration.addModule')}
      </Button>
    </section>
  );
}

function nextStatus(status: CourseStatus): CourseStatus {
  return status === 'published' ? 'archived' : 'published';
}

function lessonIds(course: CourseTree): Set<string> {
  return new Set(course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id)));
}

export function CourseEditorView({
  course,
  actor,
  ownerOptions,
  onSave,
  onSetPrice,
  onTransition,
  onDelete,
  onAuthenticationRequired,
  video,
  drafts,
  transcripts,
  languages,
  adminTools,
}: CourseEditorViewProps) {
  const { t } = useTranslation();
  const [message, setMessage] = useState<string>();
  const [messageKind, setMessageKind] = useState<'status' | 'alert'>('status');
  const [lifecyclePending, setLifecyclePending] = useState(false);
  const [transcriptKnowledge, setTranscriptKnowledge] = useState<Record<string, boolean>>({});
  const [savedLessonIds, setSavedLessonIds] = useState(() => lessonIds(course));
  const [tab, setTab] = useState<'overview' | 'lessons' | 'access'>('overview');
  const saveBar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = saveBar.current;
    if (bar === null) return;
    // The page scrolls at the document root. Measure wrapping/text enlargement as well as
    // tab visibility so focused fields reserve the actual sticky footer height (R4).
    const style = bar.ownerDocument.documentElement.style;
    const property = '--admin-editor-save-height';
    const fieldProperty = '--admin-editor-field-height';
    const previous = style.getPropertyValue(property);
    const previousField = style.getPropertyValue(fieldProperty);
    const formElement = bar.closest('form');
    const update = () => {
      const rect = bar.getBoundingClientRect();
      style.setProperty(property, `${rect.height}px`);
      // Native textarea focus scrolls its caret, not its entire box. Reserve the visible
      // textarea height too, before the next Tab; a focusin correction would be too late.
      const fieldHeight = Math.max(
        0,
        ...Array.from(
          formElement?.querySelectorAll('textarea') ?? [],
          (field) => field.getBoundingClientRect().height,
        ),
      );
      style.setProperty(fieldProperty, `${fieldHeight}px`);
      const focused = bar.ownerDocument.activeElement;
      // A larger inset alone cannot move a field that was already focused before the resize.
      // Keep the bar's own controls in place, and scroll only a field it now covers.
      if (
        rect.height > 0 &&
        focused instanceof HTMLElement &&
        bar.closest('form')?.contains(focused) &&
        !bar.contains(focused) &&
        focused.getBoundingClientRect().bottom > rect.top
      ) {
        focused.scrollIntoView({ block: 'nearest' });
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    if (formElement !== null) observer.observe(formElement);
    return () => {
      observer.disconnect();
      if (previous) style.setProperty(property, previous);
      else style.removeProperty(property);
      if (previousField) style.setProperty(fieldProperty, previousField);
      else style.removeProperty(fieldProperty);
    };
  }, []);
  const form = useForm<CourseFormValues>({
    defaultValues: formValues(course),
    mode: 'onBlur',
    shouldFocusError: false,
  });
  const summaryFields: Array<{ name: FieldPath<CourseFormValues>; label: string }> =
    courseTextFields.map((name) => ({ name, label: t(courseFieldLabels[name]) }));
  const currentModules = useWatch({ control: form.control, name: 'modules' });
  currentModules.forEach((module, moduleIndex) => {
    summaryFields.push({
      name: `modules.${moduleIndex}.title`,
      label: t('administration.moduleTitle', { number: moduleIndex + 1 }),
    });
    module.lessons.forEach((_lesson, lessonIndex) => {
      summaryFields.push({
        name: `modules.${moduleIndex}.lessons.${lessonIndex}.title`,
        label: t('administration.lessonTitle', {
          lesson: lessonIndex + 1,
          module: moduleIndex + 1,
        }),
      });
    });
  });
  const resetVersion = useRef(course.updatedAt);
  const lifecycleHeading = useRef<HTMLHeadingElement>(null);
  const directTransitionButton = useRef<HTMLButtonElement>(null);
  const directTransitionInFlight = useRef(false);

  useEffect(() => {
    if (resetVersion.current === course.updatedAt) return;
    resetVersion.current = course.updatedAt;
    form.reset(formValues(course));
    setSavedLessonIds(lessonIds(course));
    setTranscriptKnowledge({});
  }, [course, form]);

  const onTranscriptKnown = useCallback((lessonId: string, hasTranscript: boolean) => {
    setTranscriptKnowledge((current) =>
      current[lessonId] === hasTranscript ? current : { ...current, [lessonId]: hasTranscript },
    );
  }, []);
  const hasTranscriptNotice =
    course.status === 'draft' &&
    savedLessonIds.size > 0 &&
    (transcripts === undefined ||
      [...savedLessonIds].some(
        (lessonId) => transcriptKnowledge[lessonId] === undefined || !transcriptKnowledge[lessonId],
      ));

  function formatError(error: unknown) {
    const code = errorCode(error);
    if (code === 'authentication_required') onAuthenticationRequired();
    return code === undefined ? t('administration.error.unavailable') : errorMessage(code, t);
  }

  function showError(error: unknown) {
    setMessageKind('alert');
    setMessage(formatError(error));
  }

  async function save(values: CourseFormValues) {
    setMessage(undefined);
    try {
      const saved = await onSave(course, values);
      form.reset(formValues(saved));
      setSavedLessonIds(lessonIds(saved));
      setMessageKind('status');
      setMessage(t('administration.saved'));
    } catch (error) {
      showError(error);
    }
  }

  async function setPrice(current: CourseTree, price: CoursePrice | null) {
    if (onSetPrice === undefined) return;
    setMessage(undefined);
    try {
      await onSetPrice(current, price);
      setMessageKind('status');
      setMessage(t(price === null ? 'administration.price.removed' : 'administration.price.saved'));
    } catch (error) {
      showError(error);
    }
  }

  async function transition() {
    setLifecyclePending(true);
    setMessage(undefined);
    try {
      const changed = await onTransition(course, nextStatus(course.status));
      form.reset(formValues(changed));
      setMessageKind('status');
      setMessage(t('administration.statusChanged'));
    } finally {
      setLifecyclePending(false);
    }
  }

  function focusField(name: FieldPath<CourseFormValues>) {
    // Module and lesson fields live on the Lessons tab; details on Overview. An error-summary
    // link may point at a field on the tab that is not showing, so switch there synchronously
    // (flushSync un-hides the panel before focus) — otherwise setFocus lands on a hidden input.
    const target = String(name).startsWith('modules') ? 'lessons' : 'overview';
    if (target !== tab) flushSync(() => setTab(target));
    form.setFocus(name);
  }

  async function removeCourse() {
    setLifecyclePending(true);
    setMessage(undefined);
    try {
      await onDelete(course);
    } catch (error) {
      showError(error);
      setLifecyclePending(false);
    }
  }

  const statusPill = (
    <span
      className={`ui-pill ui-pill--${statusVariant[course.status]}`}
      data-status={course.status}
    >
      {t(`administration.${course.status}`)}
    </span>
  );
  const lessonCount = course.modules.reduce((total, module) => total + module.lessons.length, 0);
  const lifecycleFormDisabled = form.formState.isSubmitting || form.formState.isDirty;
  const lifecycleDisabled = lifecyclePending || lifecycleFormDisabled;

  async function transitionDirect() {
    if (lifecycleDisabled || directTransitionInFlight.current) return;
    directTransitionInFlight.current = true;
    const trigger = directTransitionButton.current;
    try {
      await transition();
      if (document.activeElement === trigger || document.activeElement === document.body) {
        lifecycleHeading.current?.focus();
      }
    } catch (error) {
      showError(error);
    } finally {
      directTransitionInFlight.current = false;
    }
  }

  const transitionLabel =
    course.status === 'published'
      ? t('administration.archive')
      : course.status === 'archived'
        ? t('administration.restore')
        : t('administration.publish');

  return (
    <article className="admin-editor">
      <Link href="/admin">{t('administration.backToCourses')}</Link>
      <PageHeader
        eyebrow={t('administration.editorEyebrow')}
        title={course.title}
        description={t('administration.editorLede')}
        actions={
          <>
            {statusPill}
            {course.status === 'published' && (
              <Link href={`/courses/${course.slug}`}>{t('administration.previewCourse')}</Link>
            )}
          </>
        }
      />
      <Aria.Tabs
        className="course-tabs"
        selectedKey={tab}
        onSelectionChange={(key) => {
          const next = String(key);
          if (next === 'overview' || next === 'lessons' || next === 'access') setTab(next);
        }}
      >
        <Aria.TabList aria-label={t('administration.tabsLabel')} className="ui-segmented">
          <Aria.Tab id="overview" className="ui-segment">
            {t('administration.tabOverview')}
          </Aria.Tab>
          <Aria.Tab id="lessons" className="ui-segment">
            {t('administration.tabLessons')}
          </Aria.Tab>
          <Aria.Tab id="access" className="ui-segment">
            {t('administration.tabAccess')}
          </Aria.Tab>
        </Aria.TabList>
        {message && (
          <div className="admin-editor-message" role={messageKind}>
            {message}
          </div>
        )}
        <form
          className="admin-editor-form"
          onSubmit={form.handleSubmit(save)}
          noValidate
          aria-busy={form.formState.isSubmitting}
          hidden={tab === 'access'}
        >
          <FormErrorSummary form={form} fields={summaryFields} onSelect={focusField} />
          <Aria.TabPanel
            id="overview"
            shouldForceMount
            className="ui-tab-panel course-editor-panel"
          >
            <div className="course-form-layout">
              <section
                className="admin-editor-details ui-card course-details-form"
                aria-labelledby="course-details-heading"
              >
                <div className="card-heading">
                  <h2 id="course-details-heading">{t('administration.courseDetails')}</h2>
                </div>
                <div className="admin-editor-grid">
                  <StringField
                    control={form.control}
                    name="title"
                    label={t('administration.courseTitle')}
                    maximum={200}
                    required
                  />
                  <StringField
                    control={form.control}
                    name="slug"
                    label={t('administration.slug')}
                    maximum={120}
                    required
                    slug
                    isDisabled={course.publishedAt !== null}
                    {...(course.publishedAt === null
                      ? {}
                      : { description: t('administration.slugLocked') })}
                  />
                  <StringField
                    control={form.control}
                    name="summary"
                    label={t('administration.summary')}
                    maximum={500}
                    required
                    multiline
                  />
                  <StringField
                    control={form.control}
                    name="description"
                    label={t('administration.description')}
                    maximum={20000}
                    required
                    multiline
                  />
                  <OwnerField form={form} actor={actor} options={ownerOptions} />
                </div>
              </section>
              <div className="course-side-panels">
                <section className="ui-card" aria-labelledby="course-lifecycle-heading">
                  <div className="card-heading">
                    <h2 id="course-lifecycle-heading" ref={lifecycleHeading} tabIndex={-1}>
                      {t('administration.courseStatus')}
                    </h2>
                  </div>
                  <p>{t('administration.statusHint')}</p>
                  {hasTranscriptNotice && (
                    <output className="admin-editor-message">
                      {t('administration.transcriptsPending')}
                    </output>
                  )}
                  <ConfirmActionDialog
                    trigger={
                      course.status === 'published' ? (
                        <Button type="button" variant="secondary" isDisabled={lifecycleDisabled}>
                          {transitionLabel}
                        </Button>
                      ) : null
                    }
                    triggerDisabled={lifecycleDisabled}
                    title={t('confirmAction.archiveCourse', { title: course.title })}
                    consequence={t('confirmAction.archiveCourseConsequence')}
                    confirmLabel={t('administration.archive')}
                    onConfirm={transition}
                    formatError={formatError}
                    fallbackFocus={lifecycleHeading}
                  />
                  {course.status !== 'published' && (
                    <Button
                      type="button"
                      variant="secondary"
                      ref={directTransitionButton}
                      isDisabled={!lifecyclePending && lifecycleFormDisabled}
                      {...(lifecyclePending ? { 'aria-disabled': true } : {})}
                      onPress={() => void transitionDirect()}
                    >
                      {transitionLabel}
                    </Button>
                  )}
                  {form.formState.isDirty && (
                    <p className="admin-price-note">{t('administration.saveBeforeStatusChange')}</p>
                  )}
                </section>
                <section className="ui-card" aria-labelledby="course-stats-heading">
                  <div className="card-heading">
                    <h2 id="course-stats-heading">{t('administration.miniStatsLabel')}</h2>
                  </div>
                  <div className="course-mini-stats">
                    <div>
                      <span>{t('administration.statLessons')}</span>
                      <strong>{lessonCount}</strong>
                    </div>
                    <div>
                      <span>{t('administration.students')}</span>
                      <strong>{course.studentCount}</strong>
                    </div>
                    <div>
                      <span>{t('administration.updated')}</span>
                      <strong>{course.updatedAt.slice(0, 10)}</strong>
                    </div>
                  </div>
                </section>
                {course.status === 'draft' && (
                  <section className="ui-card danger-panel" aria-labelledby="course-danger-heading">
                    <h2 id="course-danger-heading">{t('administration.deleteCourse')}</h2>
                    <p>{t('administration.dangerHint')}</p>
                    <Dialog
                      triggerLabel={t('administration.deleteCourse')}
                      trigger={
                        <Button
                          type="button"
                          variant="danger"
                          isDisabled={lifecyclePending || form.formState.isSubmitting}
                        >
                          {t('administration.deleteCourse')}
                        </Button>
                      }
                      title={t('administration.deleteCourse')}
                      closeLabel={t('common.cancel')}
                    >
                      {(close) => (
                        <Button
                          variant="danger"
                          onPress={() => {
                            void removeCourse();
                            close();
                          }}
                        >
                          {t('administration.confirmDeleteCourse')}
                        </Button>
                      )}
                    </Dialog>
                  </section>
                )}
              </div>
            </div>
          </Aria.TabPanel>
          <Aria.TabPanel id="lessons" shouldForceMount className="ui-tab-panel course-editor-panel">
            <div className="course-lessons-panel">
              {transcripts !== undefined && (
                <DocumentLibrary documents={transcripts.documents} actions={transcripts.library} />
              )}
              <ModuleFields
                courseId={course.id}
                transcriptKnowledge={transcriptKnowledge}
                form={form}
                savedLessonIds={savedLessonIds}
                video={video}
                drafts={drafts}
                transcripts={transcripts}
                languages={languages}
                onTranscriptKnown={onTranscriptKnown}
              />
            </div>
          </Aria.TabPanel>
          <div className="admin-editor-save" ref={saveBar}>
            <output aria-live="polite" aria-atomic="true">
              {form.formState.isDirty ? t('administration.unsavedChanges') : ''}
            </output>
            <Button type="submit" isDisabled={form.formState.isSubmitting || lifecyclePending}>
              {form.formState.isSubmitting ? t('administration.saving') : t('administration.save')}
            </Button>
          </div>
        </form>
        {onSetPrice !== undefined && (
          <div hidden={tab !== 'overview'}>
            <CoursePriceField
              key={course.price?.minor ?? 'free'}
              course={course}
              hasUnsavedChanges={form.formState.isDirty}
              isBusy={lifecyclePending || form.formState.isSubmitting}
              onSetPrice={setPrice}
            />
          </div>
        )}
        <Aria.TabPanel id="access" shouldForceMount className="ui-tab-panel course-editor-panel">
          {adminTools}
        </Aria.TabPanel>
      </Aria.Tabs>
    </article>
  );
}

function DraftOwnerField({
  form,
  actor,
  options,
}: {
  form: UseFormReturn<DraftFormValues>;
  actor: AuthenticatedUser;
  options: readonly InstructorOption[] | null;
}) {
  const { t } = useTranslation();
  const instructorId = form.watch('instructorId');
  if (actor.role !== 'admin' || options === null || options.length === 0)
    return (
      <div className="admin-readonly-field">
        <span>{t('administration.owner')}</span>
        <strong>{actor.displayName}</strong>
        {actor.role === 'admin' && <small>{t('administration.ownerPickerUnavailable')}</small>}
      </div>
    );
  return (
    <Select
      label={t('administration.owner')}
      options={options.map((option) => ({ id: option.id, label: option.displayName }))}
      selectedKey={instructorId}
      onSelectionChange={(key) => form.setValue('instructorId', String(key))}
      placeholder={t('ui.selectPlaceholder')}
    />
  );
}

export function CourseCreateDialog({
  actor,
  ownerOptions,
  onCreate,
  onSlugTaken,
  onAuthenticationRequired,
}: CourseCreateDialogProps) {
  const { t } = useTranslation();
  const [message, setMessage] = useState<string>();
  const [existingCourseId, setExistingCourseId] = useState<CourseTree['id']>();
  const form = useForm<DraftFormValues>({
    mode: 'onBlur',
    shouldFocusError: false,
    defaultValues: {
      slug: '',
      title: '',
      summary: '',
      description: '',
      instructorId: actor.id,
    },
  });

  async function create(values: DraftFormValues) {
    setMessage(undefined);
    setExistingCourseId(undefined);
    const fields = {
      slug: values.slug,
      title: values.title,
      summary: values.summary,
      description: values.description,
    };
    const draft =
      actor.role === 'admin' ? { ...fields, instructorId: values.instructorId } : fields;
    try {
      await onCreate(draft);
    } catch (error) {
      const code = errorCode(error);
      if (code === 'slug_taken') {
        setExistingCourseId(await onSlugTaken(values.slug));
        setMessage(t('administration.createConflict'));
      } else {
        setMessage(
          code === undefined ? t('administration.error.unavailable') : errorMessage(code, t),
        );
      }
      if (code === 'authentication_required') onAuthenticationRequired();
    }
  }

  return (
    <Dialog
      triggerLabel={t('administration.createCourse')}
      triggerVariant="primary"
      title={t('administration.createCourse')}
      closeLabel={t('common.close')}
    >
      {message && (
        <div className="admin-editor-message" role="alert">
          <p>{message}</p>
          {existingCourseId && (
            <Link href={`/admin/courses/${existingCourseId}`}>
              {t('administration.openExisting')}
            </Link>
          )}
        </div>
      )}
      <form
        className="admin-create-form"
        onSubmit={form.handleSubmit(create)}
        noValidate
        aria-busy={form.formState.isSubmitting}
      >
        <FormErrorSummary
          form={form}
          fields={courseTextFields.map((name) => ({ name, label: t(courseFieldLabels[name]) }))}
        />
        <StringField
          control={form.control}
          name="title"
          label={t('administration.courseTitle')}
          maximum={200}
          required
        />
        <StringField
          control={form.control}
          name="slug"
          label={t('administration.slug')}
          maximum={120}
          required
          slug
        />
        <StringField
          control={form.control}
          name="summary"
          label={t('administration.summary')}
          maximum={500}
          required
          multiline
        />
        <StringField
          control={form.control}
          name="description"
          label={t('administration.description')}
          maximum={20000}
          required
          multiline
        />
        <DraftOwnerField form={form} actor={actor} options={ownerOptions} />
        <Button type="submit" isDisabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? t('administration.creating') : t('administration.create')}
        </Button>
      </form>
    </Dialog>
  );
}

export function CourseEditorPending() {
  const { t } = useTranslation();
  return <Skeleton label={t('administration.loadingCourse')} lines={7} />;
}
