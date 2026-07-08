import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import {
  demoQuickstart,
  getQuickstartNextHref,
  getQuickstartStep,
  type DemoQuickstartStepId,
} from "@/domains/demo/quickstart";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type QuickstartGuideProps = {
  currentStepId: DemoQuickstartStepId;
  className?: string;
  compact?: boolean;
  nextHref?: string;
  nextLabel?: string;
};

export function QuickstartGuide({
  currentStepId,
  className,
  compact = false,
  nextHref,
  nextLabel,
}: QuickstartGuideProps) {
  const currentIndex = demoQuickstart.steps.findIndex((step) => step.id === currentStepId);
  const activeIndex = currentIndex >= 0 ? currentIndex : 0;
  const currentStep = getQuickstartStep(currentStepId);
  const nextStep = demoQuickstart.steps[activeIndex + 1];
  const progress = ((activeIndex + 1) / demoQuickstart.steps.length) * 100;
  const resolvedNextHref = nextHref ?? getQuickstartNextHref(currentStep.id);
  const resolvedNextLabel = nextLabel ?? currentStep.primaryCta;
  const useNativeNavigation = currentStep.id === "report";
  const ctaClassName = buttonVariants({
    variant: "mono",
    className: "h-11 shrink-0 rounded-lg px-4 text-sm",
  });

  return (
    <>
      <section
        data-testid="quickstart-guide"
        className={cn(
          "overflow-hidden rounded-lg border border-hairline bg-card",
          className
        )}
      >
        <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-6 items-center rounded-full border border-hairline bg-muted px-2.5 text-[11px] font-bold text-primary">
                第 {activeIndex + 1} / {demoQuickstart.steps.length} 步
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                {currentStep.title}
              </span>
            </div>
            <p className="max-w-3xl text-sm font-semibold leading-6 text-foreground">
              {currentStep.focus}
            </p>
            {compact && (
              <p className="max-w-3xl text-xs font-medium leading-5 text-muted-foreground">
                {currentStep.bodyCopy}
              </p>
            )}
          </div>

        </div>

        <div className="h-1.5 bg-muted">
          <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
        </div>

        <div className="flex flex-col gap-2 border-t border-hairline px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="font-semibold text-muted-foreground">
            產出：{currentStep.completedOutput}
          </p>
          <p className="font-medium text-muted-foreground">
            {nextStep ? `下一步前往「${nextStep.title}」` : "完成後回到總覽"}
          </p>
        </div>

        {!compact && (
          <div className="overflow-x-auto border-t border-hairline px-4 py-3 sm:px-5">
            <ol className="flex min-w-max gap-2">
              {demoQuickstart.steps.map((step, index) => {
                const isActive = step.id === currentStepId;
                const isDone = index < activeIndex;

                return (
                  <li
                    key={step.id}
                    className={cn(
                      "flex items-center gap-2 rounded-full border px-3 py-2",
                      isActive
                        ? "border-primary/30 bg-muted"
                        : "border-hairline bg-card"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black",
                          isDone
                            ? "bg-muted text-primary"
                            : isActive
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                        )}
                      >
                        {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : step.order}
                      </span>
                    </div>
                    <p className="whitespace-nowrap text-xs font-bold text-foreground">{step.title}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </section>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-card/95 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:static lg:inset-auto lg:border-0 lg:bg-transparent lg:px-0 lg:pb-0 lg:pt-3 lg:backdrop-blur-0">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-black tracking-wide text-primary">
              快速導覽
            </p>
            <p className="truncate text-sm font-bold text-foreground">{currentStep.title}</p>
          </div>
          {useNativeNavigation ? (
            <form action="/dashboard" method="get" className="contents">
              <input type="hidden" name="demo" value="completed" />
              <button data-testid="quickstart-primary-cta" type="submit" className={ctaClassName}>
                {resolvedNextLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <Link data-testid="quickstart-primary-cta" href={resolvedNextHref} className={ctaClassName}>
              {resolvedNextLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
