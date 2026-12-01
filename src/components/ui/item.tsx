import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

// Adapted from the shadcn/ui Item registry. Slots use phrasing content so an
// entire place row can be a native button.
export function Item({
  asChild = false,
  className,
  ...props
}: ComponentProps<"div"> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "div";
  return (
    <Component
      data-slot="item"
      className={cn("album-item", className)}
      {...props}
    />
  );
}

export function ItemMedia({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="item-media"
      className={cn("album-item-media", className)}
      {...props}
    />
  );
}

export function ItemContent({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="item-content"
      className={cn("album-item-content", className)}
      {...props}
    />
  );
}
