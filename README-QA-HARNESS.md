# QA Harness Kit — Start Here

This kit sets up an AI-assisted QA system in your project. It helps you:

- test Jira stories by hand in the browser and report bugs,
- write Playwright tests automatically,
- fix failing tests,
- retest bugs that developers say are fixed.

You do not set it up by hand. You run one command in Claude Code, and Claude sets it up for you by
asking you questions.

---

## Step 1 — Get these ready

Install (if you don't have them):

- **Node.js** (LTS version) — https://nodejs.org
- **Git**
- **Claude Code** — and sign in

Have these ready:

- Your **test project folder** (an existing test repo, or a new empty folder).
- **Test accounts** for the app you test (ask your team lead). You will put them in a `.env` file
  yourself later.
- **Jira access**, if you use Jira.

## Step 2 — Unzip the kit into your project

Unzip the zip **into the root of your test project**. After unzipping, your project should have:

```
your-project/
  .claude/
    skills/
      qa-harness-setup/      ← the setup command
  qa-harness/
    BOOTSTRAP.md
    blueprint/
    templates/
  README-QA-HARNESS.md       ← this file
  ... your other files
```

Note: `.claude` is a hidden folder. If you cannot see it, turn on "show hidden files". If your
project already has a `.claude` folder, that is fine — the kit only adds one folder inside it.

Keep these folders in your project and commit them to git, so your whole team uses the same setup.

Optional: open `.claude/skills/qa-harness-setup/SKILL.md` to see all the questions Claude will ask,
so you can prepare your answers.

## Step 3 — Run the setup command

1. Open your test project folder in Claude Code (VS Code or terminal).
2. Type:

```
/qa-harness-setup
```

3. Claude now works step by step. **After each step it stops and asks you.** Read what it shows and
   answer.

You can stop and continue later: type `/qa-harness-setup` again and it continues from where it
stopped.

## Step 4 — What Claude will ask you to do

| When | What you do |
| --- | --- |
| It checks your tools | Say yes to install missing packages |
| Jira login | Type `/mcp`, choose **atlassian**, click **Authenticate**, and sign in in the browser |
| Test accounts | Copy `.env.example` to `.env` and fill in the emails and passwords **yourself** |
| Setup questions | Answer questions about your app, environments, roles and Jira |
| Plan review | Check the list of features it will turn on or off, then say yes |
| Sample test | Say yes to run one sample test |
| Final check | Give one Jira story key for a dry run (nothing is posted to Jira) |

## Step 5 — Use it every day

After setup, just talk to Claude in your project:

| You want to | Type |
| --- | --- |
| Test a Jira story | `test ACME-123 on qa` |
| Only make a test plan | `plan only for ACME-123` |
| Write tests for a page (no story) | `plan and automate tests for the orders page` |
| Fix failing tests | `fix the failing tests in orders` |
| Retest a fixed bug | `retest ACME-456 on qa` |
| See what is set up | `/qa-harness-setup status` |
| Change the setup later | `/qa-harness-setup reconfigure add the staging instance` |

(Use your own story keys, environment names and page names.)

---

## Important rules

- **Never paste passwords or tokens into the chat.** Put them only in the `.env` file.
- Claude **always asks first** before it runs tests, posts anything to Jira, or commits code. Read
  what it shows before you say yes.
- Do **not** commit the `.env` file.
- This kit does not update itself. If a newer kit comes out, ask your QA lead how to update.

## If something goes wrong

| Problem | Try this |
| --- | --- |
| `/qa-harness-setup` is not found | Check that `.claude/skills/qa-harness-setup/SKILL.md` is in your project root, then restart Claude Code. |
| Jira does not connect | Type `/mcp` and authenticate again. If your site is not listed, your Jira admin may need to allow it. You can continue without Jira for now. |
| Login to the app fails | Check the `.env` values. If your accounts use SSO or MFA, tell Claude — it will suggest another way. |
| Claude seems lost or stopped | Type `/qa-harness-setup` again. |
| Anything else | Contact your QA lead. |
