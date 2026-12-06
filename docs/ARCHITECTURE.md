# Architecture

## Model

A repository is a record of commits keyed by a short hash, branch names pointing at commit ids, HEAD naming a branch or holding a detached commit id, and a reflog of moves. Each commit has its parents, a message and the content of one file, `app.txt`.

Hashes are FNV-1a of the parent, message, content and a counter, so the same actions in the same order give the same ids and tests can check them.

## Commands

| Command  | Effect                                                                                                                |
| -------- | --------------------------------------------------------------------------------------------------------------------- |
| commit   | new commit on top of HEAD; the branch or the detached HEAD moves to it                                                |
| branch   | a new branch name at HEAD                                                                                             |
| checkout | attach HEAD to a branch, or detach it at a commit                                                                     |
| merge    | up-to-date, fast-forward (the branch moves), or a merge commit; conflict when both sides changed the file differently |
| rebase   | replays the commits since the merge base onto the target, each with a new hash                                        |
| reset    | moves the current branch or detached HEAD to a commit; the old commits stay in the reflog                             |
| revert   | new commit that restores the parent's content; history is kept                                                        |

Merge base: breadth-first search from the second commit over the ancestors of the first.

## Graph layout

Rows are depths from the root. A commit takes its first parent's column when that column is free, otherwise it opens a new one. This draws one main lane with branches to the side.

## Tests

| Layer      | What it checks                                                                                                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit: repo | commits and parents, deterministic hashes, branches and checkout, fast-forward, merge commit, conflict markers, one-sided change, rebase, reset, revert, detached HEAD |
| Unit: log  | log order and reflog entries                                                                                                                                           |
| E2E        | boot with one commit, commit then branch then fast-forward merge, conflict markers, French switch                                                                      |

## Risks

- The model is deliberately small: one file, no index, no working tree, no remotes. It teaches the graph, not the whole of Git.
