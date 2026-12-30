# usage-monitor

A Claude Code mod that keeps a small usage monitor beside the chat. It shows two bars, your 5-hour limit and your weekly limit, each with percent used and time until reset, and a sprout mascot whose mood follows whichever limit is closer to full.

| Usage | Mood |
| --- | --- |
| Under 50% | Relaxed |
| 50–80% | Alert |
| Above 80% | Worried |

It shows your own real figures, from the Claude desktop app or, failing that, from Claude's last reply in the session. If neither can be read it says so; it never shows estimates.

If you close the panel, type `/usage-monitor` to bring it back.

## Install

At the prompt of a terminal session:

```
/plugin install usage-monitor --marketplace God-source-sheep/usage-monitor
```

From a shell:

```
claude plugin install usage-monitor --marketplace God-source-sheep/usage-monitor
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `God-source-sheep/usage-monitor`, then Add plugin.

## License

MIT. See [LICENSE](LICENSE).
