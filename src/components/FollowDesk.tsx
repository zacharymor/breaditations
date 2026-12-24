"use client";

import { findPeople, setFollowStatus } from "@/app/admin/follow/actions";
import { primary, secondary, Status, useAction } from "@/components/admin-ui";
import { FOLLOW_TOPICS, followUrl, type FollowTopic } from "@/lib/follow-topics";
import type { FollowSuggestion } from "@/types";

const topics = Object.keys(FOLLOW_TOPICS) as FollowTopic[];

export function FollowDesk({ people }: { people: FollowSuggestion[] }) {
  const { pending, result, run } = useAction();
  const followed = people.filter((person) => person.status === "followed");

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-3">
          {topics.map((topic) => (
            <button
              key={topic}
              className={primary}
              disabled={pending}
              onClick={() => run(() => findPeople(topic))}
            >
              {pending ? "Working…" : FOLLOW_TOPICS[topic].button}
            </button>
          ))}
        </div>
        <p className="text-xs text-zinc-500">
          Each search looks through X lists that good accounts are on, for members who posted this
          week. It usually costs $1 to $1.50 of X credits and takes under a minute.
          Follow opens X, where you confirm. Go a few at a time: X can limit accounts that follow
          many people quickly.
        </p>
        <Status result={result} />
      </section>

      {topics.map((topic) => {
        const suggested = people.filter(
          (person) => person.topic === topic && person.status === "suggested"
        );
        return (
          <section key={topic} aria-labelledby={`${topic}-heading`}>
            <h2 id={`${topic}-heading`} className="font-semibold">
              {FOLLOW_TOPICS[topic].label} ({suggested.length})
            </h2>
            {suggested.length === 0 ? (
              <p className="text-sm text-zinc-500 mt-2">Nobody waiting. Search for more above.</p>
            ) : (
              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {suggested.map((person) => (
                  <Person key={person.x_user_id} person={person} />
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {followed.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold">Followed ({followed.length})</summary>
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {followed.map((person) => (
              <Person key={person.x_user_id} person={person} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Person({ person }: { person: FollowSuggestion }) {
  const { pending, result, run } = useAction();
  const setStatus = (status: "suggested" | "followed" | "skipped") =>
    run(() => setFollowStatus(person.x_user_id, status));

  return (
    <li className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="break-words">
          <a
            className="font-medium underline"
            href={`https://x.com/${person.username}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {person.name}
          </a>{" "}
          <span className="text-sm text-zinc-500">
            @{person.username} · {person.followers.toLocaleString("en-US")} followers
          </span>
        </p>
        <p className="text-sm mt-1 break-words">{person.reason || person.bio}</p>
        <Status result={result} />
      </div>
      <div className="flex gap-3 shrink-0">
        {person.status === "followed" ? (
          <button className={secondary} disabled={pending} onClick={() => setStatus("suggested")}>
            Didn&apos;t follow
          </button>
        ) : (
          <>
            <button
              className={primary}
              disabled={pending}
              onClick={() => {
                // Open during the click, or the browser blocks the window.
                window.open(followUrl(person.x_user_id), "_blank", "noopener");
                setStatus("followed");
              }}
            >
              Follow
            </button>
            <button className={secondary} disabled={pending} onClick={() => setStatus("skipped")}>
              Not for me
            </button>
          </>
        )}
      </div>
    </li>
  );
}
