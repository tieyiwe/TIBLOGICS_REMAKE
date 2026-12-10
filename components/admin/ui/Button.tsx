import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "accent";
export type ButtonSize = "sm" | "md";

// primary: deep ink (the site's main button). accent: the orange, for the one
// action a screen exists for. secondary: white with a hairline. ghost: text.
const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--a-ink)] text-white hover:bg-[var(--a-navy)] border border-transparent shadow-[0_1px_2px_rgba(11,23,38,.12),inset_0_1px_0_rgba(255,255,255,.06)]",
  accent:
    "bg-[var(--a-orange-text)] text-white hover:bg-[#93460F] border border-transparent shadow-[0_1px_2px_rgba(11,23,38,.12)]",
  secondary:
    "bg-[var(--a-surface)] text-[var(--a-ink)] border border-[var(--a-border-strong)] hover:border-[var(--a-ink-3)]/40 hover:bg-[var(--a-surface-2)] shadow-[0_1px_1px_rgba(11,23,38,.04)]",
  ghost: "bg-transparent text-[var(--a-ink-2)] border border-transparent hover:bg-[var(--a-surface-2)] hover:text-[var(--a-ink)]",
  danger: "bg-[var(--a-danger)] text-white border border-transparent hover:bg-[#912018]",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "h-10 sm:h-8 px-3 text-[13px] gap-1.5",
  md: "h-10 sm:h-9 px-4 text-[13.5px] gap-2",
};

export function buttonClasses(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-[var(--a-radius-control)] font-dm font-semibold",
    "transition-[background-color,border-color,color,box-shadow] duration-150 active:translate-y-px disabled:opacity-60 disabled:pointer-events-none select-none",
    VARIANT[variant],
    SIZE[size],
    className,
  );
}

type Common = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** A lucide icon component (or any element type taking `size`). */
  icon?: ElementType;
  iconRight?: ElementType;
  loading?: boolean;
  className?: string;
  children?: ReactNode;
};

export type ButtonProps = Common &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
    href?: string;
    /** For href buttons: open in a new tab. */
    external?: boolean;
  };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({
  variant = "secondary",
  size = "md",
  icon: Icon,
  iconRight: IconRight,
  loading,
  className,
  children,
  href,
  external,
  type,
  disabled,
  ...rest
}, ref) {
  const iconSize = size === "sm" ? 14 : 16;
  const content = (
    <>
      {loading ? (
        <LoaderCircle size={iconSize} className="animate-spin" aria-hidden />
      ) : Icon ? (
        <Icon size={iconSize} aria-hidden />
      ) : null}
      {children}
      {IconRight && !loading ? <IconRight size={iconSize} aria-hidden /> : null}
    </>
  );
  const cls = buttonClasses(variant, size, className);
  if (href && !disabled) {
    return (
      <Link
        href={href}
        className={cls}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        aria-label={rest["aria-label"]}
        title={rest.title}
      >
        {content}
      </Link>
    );
  }
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      className={cls}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {content}
    </button>
  );
});

/** Square icon-only button; always pass an aria-label. */
export function IconButton({
  icon: Icon,
  className,
  size = "md",
  variant = "ghost",
  ...rest
}: Omit<ButtonProps, "children" | "icon"> & { icon: ElementType; "aria-label": string }) {
  return (
    <Button
      {...rest}
      variant={variant}
      size={size}
      className={cn(size === "sm" ? "w-10 px-0 sm:w-8" : "w-10 px-0 sm:w-9", className)}
      icon={Icon}
    />
  );
}
