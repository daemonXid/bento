# Understanding changes

What Bento can do with a change to a project: a public pull request, or edits on your own computer. None of it needs an AI.

## Predict what a real change does

[Can a failed test look like a pass?](https://takeitapart.app/try/challenge/react-exit/) Try a question from a real React fix. Pick an answer, get a hint, then see the exact line in the original pull request. **Share challenge** sends a fresh question that anyone can play in a browser without signing in.

Open **All 10** in Explore for more changes from React, Next.js and Bento. Bento saves progress on this device and suggests an unsolved question from a project you follow when one is available.

## Understand what your agent changed

On the desktop, choose **Explain my changes** in Learn or Explore and select a local Git project. Compare your edits, or choose **Review last commit** even when everything is committed. The **60-second review** starts with one change, a question and the lines that help you answer it. For some changes you can try different inputs and compare the two results. Choose **See in context** to jump to the relevant lines or **Full walkthrough** to review the whole patch. This works offline without an AI.

When a test spells out a behavior, Bento starts there. If a check now expects a different result, you see the old and new values. If a test types into a field, presses a key and reads the field again, you see the question it answers (“What happens to typed text after Escape?”) and its steps as a short storyboard, and the last one stays hidden until you predict. Steps Bento can't put into words are listed as written, out of the way. If a check comes with a message such as “should share one download”, that message leads, quoted as the test's own words. When a change adds a new part of a screen, you see its headings, buttons and fields under **New on screen**, and what to try. Every step, value and word opens its exact line. A test describes an expectation. Bento never runs the project or its tests.

After you answer, ask **Where does this happen?**, **What checks it?**, **What was it before?** or **How can I try it?** Each answer cites lines from the patch, or says plainly when the patch can't tell. **Share an example** saves a small offline page that explains the same kind of change with a made-up example. Nothing from your project goes into it, and Bento never sends it anywhere.

Choose **Check my prompt** and paste a short request, ideally one action per line. Bento compares names, exact labels and simple numeric rules against the selected edits. Open a citation to see the exact line. A missing match can mean the behavior already existed or was written differently. Edits that match none of your requests appear under **Not in your prompt**: they may be needed, so read them before you keep them. Choose **Clear** or leave the review to discard the prompt.

Choose **Draft fix prompt** to turn the requests that still need checking into an editable message for Claude Code or Codex. Read it before choosing **Copy prompt**. Bento sends nothing. After saving the changes in your editor, choose **Recheck edits** to see which results changed. **Test now agrees** means the test expects the value Bento calculated from the code. Run the test yourself to confirm.

To pick up a project later, choose **Remember for next time → Save review point**. The next time you open the same folder in **Explain my changes**, **Since review** shows which files changed across commits and edits. On the local project page, the **Changes** button also shows how long ago you saved the point. If a test looks inconsistent, **Inspect test** takes you to the evidence. The point stays in place until you replace or forget it.

This is optional. Bento saves the time and digital fingerprints on this device. It keeps no copy of your code or prompt. Earlier lines come from Git, so a file edited both before and after you saved the point can include earlier work. Use **Review point → Forget point** for one project or **Settings → Forget all points** for every folder.

To try it offline, choose **Try an example → Check my prompt → Compare → Try sample fix**. The $75 order now has the expected shipping fee. The email receipt still needs a check. You can reset the sample at any time.

Choose **What could break?** to see an edge case, importers and related tests. For example, if free shipping moves from $70 to $80, try $75, then check the checkout code and any tests that still expect free shipping. Dynamic calls and unsupported languages can leave gaps.

After a correct prediction, look for **Try it**. On supported changes, move a boundary, switch a condition or simulate a failed request. The result comes from a small model of the relevant line. Your project stays untouched.

Already using a coding agent? In **Settings → Use Bento from your AI agent**, choose Claude Code, Codex, T3 Code or another MCP client and follow the setup instructions. Then ask **“Review my changes in Bento.”** Approve the folder in Bento. The agent gets a confirmation. Your diff and answers stay in the review.

## Walk through a pull request

[Walk through Bento’s Tests tab fix](https://takeitapart.app/try/?repo=lhz56/bento/pull/3&from=readme) or paste a GitHub pull request into Learn or Explore. Pick a file on the map, switch between **Before** and **After**, then try **Teach me this change**. Can you tell which line keeps the Tests tab from opening when a lesson has no tests?

The walkthrough works without an AI. You can share a step from a public pull request or ask your connected AI for a full lesson. The [optional GitHub extension](../extension/README.md) adds **Open in Bento** to projects and **Explain with Bento** to pull requests.

## Follow what changes

Choose **Follow** on a project or pull request, or [pick projects in What’s changed](https://takeitapart.app/try/?updates=1). When you return, open any merge to walk through the code. Filter by project or mark the list read.

Bento checks the 30 most recently updated closed pull requests per project and shows the ones that merged, newest merge first. Follow up to six projects on this device. The list stores project names and read PR numbers locally. Following in Bento leaves your GitHub notification settings alone. The walkthrough, challenges and feed are available on the web, in Bento for Mac 0.3.15 and later, and in builds from source.
