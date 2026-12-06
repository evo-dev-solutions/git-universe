# Launch kit (drafts, never auto-posted)

Each block is a draft for a human to review and post by hand.

## One-line description

GitUniverse: learn Git by doing, on a commit graph you can see. Commit, branch, merge, rebase and reset, and watch every move in the reflog.

## Short post (English)

I built GitUniverse, an open-source page that teaches Git on a live commit graph. Commit, branch, merge (with conflict markers), rebase and reset, and watch the graph change at each step. Live: https://evo-dev-solutions.netlify.app/git-universe/ Code: https://github.com/evo-dev-solutions/git-universe

## Short post (French)

J'ai publié GitUniverse, une page open source qui enseigne Git sur un graphe de commits vivant : commit, branche, fusion (avec marqueurs de conflit), rebase et reset, et on voit le graphe bouger à chaque étape. En ligne : https://evo-dev-solutions.netlify.app/git-universe/ Code : https://github.com/evo-dev-solutions/git-universe

## Talking points

- Zero runtime dependencies; the Git model is plain TypeScript with a unit test for each command.
- The reflog shows that reset and rebase do not lose commits.
- Honest about the scope: a teaching model, not a real Git repository.
