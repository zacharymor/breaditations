"use client";

import { useState, useTransition } from "react";
import {
  addQuote,
  approveAndPost,
  approveInX,
  breadifyAgain,
  confirmPosted,
  discardDraft,
  findTrending,
  saveDraft,
  type ActionResult,
} from "@/app/admin/quotes/actions";
import { composeUrl, parsePostId, postUrl, X_MAX_LENGTH, xLength } from "@/lib/x-text";
import type { DraftKind, Quote, QuoteDraft } from "@/types";

const primary =
  "rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50";
const secondary =
  "rounded-lg border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50";
const field =
  "w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100 disabled:opacity-60";

function useAction() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>({});
  const run = (action: () => Promise<ActionResult>, onSuccess?: () => void) =>
    startTransition(async () => {
      setResult({});
      try {
        const next = await action();
        setResult(next);
        if (!next.error) onSuccess?.();
      } catch {
        setResult({ error: "The request failed. Reload before trying again." });
      }
    });
  return { pending, result, run };
}

function Status({ result }: { result: ActionResult }) {
  return (
    <p
      role="status"
      className={`text-sm ${result.error ? "text-red-500" : "text-zinc-500"}`}
    >
      {result.error ?? result.message}
    </p>
  );
}

export function QuoteDesk({ quotes }: { quotes: Quote[] }) {
  const { pending, result, run } = useAction();
  const [text, setText] = useState("");
  const [source, setSource] = useState("");

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div>
          <button className={primary} disabled={pending} onClick={() => run(findTrending)}>
            {pending ? "Working…" : "Find trending quotes"}
          </button>
          <p className="text-xs text-zinc-500 mt-2">
            Reads up to 20 popular posts from X (about $0.10) and breadifies any new quotes.
          </p>
        </div>
        <details>
          <summary className="text-sm cursor-pointer">Add a quote yourself</summary>
          <form
            className="flex flex-col gap-3 mt-3"
            onSubmit={(event) => {
              event.preventDefault();
              run(
                () => addQuote(text, source),
                () => {
                  setText("");
                  setSource("");
                }
              );
            }}
          >
            <textarea
              aria-label="Quote"
              placeholder="Quote"
              required
              rows={3}
              className={field}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <input
              aria-label="Source"
              placeholder="Source, such as Meditations 5.20 (optional)"
              className={field}
              value={source}
              onChange={(event) => setSource(event.target.value)}
            />
            <button className={`${secondary} self-start`} disabled={pending}>
              Add and breadify
            </button>
          </form>
        </details>
        <Status result={result} />
      </section>

      {quotes.length === 0 ? (
        <p className="text-zinc-500">No quotes yet.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {quotes.map((quote) => (
            <QuoteItem key={quote.id} quote={quote} />
          ))}
        </ul>
      )}
    </div>
  );
}

function QuoteItem({ quote }: { quote: Quote }) {
  const { pending, result, run } = useAction();
  const drafts = quote.quote_drafts.filter((draft) => draft.status !== "discarded");

  return (
    <li className="py-6 flex flex-col gap-4">
      <div>
        <blockquote className="leading-relaxed">“{quote.text}”</blockquote>
        <p className="text-xs text-zinc-500 mt-1">
          Marcus Aurelius{quote.source && `, ${quote.source}`}
          {quote.attribution === "doubtful" && (
            <span className="text-amber-600 dark:text-amber-400"> · may be misattributed</span>
          )}
          {quote.trending_post_id && (
            <>
              {" · "}
              <a
                className="underline"
                href={postUrl(quote.trending_post_id)}
                target="_blank"
                rel="noopener noreferrer"
              >
                seen on X, {(quote.trending_likes ?? 0).toLocaleString("en-US")} likes
              </a>
            </>
          )}
        </p>
      </div>
      {drafts.map((draft) => (
        <DraftItem key={draft.id} draft={draft} suggestedTarget={quote.trending_post_id} />
      ))}
      <div className="flex items-center gap-3">
        <button
          className={secondary}
          disabled={pending}
          onClick={() => run(() => breadifyAgain(quote.id))}
        >
          {pending ? "Breadifying…" : drafts.length ? "Breadify again" : "Breadify"}
        </button>
        <Status result={result} />
      </div>
    </li>
  );
}

