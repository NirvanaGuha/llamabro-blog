# The media house

A set of Claude Code agents that keep this blog going by themselves. They read the Llama Bro repo, find things worth
writing about, write the posts in your voice, check every number against the repo, make a short video for each post,
and send it all out. You can read everything before it ships, or never look at it.

Run it once by hand:

```bash
claude
```

then type `/media-house`.

## What one run does

| Step | Agent | What happens |
|---|---|---|
| 1. Mine | `idea-miner` | Pulls the latest Llama Bro repo, reads what is new (findings, decisions, releases, commits) and your requests in [`inbox.md`](inbox.md), and adds scored ideas to the backlog. |
| 2. Write | `writer` | Takes the best idea, reads its sources in full, and writes the post in the voice set out in [`voice.md`](voice.md), with hand-drawn illustrations where a picture explains it better ([`illustrations.md`](illustrations.md)). |
| 3. Review | `editor` | A separate agent checks every claim against the repo by hand, fixes small voice problems, and approves, sends back or rejects. |
| 4. Video | `video-producer` | Makes a 20 to 40 second vertical clip of the post's most surprising fact with HyperFrames, in the app's glass style ([`video-style.md`](video-style.md)). |
| 5. Distribute | `distributor` | Once the post is live, writes a native version for each channel and sends the ones it can. |
| 6. Publish | the `/media-house` command | Builds the site, commits, pushes. The site deploys itself. |

Posts are written ahead and dated for your publish days, so a run on Monday fills Tuesday and Friday. The site's own
daily rebuild puts each one live on its date, and the next run sends it to social.

## The check that makes this safe to leave alone

Every post lists its sources in its front matter, as paths into the Llama Bro repo:

```yaml
sources:
  - docs/research/findings.md#f75
  - BENCHMARKS.md
```

`npm run mh:facts -- <post>` then reads the prose and fails if any number in it is not in those sources, if a source
or anchor does not exist, or if the post names a finding that is not real. A number worked out from others has to
show its sum. The writer must pass it, the editor runs it again, and the command runs it a third time before pushing.
A post that fails is set to draft and held, and the run tells you why.

The sources also appear at the bottom of each post on the site, linked to the repo.

This check catches invented and mistyped numbers. It cannot tell whether a correct number is described correctly;
that is the editor agent's job, and it is the part worth spot-checking yourself now and then.

## Set it up (once)

1. **Claude Code.** Install it and sign in: <https://code.claude.com/docs>. Open this folder with `claude`.
2. **Node.** 22.23.4 or newer, then `npm install`.
3. **Your details.** `src/site.config.ts` (name, links, the work on the hire page) and, if the project's repo ever moves,
   `media-house/config.json` → `source.repo`.
4. **Video (optional).** HyperFrames renders the clips. Install its skills once with `npx hyperframes skills update`;
   it also needs FFmpeg. Without it, posts publish with no video and the run says so.
5. **Social (optional).** Copy `.env.example` to `.env` and fill in the channels you want sent automatically.
   Leave a channel blank and its post waits for you in [`outbox.md`](outbox.md) instead.

## Make it run by itself

Pick one. All three run the same `/media-house`.

| How | Good for | Set up |
|---|---|---|
| **A scheduled task in the Claude desktop app** | Your own machine, videos included. The machine has to be on. | In the app: Scheduled tasks → new task → this folder, prompt `/media-house`, Mondays and Thursdays. |
| **A cloud scheduled task** | Nothing left running. No videos (no HyperFrames there). | In Claude Code, type `/schedule` and ask for `/media-house` on this repository on Mondays and Thursdays. |
| **GitHub Actions** | Runs inside the repo, with its secrets. No videos. | Run `claude setup-token`, save the result as the repository secret `CLAUDE_CODE_OAUTH_TOKEN`. [`media-house.yml`](../.github/workflows/media-house.yml) does the rest. Not yet tested against a real token. |

Or from a terminal, with cron or by hand:

```bash
claude -p "/media-house" --permission-mode acceptEdits
```

The commands a run needs are already allowed in `.claude/settings.json`, so it does not stop to ask.

## Stepping in

You never have to. When you want to:

| To | Do |
|---|---|
| Ask for a post | Add a line to [`inbox.md`](inbox.md). It goes to the top of the queue. |
| Read posts before they go public | Set `"publish": { "mode": "review" }` in `config.json`. Each run opens a pull request instead of publishing. |
| Stop one idea | `npm run mh:backlog -- set <id> hold=true` |
| See what is queued | `npm run mh:backlog -- list`, or `/media-house status` |
| Change how it sounds | Edit [`voice.md`](voice.md). The next post follows it. |
| Change the days or the pace | `config.json` → `cadence`: `publishDays`, and `postsAhead` (how many posts to keep written in advance). |
| Turn a channel off | `config.json` → `channels` → `"off"` |
| Fix a post | Edit the file. It is yours; nothing overwrites it. |
| Pause everything | Turn off the schedule. Nothing else needs undoing. |

## Channels

| Channel | How it is sent | What you add |
|---|---|---|
| Bluesky | By the script, with a link card | `BLUESKY_HANDLE`, `BLUESKY_APP_PASSWORD` |
| Mastodon | By the script | `MASTODON_URL`, `MASTODON_TOKEN` |
| dev.to | By the script: the full post, with the canonical link pointing here | `DEVTO_API_KEY` |
| LinkedIn, X, YouTube | Through a posting connector, if your Claude Code has one connected to your account. Otherwise the outbox has the text and a link that opens the composer with it filled in. | A connector (optional) |
| Reddit, Hacker News | Never automatically. Those communities ban scripted posting. The outbox has a ready link for each. | Nothing |

The three script-driven channels are written against each service's public API but have not been run against live
accounts yet. Try each once with `npm run mh:publish -- <slug> --dry-run`, then for real, before trusting the
schedule with it.

## Files

```text
media-house/
  config.json      the source repo, publish days, channels
  voice.md         how the blog sounds
  source-map.md    where the material is in the Llama Bro repo
  video-style.md   how the videos look
  illustrations.md the hand-drawn pictures a post can carry
  inbox.md         your requests
  backlog.json     ideas and their status      (changed by npm run mh:backlog)
  ledger.json      what has been mined and sent (changed by the scripts)
  log.md           one line per run
  outbox.md        posts waiting for you to send
  social/<slug>/   the text for each channel
  videos/<slug>/   each video's HyperFrames project
.claude/
  agents/          the five agents
  skills/media-house/SKILL.md   the /media-house command
  settings.json    what a run may do without asking
scripts/media-house/   the source feed, the backlog, the facts check, the sender
```

## What it will not do

- State a measurement that is not in the repo.
- Invent a client, an employer, a conversation or an opinion you have not written down.
- Post from an account it is not sure is yours, sign in anywhere, or create an account.
- Post to Reddit or Hacker News.
- Change the site's code. A run only touches content.
