import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// The shadcn/ui Input Group pattern, using the album palette and native inputs.
export function InputGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="group"
      data-slot="input-group"
      className={cn("album-input-group", className)}
      {...props}
    />
  );
}

export function InputGroupAddon({
  className,
  ...props
}: ComponentProps<"span">) {
  return (
    <span
      data-slot="input-group-addon"
      className={cn("album-input-addon", className)}
      {...props}
    />
  );
}

export function InputGroupInput(props: ComponentProps<"input">) {
  return <input data-slot="input-group-control" {...props} />;
}
