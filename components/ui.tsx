import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type NativeButtonProps = ComponentPropsWithoutRef<"button">;
type LinkButtonProps = ComponentPropsWithoutRef<typeof Link> & { href: string };

export function Button(props: NativeButtonProps | LinkButtonProps) {
  if ("href" in props) {
    const { className = "", ...linkProps } = props;
    return <Link {...linkProps} className={`button ${className}`} />;
  }

  const { className = "", type = "button", ...buttonProps } = props;
  return <button {...buttonProps} type={type} className={`button ${className}`} />;
}

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}

type IconButtonProps = Omit<NativeButtonProps, "aria-label" | "children"> & {
  label: string;
  children: ReactNode;
};

export function IconButton({ label, children, className = "", ...props }: IconButtonProps) {
  return (
    <Button {...props} className={`icon-button ${className}`}>
      <span aria-hidden="true">{children}</span>
      <VisuallyHidden>{label}</VisuallyHidden>
    </Button>
  );
}

type SectionContainerProps = ComponentPropsWithoutRef<"section"> & {
  as?: "main" | "section";
};

export function SectionContainer({
  as: Element = "section",
  className = "",
  ...props
}: SectionContainerProps) {
  return <Element {...props} className={`section-container ${className}`} />;
}
