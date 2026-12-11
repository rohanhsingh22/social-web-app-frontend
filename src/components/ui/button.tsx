import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-outline)] disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_rgb(20_20_40_/_0.12)] hover:bg-brand-hover",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:opacity-90",
        outline:
          "border border-line-strong bg-surface text-ink hover:bg-surface-hover",
        secondary:
          "bg-secondary text-secondary-foreground shadow-sm hover:bg-surface-hover",
        ghost: "text-ink-muted hover:bg-surface-hover hover:text-ink",
        link: "text-brand-ink underline-offset-4 hover:underline",
        plain: "",
      },
      size: {
        default: "h-9 min-h-9 px-3 text-sm pointer-coarse:min-h-11",
        sm: "h-8 min-h-8 px-2.5 text-xs pointer-coarse:min-h-11",
        lg: "h-11 min-h-11 px-5 text-base",
        icon: "size-9 min-h-9 min-w-9 text-sm pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        none: "",
      },
    },
    compoundVariants: [
      {
        size: ["default", "sm", "lg", "icon"],
        className: "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold transition-colors motion-reduce:transition-none",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
