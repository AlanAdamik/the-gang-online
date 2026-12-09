# Contributing to The Gang — online

Follow this checklist in order. **JOINER** is the new contributor; **OWNER** is the person who manages the project. For architecture, rules and coding conventions, see [AGENTS.md](./AGENTS.md).

- [ ] **[JOINER]** Create a [GitHub](https://github.com/) account. A [Convex](https://dashboard.convex.dev/) account is optional for a local backend but needed for access to the shared project. Send the owner your GitHub username and, if applicable, the email used for Convex. Create a [Vercel](https://vercel.com/) account if you need dashboard access or a protected preview.
- [ ] **[OWNER]** In GitHub repository **Settings → Collaborators**, invite the joiner. Check `main` branch protection/rulesets: the joiner needs write access and must satisfy any required checks or reviews to merge. On a personal repository, collaborators normally have push and merge access, subject to those rules.
- [ ] **[OWNER]** If the joiner needs access to the shared Convex project, invite them as a **Developer** in [Convex team settings → Members](https://dashboard.convex.dev/team/settings/members), then share the team and project names. Developer access can read production data, so it is trusted access. Grant Project Admin only if direct production access is agreed upon.
- [ ] **[OWNER]** Check that the existing Vercel project is linked to this repository. If the plan permits it, invite the joiner to the team/project for dashboard and deployment logs. Check whether preview links require authentication. Vercel Hobby does not include team collaboration features; plan limits and seats may have costs. If dashboard access is unavailable, the owner can inspect logs and share an allowed preview link. Never share personal accounts or deploy keys.
- [ ] **[JOINER]** Accept the invitations. Install [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org/) (Node 24 LTS is a good choice), and [pnpm](https://pnpm.io/installation) (the repository specifies `12.3.4`). Set up [GitHub authentication](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-authentication-to-github): use a credential manager or token for HTTPS, or SSH; GitHub account passwords do not work for Git operations. Make sure your Git commit email is associated with your GitHub account so Vercel can identify you.
- [ ] **[JOINER]** Clone the repository and install dependencies:

  ```bash
  git clone https://github.com/AlanAdamik/the-gang-online.git
  cd the-gang-online
  pnpm install --frozen-lockfile
  ```

- [ ] **[JOINER]** Start an isolated **local Convex backend** (not production or someone else's dev deployment):

  ```bash
  pnpm exec convex dev
  ```

  On a fresh setup, choose **Start without an account (run Convex locally)** when offered. If you prefer to link it to the existing project, sign in, select the team and project named by the owner, and choose a local deployment. If the project is already configured for a cloud deployment, create and select a local one with `pnpm exec convex deployment create local --select` (or `pnpm exec convex deployment select local` if you already created it), then run `pnpm exec convex dev` again. The CLI writes `.env.local`, generates types, and pushes the schema and functions. Keep it running: it also runs the local backend and syncs changes. Local data lives in the ignored `.convex/` directory. Do not edit `convex/_generated/` by hand; review and commit generated changes when appropriate. Never commit `.env.local`, local data or keys, or copy production credentials or another person's environment file.
- [ ] **[JOINER]** In a second terminal, start the app:

  ```bash
  pnpm dev
  ```

  Open [http://localhost:3000](http://localhost:3000). Create a room and join from a separate browser profile or private session on the same computer, using the room code or invite link. Both sessions must use the same app and backend. Test readying up, starting a game and the flow you are changing. Stop each server with Ctrl+C when finished. If the app shows its setup screen, check that `NEXT_PUBLIC_CONVEX_URL` in `.env.local` is the local URL written by Convex (normally `http://127.0.0.1:3210`), then restart `pnpm dev`. Local backends have no public URL: use a preview to test with friends on other computers.
- [ ] **[JOINER]** Pick an existing issue or create one, then on the [Project board](https://github.com/users/AlanAdamik/projects/2) move it to **In Progress**, assign yourself, and comment on the issue that you started, naming your branch.
- [ ] **[JOINER]** Start a feature branch from up-to-date `main`, named `v0/<issue-number>-<topic>`:

  ```bash
  git switch main
  git pull origin main
  git switch -c v0/12-my-change
  ```

  Make your changes. The server is the source of truth for game rules; **never expose private cards or hand details before official reveal**, including in logs and replays. See [AGENTS.md](./AGENTS.md) for the precise exceptions.
- [ ] **[JOINER]** Test your change manually, including multiplayer and live log/replay behavior when relevant, then run:

  ```bash
  pnpm exec tsc --noEmit
  pnpm build
  ```

  Also run `node --test tests/convex-url.test.mjs` to check the Convex URL validation. The separate type check matters because the Next.js build is configured to ignore TypeScript errors.
- [ ] **[JOINER]** Inspect `git status` and `git diff`, then commit and push your branch:

  ```bash
  git add <files-you-changed>
  git commit -m "Describe the change"
  git push -u origin v0/12-my-change
  ```

  Open a pull request from your branch into `main` on [GitHub](https://github.com/AlanAdamik/the-gang-online), with `Fixes #<n>` in the description so the issue closes on merge. Describe the change, how you tested it, and any schema, migration or deployment considerations; include screenshots for visual changes. Push additional commits to the same branch to update the PR. Do not push directly to `main`.
- [ ] **[OWNER]** In the [Project](https://github.com/users/AlanAdamik/projects/2) settings, keep the **Status** field values `Todo` / `In Progress` / `Done` and enable the built-in workflows **Auto-add to project** (issues and pull requests of this repository), **Item closed** → Done and **Pull request merged** → Done.
- [ ] **[OWNER]** Keep the existing Vercel/Convex integration configured with separate Preview and Production `CONVEX_DEPLOY_KEY` values and this Vercel Build Command:

  ```bash
  pnpm exec convex deploy --cmd 'pnpm build' --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL
  ```

  The key selects the corresponding Convex deployment; the command deploys its functions and supplies its URL to the Next.js build. Do not remove the command: the integration also supplies a default URL, which by itself does not isolate previews. Dashboard settings are not stored in the repository. See the [Convex Vercel guide](https://docs.convex.dev/production/hosting/vercel#preview-deployments) if they need to be restored. Configure any required backend environment variables separately. Preview data is separate and temporary; old Vercel deployments retain their old backend configuration until rebuilt.
- [ ] **[JOINER]** Open the Vercel preview link from the PR comment or deployment/check details. Confirm with the owner in the Convex dashboard that the branch has a separate preview backend; create a test room and verify it is not in production. Test the change and share the preview with reviewers. A Vercel preview alone does **not** guarantee an isolated backend. If the deployment is missing or fails, ask the owner to check Vercel logs, GitHub integration, commit author, plan/access, environment scopes and Convex key permissions. Fork PRs may require owner authorization; protected previews may require access or an approved shareable link.
- [ ] **[JOINER]** Request review and wait for required checks. Merging to `main` triggers the production Vercel build, which deploys the Convex backend too. Review schema/data compatibility with the owner and arrange any necessary backup. Never test unfinished changes against production data or deploy an unmerged feature branch to production.
- [ ] **[OWNER]** Keep production deploy keys restricted to production. `pnpm exec convex deploy` can target **production** even if local configuration selects a dev deployment; its target also depends on `CONVEX_DEPLOY_KEY`. Do not run it casually: coordinate, confirm the target, and prefer the production Vercel build.
- [ ] **[JOINER]** Once reviews, required checks and the deployment plan are in place, use **Merge pull request** if you have permission and the branch rules allow it. Check the production deployment status and smoke-test the live app. If anything fails, tell the owner rather than repeatedly redeploying or changing production data.
