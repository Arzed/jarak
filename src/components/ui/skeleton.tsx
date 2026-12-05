import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "relative overflow-hidden rounded-md bg-muted after:pointer-events-none after:absolute after:inset-0 after:-translate-x-full after:animate-[skeleton-shimmer_1.5s_ease-in-out_infinite] after:bg-gradient-to-r after:from-transparent after:via-background/75 after:to-transparent dark:after:via-foreground/10 motion-reduce:animate-pulse motion-reduce:after:animate-none",
        className,
      )}
      {...props}
    />
  )
}

export { Skeleton }
