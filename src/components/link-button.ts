import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Classes for a link that looks like a button. `cn` settles conflicts that `buttonVariants` alone leaves in. */
export const linkButton = (options?: Parameters<typeof buttonVariants>[0]) => cn(buttonVariants(options));
