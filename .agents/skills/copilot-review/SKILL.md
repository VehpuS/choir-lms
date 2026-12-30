---
name: copilot-review
description: Work through GitHub Copilot's code review on a pull request. Judge each comment's relevance and scope, fix the ones that belong in the pull request, record the rest in the repo as a follow-up task or an OpenSpec draft, reply to every comment saying where it went, push, and re-request review until Copilot raises nothing new. Use when Copilot has reviewed a pull request you are working on, when the user asks you to address Copilot's comments, and before you call a reviewed pull request ready to merge.
metadata:
  version: "1.0.1"
  source: https://github.com/VehpuS/skills
---

# Work through a Copilot review

Copilot's comments are suggestions from a reviewer who has read the diff but not the plan. Each one gets a decision, a change or a record in the repo, and a reply. None is ignored, and none is accepted without checking it.

This skill never merges. Merging follows the `merge-permission` skill: the user's explicit permission for that pull request.

## 1. Collect the comments

Use the commands at the end of this skill. Collect:

- every inline comment from Copilot whose thread is not resolved. A reply alone does not close a comment: a thread whose last reply only acknowledges it, asks a question or waits on the user is still open. Without thread state, treat a comment as handled only when its thread ends in a reply that gives a final outcome (fixed, parked, moved elsewhere or declined, as in step 5)
- issues listed only in the review's summary, including any it marks as low confidence or not shown inline
- comments marked outdated. Check whether the code they point at still has the problem before you drop them

Read the code each comment points at, at the pull request's head, before you judge it.

## 2. Decide each comment

Read the pull request's purpose first: its description, and the OpenSpec change or task it implements. Then put each comment in exactly one group.

| Group | When | What to do |
|---|---|---|
| **Fix here** | It is correct and inside what this pull request is for: a bug in the new code, a broken or missing test for it, a wrong doc line it adds | Change the code in this pull request |
| **Park** | It is correct, but fixing it here would widen the pull request: older code it only touches, a refactor, a new feature or behavior | Record it in the repo (step 4). Do not change the code for it |
| **Belongs elsewhere** | Another open pull request or active change already covers that code or that work | Record it where that work lives (step 4) |
| **Decline** | It is wrong, already handled, or rests on a misreading | Change nothing; give the reason in the reply. If the code misled Copilot, a clearer name or comment is a fix here |
| **Ask the user** | Doing it would change specified behavior, contradict the spec or design, drop a requirement, or settle a design choice nobody has made | Stop and ask before changing anything. Do the rest meanwhile |

Fixes inside the pull request are the default only when they are small and clearly in scope. When unsure between **Fix here** and **Park**, park it: a focused diff is easier to review than one that grew with every round. A security problem or a risk of losing data in the new code is always **Fix here**, or **Ask the user** if the fix is large.

Several comments about the same cause are one decision. Make the fix once and point every reply at it.

## 3. Fix the ones that belong here

- Use the `fix-bug` skill for bugs: a failing test first, then the fix.
- Run the `check-changes` skill before committing.
- Commit related fixes together with a message that says what changed, not that it came from a review. One commit per round is fine when the fixes are small.

## 4. Record the rest in the repo

A parked comment must survive the pull request, so it goes into a file in the repo, committed on this branch. Write it so someone without the review can act on it: what is wrong, where, a link to the Copilot comment, and how to verify the fix.

