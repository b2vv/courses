import type { ReactNode, Ref } from 'react';
import * as Aria from 'react-aria-components';
import { useTranslation } from 'react-i18next';

type ButtonProps = Omit<Aria.ButtonProps, 'className'> & {
  variant?: 'primary' | 'secondary' | 'danger';
  ref?: Ref<HTMLButtonElement>;
  /** Optional modifier class appended to the base `ui-button ui-button--<variant>`. */
  className?: string;
};

export function Button({ variant = 'primary', className, ...props }: ButtonProps) {
  return (
    <Aria.Button
      {...props}
      className={`ui-button ui-button--${variant}${className ? ` ${className}` : ''}`}
    />
  );
}

export function Link(props: Aria.LinkProps) {
  return (
    <Aria.Link
      {...props}
      className={Aria.composeRenderProps(props.className, (name) => `ui-link ${name ?? ''}`)}
    />
  );
}

type FieldProps = Omit<Aria.TextFieldProps, 'children' | 'className'> & {
  label: string;
  description?: string;
  errorMessage?: string;
  placeholder?: string;
};

/**
 * The message for a failed constraint in the page's language (design-pass ACCT V6). Without it
 * React Aria shows the browser's own validation text, which follows the browser's language,
 * not the page's. An explicit `errorMessage` still wins.
 */
function useConstraintMessage(type: string | undefined) {
  const { t } = useTranslation();
  return ({ validationDetails, validationErrors }: Aria.ValidationResult) => {
    if (validationDetails.valueMissing) return t('ui.fieldRequired');
    if (validationDetails.typeMismatch)
      return t(type === 'email' ? 'ui.fieldEmail' : 'ui.fieldInvalid');
    if (validationDetails.tooLong || validationDetails.tooShort) return t('ui.fieldLength');
    // A `validate` function or form-level errors already speak the page's language.
    if (validationDetails.customError && validationErrors.length > 0)
      return validationErrors.join(' ');
    return t('ui.fieldInvalid');
  };
}

function FieldHelp({
  description,
  errorMessage,
}: {
  description: string | undefined;
  errorMessage: string | ((validation: Aria.ValidationResult) => string) | undefined;
}) {
  return (
    <>
      {description && (
        <Aria.Text slot="description" className="ui-description">
          {description}
        </Aria.Text>
      )}
      <Aria.FieldError className="ui-field-error">{errorMessage}</Aria.FieldError>
    </>
  );
}

export function TextField({
  label,
  description,
  errorMessage,
  placeholder,
  ref,
  ...props
}: FieldProps & { ref?: Ref<HTMLInputElement> }) {
  const constraintMessage = useConstraintMessage(props.type);
  return (
    <Aria.TextField {...props} className="ui-field">
      <Aria.Label>{label}</Aria.Label>
      <Aria.Input
        ref={ref}
        {...(placeholder === undefined ? {} : { placeholder })}
        className="ui-input"
      />
      <FieldHelp description={description} errorMessage={errorMessage ?? constraintMessage} />
    </Aria.TextField>
  );
}

export function TextArea({
  label,
  description,
  errorMessage,
  placeholder,
  ref,
  ...props
}: FieldProps & { ref?: Ref<HTMLTextAreaElement> }) {
  const constraintMessage = useConstraintMessage(props.type);
  return (
    <Aria.TextField {...props} className="ui-field">
      <Aria.Label>{label}</Aria.Label>
      <Aria.TextArea ref={ref} placeholder={placeholder} className="ui-input ui-textarea" />
      <FieldHelp description={description} errorMessage={errorMessage ?? constraintMessage} />
    </Aria.TextField>
  );
}

export function RadioGroup({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  options: readonly ChoiceOption[];
}) {
  return (
    <Aria.RadioGroup
      aria-label={label}
      value={value ?? null}
      onChange={onChange}
      className="ui-radio-group"
    >
      {options.map((option) => (
        // Same primitive as Checkbox: .ui-choice carries the 44px target, focus ring and disabled state; the
        // label box is the click target (an unstyled label let the group intercept pointer events).
        <Aria.Radio key={option.id} value={option.id} className="ui-choice ui-radio">
          <span className="ui-radio-mark" aria-hidden="true" />
          <span>{option.label}</span>
        </Aria.Radio>
      ))}
    </Aria.RadioGroup>
  );
}

export type ChoiceOption = { id: string; label: string };

export type SegmentedOption = ChoiceOption & { isDisabled?: boolean; icon?: ReactNode };

type SegmentedControlProps = Omit<
  Aria.ToggleButtonGroupProps,
  'children' | 'className' | 'selectionMode'
> & {
  label: string;
  options: readonly SegmentedOption[];
};

export function SegmentedControl({
  label,
  options,
  disallowEmptySelection = true,
  ...props
}: SegmentedControlProps) {
  return (
    <Aria.ToggleButtonGroup
      {...props}
      aria-label={label}
      selectionMode="single"
      disallowEmptySelection={disallowEmptySelection}
      className="ui-segmented"
    >
      {options.map((option) => (
        <Aria.ToggleButton
          key={option.id}
          id={option.id}
          isDisabled={option.isDisabled ?? false}
          className="ui-segment"
        >
          {option.icon}
          {option.label}
        </Aria.ToggleButton>
      ))}
    </Aria.ToggleButtonGroup>
  );
}

