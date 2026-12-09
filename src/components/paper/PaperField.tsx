import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

type Control =
  | ({ as?: "input" } & InputHTMLAttributes<HTMLInputElement>)
  | ({ as: "textarea" } & TextareaHTMLAttributes<HTMLTextAreaElement>)
  | ({ as: "select" } & SelectHTMLAttributes<HTMLSelectElement>);

type PaperFieldProps = Control & {
  label: ReactNode;
  /** 입력 아래 작은 안내. 오류가 있으면 오류만 보인다 */
  hint?: ReactNode;
  error?: ReactNode;
};

const CONTROL =
  "w-full rounded-paper-field border border-paper-line bg-paper-card px-3.5 py-2.5 text-[15px] leading-normal text-paper-ink placeholder:text-paper-faint focus:border-paper-ink focus:outline-none disabled:opacity-50 aria-invalid:border-error";

export default function PaperField({
  label,
  hint,
  error,
  className = "",
  ...control
}: PaperFieldProps) {
  const { as: Tag = "input", ...attributes } = control;
  const id = useId();
  const noteId = `${id}-note`;
  const note = error || hint;
  const shared = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": note ? noteId : undefined,
    className: `${CONTROL} ${className}`,
  };

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block font-paper-title text-sm font-semibold text-paper-soft"
      >
        {label}
        {attributes.required && <span className="ml-0.5 text-error">*</span>}
      </label>
      <Tag {...(attributes as InputHTMLAttributes<HTMLElement>)} {...shared} />
      {note && (
        <p
          id={noteId}
          role={error ? "alert" : undefined}
          className={`mt-1.5 text-[13px] leading-relaxed ${error ? "text-error" : "text-paper-soft"}`}
        >
          {note}
        </p>
      )}
    </div>
  );
}
