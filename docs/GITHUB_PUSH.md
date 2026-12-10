# Push to GitHub

1. Create an empty PUBLIC repo on github.com named `slsl-bridge` (no README, no .gitignore, no license).
2. In this folder run:

```bash
git remote add origin https://github.com/<your-username>/slsl-bridge.git
git branch -M main
git push -u origin main
```

3. Add teammates: repo Settings > Collaborators.
4. Before pushing, confirm no key is committed: `git grep -n "AIza"` should print nothing.

## Team workflow
```bash
git pull
git checkout -b feature/your-change
# edit, then
git add . && git commit -m "Describe change"
git push -u origin feature/your-change
```
Then open a Pull Request on GitHub.
