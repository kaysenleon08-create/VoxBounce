import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto w-full px-4 pb-6 pt-3 text-center text-xs text-muted-foreground">
      © 2026 VoxBounce. All rights reserved.{" "}
      <Link href="/privacy" className="text-muted-foreground hover:text-foreground underline underline-offset-2">
        Privacy Policy
      </Link>
    </footer>
  );
}

