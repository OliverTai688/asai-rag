"use client";

import { Info, MessageCircle, UserRound } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * Presentational, no-provider stage graph for the Route B theater rehearsal page.
 *
 * The Route B handoff relationship contract (`TheaterRouteBRelation`) only carries a
 * descriptive `summary` — it has no source/target character ids — so we deliberately do
 * NOT invent edges between arbitrary people. Instead we render a deterministic "stage"
 * layout: the focus client sits at the centre and the supporting NPCs orbit around them,
 * with hairline connector lines back to the focus. Clicking a person switches the advisor
 * composer to a private lane. This component renders nothing that calls a provider, writes
 * a CRM fact, or persists state.
 */
export type RouteBStageGraphCharacter = {
  /** Route B logical character id (stable across session re-creation). */
  id: string;
  displayName: string;
  roleLabel: string;
  isFocus: boolean;
  knownCount: number;
  inferenceCount: number;
  unknownCount: number;
  statePatchCount: number;
  isLatestSpeaker: boolean;
  isLatestAddressee: boolean;
};

type PositionedCharacter = RouteBStageGraphCharacter & {
  /** Percentage coordinates inside the graph canvas (0–100). */
  leftPct: number;
  topPct: number;
  isCenter: boolean;
};

function positionCharacters(
  characters: RouteBStageGraphCharacter[],
): PositionedCharacter[] {
  if (characters.length === 0) return [];

  const centerIndex = Math.max(
    0,
    characters.findIndex((character) => character.isFocus),
  );
  const center = characters[centerIndex];
  const peripheral = characters.filter((_, index) => index !== centerIndex);

  const radius = 34;
  const positioned: PositionedCharacter[] = [
    { ...center, leftPct: 50, topPct: 50, isCenter: true },
  ];

  peripheral.forEach((character, index) => {
    // Single peripheral node reads better placed to the side than directly above.
    const angle =
      peripheral.length === 1
        ? 0
        : (-90 + (index * 360) / peripheral.length) * (Math.PI / 180);
    positioned.push({
      ...character,
      leftPct: 50 + radius * Math.cos(angle),
      topPct: 50 + radius * Math.sin(angle),
      isCenter: false,
    });
  });

  return positioned;
}

