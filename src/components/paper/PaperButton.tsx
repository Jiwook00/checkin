import type { ButtonHTMLAttributes } from "react";
import {
  paperButtonClass,
  type PaperButtonSize,
  type PaperButtonVariant,
} from "./paper-button";

interface PaperButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: PaperButtonVariant;
  size?: PaperButtonSize;
}

export default function PaperButton({
  variant,
  size,
  className = "",
  type = "button",
  ...props
}: PaperButtonProps) {
  return (
    <button
      type={type}
      className={`${paperButtonClass(variant, size)} ${className}`}
      {...props}
    />
  );
}