function DraftItem({
  draft,
  suggestedTarget,
}: {
  draft: QuoteDraft;
  suggestedTarget: string | null;
}) {
  const { pending, result, run } = useAction();
  const [text, setText] = useState(draft.text);
  const [kind, setKind] = useState<DraftKind>(draft.kind);
  const [target, setTarget] = useState(() => {
    const id = draft.target_post_id ?? suggestedTarget;
    return id ? postUrl(id) : "";
  });

  const box = "rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col gap-3";

  if (draft.status === "posted") {
    return (
      <div className={box}>
        <p className="whitespace-pre-line">{draft.text}</p>
        <p className="text-xs text-green-700 dark:text-green-400">
          Posted{draft.kind === "reply" ? " as a reply" : draft.kind === "quote" ? " as a quote-post" : ""}
          {draft.x_post_id && (
            <>
              {" · "}
              <a className="underline" href={postUrl(draft.x_post_id)} target="_blank" rel="noopener noreferrer">
                View on X
              </a>
            </>
          )}
        </p>
      </div>
    );
  }

  if (draft.status === "posting") {
    return (
      <div className={box}>
        <p className="whitespace-pre-line">{draft.text}</p>
        <p className="text-sm">Did this go out on X?</p>
        <div className="flex flex-wrap gap-3">
          <button className={primary} disabled={pending} onClick={() => run(() => confirmPosted(draft.id, true))}>
            Yes, it&apos;s posted
          </button>
          <button className={secondary} disabled={pending} onClick={() => run(() => confirmPosted(draft.id, false))}>
            No, back to draft
          </button>
          {draft.kind !== "post" && draft.target_post_id && (
            <a
              className={secondary}
              href={composeUrl(draft.kind, draft.text, draft.target_post_id)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open in X again
            </a>
          )}
        </div>
        <Status result={result} />
      </div>
    );
  }

  const length = xLength(text.trim());
  const targetId = parsePostId(target);
  const ready = !pending && length > 0 && length <= X_MAX_LENGTH;

  return (
    <div className={box}>
      <textarea
        aria-label="Bread version"
        rows={5}
        className={field}
        value={text}
        disabled={pending}
        onChange={(event) => setText(event.target.value)}
      />
      <p className={`text-xs ${length > X_MAX_LENGTH ? "text-red-500" : "text-zinc-500"}`}>
        {length} / {X_MAX_LENGTH}
      </p>
      <fieldset className="flex flex-wrap gap-4 text-sm" disabled={pending}>
        <legend className="sr-only">Post as</legend>
        {(
          [
            ["post", "Own post"],
            ["reply", "Reply"],
            ["quote", "Quote-post (repost with comment)"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name={`kind-${draft.id}`}
              checked={kind === value}
              onChange={() => setKind(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      {kind !== "post" && (
        <div>
          <input
            aria-label="Link to the post on X"
            placeholder="https://x.com/…/status/…"
            className={field}
            value={target}
            onChange={(event) => setTarget(event.target.value)}
          />
          <p className="text-xs text-zinc-500 mt-1">
            X doesn&apos;t let apps send these, so this opens X with everything filled in and you press Post.
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {kind === "post" ? (
          <button className={primary} disabled={!ready} onClick={() => run(() => approveAndPost(draft.id, text))}>
            {pending ? "Working…" : "Approve and post"}
          </button>
        ) : (
          <button
            className={primary}
            disabled={!ready || !targetId}
            onClick={() => {
              if (!targetId) return;
              // Open during the click, or the browser blocks the window.
              window.open(composeUrl(kind, text.trim(), targetId), "_blank", "noopener");
              run(() => approveInX(draft.id, text, kind, target));
            }}
          >
            Approve and open in X
          </button>
        )}
        <button
          className={secondary}
          disabled={pending || text.trim() === draft.text}
          onClick={() => run(() => saveDraft(draft.id, text))}
        >
          Save
        </button>
        <button className={secondary} disabled={pending} onClick={() => run(() => discardDraft(draft.id))}>
          Discard
        </button>
      </div>
      <Status result={result} />
    </div>
  );
}