type SelectProps = Omit<Aria.SelectProps<ChoiceOption>, 'children' | 'className'> & {
  label: string;
  options: readonly ChoiceOption[];
  description?: string;
  errorMessage?: string;
};

export function Select({ label, options, description, errorMessage, ...props }: SelectProps) {
  return (
    <Aria.Select
      {...props}
      placeholder={props.placeholder ?? 'Оберіть варіант'}
      className="ui-field"
    >
      <Aria.Label>{label}</Aria.Label>
      <Aria.Button className="ui-input ui-select-button">
        <Aria.SelectValue />
        <span aria-hidden="true">⌄</span>
      </Aria.Button>
      <FieldHelp description={description} errorMessage={errorMessage} />
      <Aria.Popover className="ui-popover ui-popover-list">
        <Aria.ListBox items={options} className="ui-listbox">
          {(item) => (
            <Aria.ListBoxItem id={item.id} textValue={item.label} className="ui-option">
              {item.label}
            </Aria.ListBoxItem>
          )}
        </Aria.ListBox>
      </Aria.Popover>
    </Aria.Select>
  );
}

type ComboBoxProps = Omit<
  Aria.ComboBoxProps<ChoiceOption>,
  'children' | 'className' | 'items' | 'defaultItems'
> & {
  label: string;
  options: readonly ChoiceOption[];
  description?: string;
  errorMessage?: string;
  /**
   * 'server': the options are already the server's answer to the typed text, and may arrive
   * after typing started — so they are passed as controlled items and the list may open empty.
   */
  filtering?: 'client' | 'server';
  loadingLabel?: string;
  isLoading?: boolean;
};

export function ComboBox({
  label,
  options,
  description,
  errorMessage,
  loadingLabel,
  isLoading = false,
  filtering = 'client',
  ...props
}: ComboBoxProps) {
  const collection =
    filtering === 'server'
      ? { items: options, allowsEmptyCollection: true }
      : { defaultItems: options };
  return (
    <Aria.ComboBox {...props} {...collection} className="ui-field">
      <Aria.Label>{label}</Aria.Label>
      <div className="ui-combobox-input">
        <Aria.Input className="ui-input" />
        <Aria.Button className="ui-button ui-button--secondary" aria-label="Показати варіанти">
          ⌄
        </Aria.Button>
      </div>
      <FieldHelp description={description} errorMessage={errorMessage} />
      <Aria.Popover className="ui-popover ui-popover-list">
        <Aria.ListBox<ChoiceOption>
          className="ui-listbox"
          renderEmptyState={() =>
            isLoading && loadingLabel ? loadingLabel : 'Немає відповідних варіантів'
          }
        >
          {(item) => (
            <Aria.ListBoxItem id={item.id} textValue={item.label} className="ui-option">
              {item.label}
            </Aria.ListBoxItem>
          )}
        </Aria.ListBox>
      </Aria.Popover>
    </Aria.ComboBox>
  );
}

type CheckboxProps = Omit<Aria.CheckboxProps, 'children' | 'className'> & { children: ReactNode };

export function Checkbox({ children, ...props }: CheckboxProps) {
  return (
    <Aria.Checkbox {...props} className="ui-choice">
      <span className="ui-checkbox-mark" aria-hidden="true">
        ✓
      </span>
      <span>{children}</span>
    </Aria.Checkbox>
  );
}

type SwitchProps = Omit<Aria.SwitchProps, 'children' | 'className'> & { children: ReactNode };

export function Switch({ children, ...props }: SwitchProps) {
  return (
    <Aria.Switch {...props} className="ui-choice">
      <span className="ui-switch-track" aria-hidden="true">
        <span />
      </span>
      <span>{children}</span>
    </Aria.Switch>
  );
}

type FileUploadProps = Omit<Aria.FileTriggerProps, 'children'> & {
  label: string;
  isDisabled?: boolean;
  onDrop?: (file: File) => void;
  dropLabel?: string;
};

export function FileUpload({ label, isDisabled, onDrop, dropLabel, ...props }: FileUploadProps) {
  const trigger = (
    <Aria.FileTrigger {...props}>
      <Button type="button" variant="secondary" isDisabled={isDisabled ?? false}>
        {label}
      </Button>
    </Aria.FileTrigger>
  );
  if (onDrop === undefined) return trigger;

  return (
    <Aria.DropZone
      className="ui-dropzone"
      isDisabled={isDisabled ?? false}
      onDrop={async (event) => {
        const item = event.items
          .filter(Aria.isFileDropItem)
          .find((item) => ['image/jpeg', 'image/png', 'image/webp'].includes(item.type));
        if (item !== undefined) onDrop(await item.getFile());
      }}
    >
      <Aria.Text slot="label">{dropLabel}</Aria.Text>
      {trigger}
    </Aria.DropZone>
  );
}
