# Contributing to The Gang — online

Thanks for helping build our little online table! This guide covers the access and workflow for contributing from your own computer. For the architecture, game rules and coding conventions, read [AGENTS.md](./AGENTS.md) too.

## 1. Get access

Ask the repository owner for the following, and send them your GitHub username and the email associated with your Convex account:

| What you want to do | Access to request |
| --- | --- |
| Clone the repository and push branches | An invitation as a GitHub repository collaborator. Accept the invitation and set up [Git authentication](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-authentication-to-github) (HTTPS with a personal access token or a credential manager, or SSH). |
| Open PRs and merge them | Repository write access; merges must also satisfy any branch protection rules or required reviews. A collaborator can normally push and merge on a personal repository, subject to those rules. |
| Develop and deploy backend changes safely | A [Convex](https://dashboard.convex.dev/) account and a **Developer** invitation to the project's Convex team. Ask the owner for the team and project names. Developer access can read production data, so it is still trusted access. |
| View and troubleshoot Vercel deployments | A [Vercel](https://vercel.com/) account and, if the plan permits it, access to the existing Vercel team/project. Ask the owner for its name. A preview link may be accessible without dashboard access, depending on deployment protection. |
| Deploy Convex changes to production manually | Project Admin access (or an appropriately scoped production deploy key), only if the owner agrees. This is separate from permission to merge a PR. |

Vercel team collaboration and Convex membership can depend on the plan and may incur costs. In particular, Vercel Hobby does not include team collaboration features; ask the owner to check the plan and deployment permissions rather than sharing their account. If access is blocked, the owner can inspect deployment logs and share an allowed preview link. GitHub commit author emails must also be associated with the contributor's GitHub account for Vercel to identify the author.

### Owner checklist

1. In GitHub, open the repository **Settings → Collaborators**, invite the contributor, and ask them to accept. Check any `main` branch protection/rulesets if they should be able to merge.
2. In [Convex team settings → Members](https://dashboard.convex.dev/team/settings/members), invite them as a Developer. Share the team and project names, not your personal credentials. Grant Project Admin only if they need direct production access.
3. Check that the existing Vercel project is linked to this repository, and invite the contributor if the team's plan supports it. Confirm whether preview links require Vercel authentication. Check the preview and production backend configuration described [below](#5-vercel-and-convex-previews).
4. Agree on who handles production deployments. Merging to `main` deploys the frontend to production when the existing Vercel Git integration is configured; whether it also deploys Convex depends on the Vercel build configuration.

## 2. Install and clone

Install [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org/) (Node 24 LTS is a good choice), and [pnpm](https://pnpm.io/installation) (this repository specifies pnpm `12.3.4` in `package.json`). Check `node --version` and `pnpm --version`.

```bash
git clone https://github.com/AlanAdamik/the-gang-online.git
cd the-gang-online
pnpm install --frozen-lockfile
```

If HTTPS authentication fails, check that you accepted the GitHub invitation and authenticated Git. GitHub does not accept an account password for Git operations; use a credential manager or token, or clone with SSH instead.

## 3. Run and test locally

The frontend needs a Convex backend. Use your **own cloud development deployment**, not production or someone else's development deployment. It has its own data and is safe to experiment with.

1. From the repository directory, run:

   ```bash
   pnpm exec convex dev
   ```

2. Sign in when prompted. Select the existing team and project named by the owner and choose a **cloud** development deployment. The CLI creates/selects your dev deployment, writes the local deployment configuration and `NEXT_PUBLIC_CONVEX_URL` to `.env.local`, generates types, and pushes the schema and functions. Keep it running to sync backend changes automatically. If already configured for the wrong project, use `pnpm exec convex dev --configure` to select the correct one.
3. In a second terminal, start the frontend:

   ```bash
   pnpm dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). Create a room and test with another player using a separate browser profile or private browsing session. Join with the room code or invite link; try readying up, starting a game and playing through the affected flow. Both browser sessions must use the same local app and Convex deployment. Stop each server with Ctrl+C when finished.

`NEXT_PUBLIC_CONVEX_URL` must be an `https://` Convex URL for this app. If the setup screen appears, check `.env.local`, confirm the URL is your dev deployment, and restart `pnpm dev` after changing it. The CLI normally supplies the URL; ask the owner if project selection or permissions fail. Do not copy production credentials or another person's `.env.local`. Environment files are git-ignored; never commit them or deploy keys.

Before opening a PR, run:

```bash
pnpm exec tsc --noEmit
pnpm build
```

There is currently no automated test script in `package.json`, so manually test the behavior you changed. `next.config.mjs` allows builds despite TypeScript errors, which is why the separate type check matters. For game-rule changes, check multiplayer behavior and the live log/replay; **never expose private cards or hand details before official reveal**. See [AGENTS.md](./AGENTS.md) for the precise exceptions and conventions.

## 4. Branch, commit, and open a PR

Start from an up-to-date `main` and work on a feature branch:

```bash
git switch main
git pull origin main
git switch -c v0/my-change
```

Make your changes, run the checks above, and inspect `git status` and `git diff` before staging. Then commit and push:

```bash
git add <files-you-changed>
git commit -m "Describe the change"
git push -u origin v0/my-change
```

On [GitHub](https://github.com/AlanAdamik/the-gang-online), open a pull request from your branch into `main`. Describe what changed, how you tested it, and any Convex schema, data migration, or deployment considerations. Include screenshots for visual changes. Push further commits to the same branch to update the PR.

Wait for the Vercel preview and any required checks, test the preview, and ask for review when appropriate. Do not push directly to `main`: it is the production branch.

## 5. Vercel and Convex previews

If the existing Vercel project is connected to GitHub and configured for previews, a branch push should create a Vercel preview deployment. Find its URL in the PR's Vercel comment or deployment/check details, and share it with testers. Subsequent pushes create updated previews. A Vercel preview **does not automatically guarantee an isolated Convex backend**: confirm the backend before testing, especially if your PR changes `convex/`. Never test unfinished changes against production data.

### Owner: set up isolated backend previews if needed

The repository does not contain the Vercel dashboard settings, so verify the current setup before changing it. For the existing Convex project, the [Convex Vercel guide](https://docs.convex.dev/production/hosting/vercel#preview-deployments) describes this setup:

1. In the Convex project settings, generate a **Preview** deploy key. In Vercel project **Settings → Environment Variables**, set `CONVEX_DEPLOY_KEY` to that key for **Preview only**. Keep the **Production** key scoped to **Production only**; never put a production key in Preview or share keys in chat or Git.
2. In Vercel **Settings → Build and Deployment**, review the existing build command with the owner before changing it. For a manually configured Convex integration, the command can be:

   ```bash
   pnpm exec convex deploy --cmd 'pnpm build' --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL
   ```

   With the correct environment-scoped key, this deploys the matching Convex backend and supplies its URL to the Next.js build. If the project already uses a Vercel Marketplace integration, check its managed configuration first instead of duplicating or replacing it. Ensure no conflicting URL setting causes the frontend to point at production.
3. Push a test branch, open its Vercel preview, and verify in the Convex dashboard that a separate preview deployment exists for that branch. Create a test room and confirm it is not in the production deployment. Preview data is separate and temporary; it may be deleted when the deployment expires. Configure any needed backend environment variables separately.

If the preview is missing or fails, check the PR's deployment details, Vercel build logs, GitHub integration and commit author, project plan/access, environment scopes, and Convex deploy-key permissions. A PR from a fork may require owner authorization. If a preview is protected, ask the owner for access or an approved shareable link. Do not work around protection by exposing secrets.

## 6. Deploying Convex and merging

- **Development:** `pnpm exec convex dev` pushes backend changes to your selected dev deployment and keeps them in sync. For a one-off sync, use `pnpm exec convex dev --once`. Do not edit `convex/_generated/` by hand; review and commit generated changes when appropriate.
- **Preview:** use the configured Vercel/Convex preview workflow above. Check that the PR's backend changes are actually deployed before testing.
- **Production:** `pnpm exec convex deploy` can deploy to **production** even when your local configuration selects a dev deployment; its target also depends on `CONVEX_DEPLOY_KEY`. Do not run it casually. Coordinate with the owner, confirm the target, review schema/data compatibility and take any needed backup. Prefer the agreed production deployment workflow; check whether the Vercel production build deploys Convex or whether an authorized maintainer must do it separately. Never deploy an unmerged feature branch to production.

Once reviews and required checks pass, a collaborator with permission may use **Merge pull request** on GitHub (subject to branch rules). Before clicking, confirm that the preview works and that the production frontend and backend deployment plan is understood. Merging to `main` may make the change live. After merging, check the production deployment status and smoke-test the live app; if anything fails, tell the owner rather than repeatedly redeploying or changing production data.
