import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { carryEmailToLogin } from "./carried-email";

/** 不用再填了、直接登入就好時的說明。按「登入」會把剛打的信箱帶過去。 */
export function LoginNotice({ reason, email }: { reason: string; email: string }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 border-l-2 border-primary pl-3 text-sm leading-6 text-ink">
      <span>
        {reason}，<span className="inline-block">請直接登入。</span>
      </span>
      <Link
        href="/login"
        onNavigate={() => carryEmailToLogin(email)}
        className={cn(buttonVariants({ variant: "monoOutline" }))}
      >
        登入
      </Link>
    </div>
  );
}