function StageNode({
  character,
  isSelected,
  onSelect,
}: {
  character: RouteBStageGraphCharacter;
  isSelected: boolean;
  onSelect: (id: string) => void;
}) {
  const statusText = [
    character.isLatestSpeaker ? "最新發話" : null,
    character.isLatestAddressee ? "最新點名" : null,
    character.isFocus ? "焦點" : "NPC",
  ]
    .filter(Boolean)
    .join(" / ");

  return (
    <div
      data-route-b-stage-person={character.id}
      data-route-b-stage-person-card-free="true"
      data-route-b-fact-count={character.knownCount}
      data-route-b-inference-count={character.inferenceCount}
      data-route-b-unknown-count={character.unknownCount}
      data-route-b-state-patch-count={character.statePatchCount}
      data-route-b-stage-person-metrics-mode="popover"
      className={cn(
        "group flex w-full items-center gap-2 border-y border-hairline bg-background/95 px-2 py-2 text-left transition-colors",
        isSelected && "border-ink bg-background",
        character.isFocus && "ring-1 ring-ink/10",
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(character.id)}
        aria-label={`與 ${character.displayName} 私聊`}
        aria-pressed={isSelected}
        data-route-b-private-chat-target={character.id}
        className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground",
            isSelected && "border-ink text-ink",
          )}
          aria-hidden="true"
        >
          {isSelected ? <MessageCircle className="h-3.5 w-3.5" /> : <UserRound className="h-3.5 w-3.5" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">
            {character.displayName}
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
            {character.roleLabel}
          </span>
        </span>
      </button>

      <Popover>
        <PopoverTrigger
          type="button"
          aria-label={`${character.displayName} 舞台資料`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          data-route-b-stage-person-detail-trigger="true"
        >
          <Info className="h-3.5 w-3.5" />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-72 max-w-[calc(100vw-2rem)] rounded-none border border-hairline bg-popover p-3 shadow-none ring-0 [animation:none]"
          data-route-b-stage-person-detail-popover="true"
          data-route-b-stage-person-detail-popover-card-free="true"
        >
          <div className="space-y-3" data-route-b-stage-person-detail-compact="true">
            <div className="flex items-start gap-2">
              <span
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-background text-muted-foreground"
                aria-hidden="true"
              >
                <UserRound className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Stage Person</p>
                <h4 className="mt-1 truncate text-sm font-semibold text-ink">{character.displayName}</h4>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {character.roleLabel} · {statusText}
                </p>
              </div>
            </div>
            <div
              className="grid grid-cols-4 gap-0 border-y border-hairline text-center text-[10px] text-muted-foreground tabular-nums"
              aria-label={`${character.displayName} compact stage metrics`}
              data-route-b-stage-person-detail-rail="true"
            >
              <span className="border-r border-hairline px-2 py-2">
                <span className="block font-mono text-sm font-semibold text-ink">{character.knownCount}</span>
                已知
              </span>
              <span className="border-r border-hairline px-2 py-2">
                <span className="block font-mono text-sm font-semibold text-ink">{character.inferenceCount}</span>
                推論
              </span>
              <span className="border-r border-hairline px-2 py-2">
                <span className="block font-mono text-sm font-semibold text-ink">{character.unknownCount}</span>
                未知
              </span>
              <span className="px-2 py-2">
                <span className="block font-mono text-sm font-semibold text-ink">{character.statePatchCount}</span>
                狀態
              </span>
            </div>
            <p className="border-y border-hairline py-2 text-[11px] leading-5 text-muted-foreground" data-route-b-stage-person-detail-boundary="true">
              不呼叫 provider · 不寫 CRM 既成事實 · 僅切換私聊範圍。
            </p>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function RouteBStageGraph({
  characters,
  focusCharacterId,
  onSelect,
}: {
  characters: RouteBStageGraphCharacter[];
  focusCharacterId: string | null;
  onSelect: (id: string) => void;
}) {
  if (characters.length === 0) {
    return (
      <div
        className="border-y border-hairline bg-background py-6 text-center text-sm leading-6 text-muted-foreground"
        data-route-b-stage-graph-card-free="true"
      >
        交接包尚未包含可演練的人物；先完成劇場建場，焦點客戶與 NPC 會出現在舞台上。
      </div>
    );
  }

  const positioned = positionCharacters(characters);
  const center = positioned.find((node) => node.isCenter) ?? positioned[0];
  const peripheral = positioned.filter((node) => !node.isCenter);

  return (
    <div
      className="space-y-3"
      data-route-b-stage-graph="relationship-map"
      data-route-b-stage-graph-card-free="true"
      data-provider-call-attempted="false"
      data-ai-usage-log-written="false"
      data-writes-confirmed-crm-fact="false"
    >
      {/* Visual stage graph — desktop / tablet only, to guarantee no mobile overflow. */}
      <div
        className="relative hidden aspect-[4/3] w-full overflow-hidden border-y border-hairline bg-background md:block"
        role="group"
        aria-label="客戶關係舞台地圖"
        data-route-b-stage-map="desktop"
        data-route-b-stage-map-card-free="true"
      >
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full text-hairline"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {peripheral.map((node) => (
            <line
              key={`stage-edge-${node.id}`}
              x1={center.leftPct}
              y1={center.topPct}
              x2={node.leftPct}
              y2={node.topPct}
              stroke="currentColor"
              strokeWidth={0.4}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>

        {positioned.map((node) => (
          <div
            key={`stage-node-${node.id}`}
            className="absolute w-[clamp(180px,26%,240px)] -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${node.leftPct}%`, top: `${node.topPct}%` }}
          >
            <StageNode
              character={node}
              isSelected={focusCharacterId === node.id}
              onSelect={onSelect}
            />
          </div>
        ))}
      </div>

      {/* Stacked fallback — always available, primary layout on mobile. */}
      <div
        className="flex flex-col gap-2 border-y border-hairline bg-background py-2 md:hidden"
        data-route-b-stage-map="mobile-stack"
        data-route-b-stage-map-card-free="true"
      >
        {characters.map((character) => (
          <StageNode
            key={`stage-stack-${character.id}`}
            character={character}
            isSelected={focusCharacterId === character.id}
            onSelect={onSelect}
          />
        ))}
      </div>

      <p className="text-[11px] leading-5 text-muted-foreground">
        點選任一人物即可把發話範圍切到私聊；焦點客戶置中，NPC 環繞並以髮絲線連回焦點。此地圖只呈現交接包證據，不呼叫 AI、不寫回 CRM 既成事實。
      </p>
    </div>
  );
}