- **Follow-up for a change that stays open after this pull request:** when the pull request is one step of a larger OpenSpec change, record the item in that change's `tasks.md` the way the `park-follow-up` skill writes follow-ups. It gets done before the change is archived, not in this pull request. If this pull request finishes the change, or there is no change, treat the item as work for later instead, because `park-follow-up` would otherwise require doing it before the work is closed.
- **Work for later, outside this change:** if the project keeps a change or file for deferred work (for example an OpenSpec change named `<area>-follow-ups` holding only a proposal and tasks), add it there. Otherwise, in a project that uses OpenSpec, draft a new change with `openspec new change <name>`, then write `proposal.md` with `## Why` and `## What Changes`, and `tasks.md` with the item as an unchecked task. Say in the proposal that it is a draft from a review and not scheduled. A change without spec deltas fails `openspec validate` unless its `.openspec.yaml` declares `skip_specs: true` (OpenSpec 2.4.2, the openspec kit's version, supports it), so add that line, and say in the proposal that it comes out when specs are written. Then run `openspec validate <change>`. Without OpenSpec, use the follow-ups place the project's `CLAUDE.md` or `AGENTS.md` names, or else a `FOLLOW-UPS.md` file at the repo root, one unchecked task per item; create it if it does not exist. Never only the pull request description, which is not in a checkout once the pull request merges.
- **Another open pull request:** if you own that branch, add it to that work's `tasks.md` there. If not, leave a comment on that pull request linking the Copilot comment, and do not touch its branch.

Do not draft specs or designs for parked work. A draft records the problem and the reason; the design comes when someone picks it up.

## 5. Push, then reply

Push the commits first, so every reply can point at a commit that exists on the remote. Then reply to each comment in its thread, briefly, saying what happened:

- **Fixed:** `Fixed in <sha>: <what changed, in one sentence>.` Mention the test that covers it.
- **Parked:** `Not in this PR, because <reason>. Recorded as <task id> in <path> (<sha>).`
- **Belongs elsewhere:** `Belongs to <PR or change>, which covers <what>. Recorded in <where>.`
- **Declined:** `No change: <reason>.` Quote the line or test that shows it when that helps.
- **Waiting on the user:** say that it waits on a decision, without guessing the answer.

Issues that appear only in the review's summary have no thread to reply in. Answer them in one top-level comment on the pull request that links the review and gives each issue's outcome in the same words as above.

Resolve a thread once its reply is posted, except threads waiting on the user. Copilot's summary counts unresolved threads as open issues, so unresolved threads make a clean review look unfinished. If the project's `CLAUDE.md` says reviewers resolve their own threads, leave them open.

Follow the project's rules for replies, such as a footer that marks agent-written comments.

## 6. Review again until nothing new comes up

Unless the user or the project sets a limit, go round again while rounds keep finding real problems and the budget allows:

1. Get a new Copilot review of the pushed head. Some repos request it on every push; check whether a review already started for the new head commit before requesting one.
2. Wait for it. If your environment delivers pull request events, end your turn and let the review wake you; otherwise check the reviews list a few times, minutes apart. Do not poll in a tight loop.
3. Start again at step 1 with the new comments only.

Stop when any of these holds, and say which in your report:

- **Clean:** Copilot's latest review of the head commit has no new comments and its summary lists no open issues, or lists only threads waiting on the user.
- **Only repeats:** the new comments repeat ones you already declined or parked. Reply once pointing at your earlier reply. Do not change the decision unless the new comment brings something the first did not.
- **Only nits:** the new comments are style preferences the project's formatter and rules do not ask for. Decline them in one reply each and stop.
- **Limit reached:** three rounds by default, or the limit the user or project set, or the budget for the task.

Copilot's reviews are not deterministic, and each round can find something new in code nobody changed. A new comment on unchanged code is judged like any other, but it is a reason to park more and fix less as the rounds go on.

### When the review cannot be requested

Requesting a Copilot review can fail: the token may not be allowed to request reviewers, Copilot review may not be enabled for the repository, or the environment may block the call. Then:

1. Do not retry in a loop, and do not try another route to get around the refusal.
2. If the repo requests Copilot reviews on push, a review of the new head may still arrive. Wait for it as in step 2 above, once.
3. Otherwise stop after the current round. Tell the user that the replies and fixes are pushed, that another review needs someone with access to request it from the pull request page, and what is still open.

## Report

When you stop, report in a few lines:

- how many comments were fixed, parked, moved elsewhere, declined and left waiting, with the commits
- where each parked item was recorded
- why you stopped (clean, only repeats, only nits, limit, or review could not be requested)
- any comment waiting on the user's decision, as a question

Do not call the pull request ready while a comment waits on the user or while a review of the latest push is still running.

## Commands

Replace `OWNER`, `REPO` and `PR`. Copilot's reviews come from the account `copilot-pull-request-reviewer[bot]`; its inline comments show the login `Copilot`. Matching the login case-insensitively on `copilot` covers both.

```bash
# Copilot's reviews: summary body, state and the commit each one reviewed
gh api "repos/OWNER/REPO/pulls/PR/reviews?per_page=100" \
  --jq '.[] | select(.user.login | test("copilot"; "i")) | {id, commit_id, submitted_at, body}'

# Open review threads started by Copilot, with every comment in each (GraphQL)
gh api graphql -F owner=OWNER -F repo=REPO -F pr=PR -f query='
  query($owner: String!, $repo: String!, $pr: Int!) {
    repository(owner: $owner, name: $repo) { pullRequest(number: $pr) {
      reviewThreads(first: 100) { nodes { id isResolved isOutdated path line
        comments(first: 50) { nodes { databaseId author { login } body } } } } } } }' \
  --jq '.data.repository.pullRequest.reviewThreads.nodes[] | select(.isResolved | not)
        | select(.comments.nodes[0].author.login | test("copilot"; "i"))'

# Without GraphQL: fetch every page first, then group the replies under each Copilot comment.
# A reply can be on a later page than its comment, so never work this out from one page.
# Any failed request or unreadable page stops it, so a partial list is never grouped.
comments_file="$(mktemp)" || exit 1   # private to this run; removed below
fetch_review_comments() {
  local page=1 batch count
  while :; do
    batch="$(gh api "repos/OWNER/REPO/pulls/PR/comments?per_page=100&page=$page")" || return 1
    count="$(jq length <<<"$batch")" && [[ $count =~ ^[0-9]+$ ]] || return 1
    (( count > 0 )) || return 0
    jq -c '.[]' <<<"$batch" >> "$comments_file" || return 1
    page=$((page + 1))
  done
}
fetch_review_comments &&
jq -s 'group_by(.in_reply_to_id // .id) | map(select(.[0].user.login | test("copilot"; "i")))
  | map({id: .[0].id, path: .[0].path, line: (.[0].line // .[0].original_line), body: .[0].body,
         replies: [.[1:][] | {login: .user.login, body}]})' "$comments_file"
rm -f "$comments_file"

# Reply in a comment's thread
gh api -X POST "repos/OWNER/REPO/pulls/PR/comments/COMMENT_ID/replies" -f body="Fixed in abc1234: ..."

# Top-level comment for issues listed only in the summary
gh api -X POST "repos/OWNER/REPO/issues/PR/comments" -f body="Copilot review REVIEW_ID, issues not shown inline: ..."

# Request a new Copilot review
gh api -X POST "repos/OWNER/REPO/pulls/PR/requested_reviewers" \
  -f 'reviewers[]=copilot-pull-request-reviewer[bot]'
```

The grouping relies on GitHub pointing every reply at the thread's first comment. The GraphQL query reads the first 100 threads and 50 comments per thread; page with `after` cursors on longer reviews. The reviews list also holds 100 per page.

Thread state (resolved, outdated) and resolving a thread are only in GitHub's GraphQL API: the `reviewThreads` field above, and the `resolveReviewThread` mutation with the thread's `id`. Some environments block GraphQL and offer another endpoint for threads; use what the environment documents. If neither is available, reply anyway and say in your report that the threads are still open.
